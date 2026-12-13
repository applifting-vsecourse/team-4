import {
  buildTermView,
  TermEvaluationView,
} from '@/modules/accommodation/domain/term-evaluation';
import { EvaluationQueueRepository } from '@/modules/accommodation/repositories/evaluation-queue.repository';
import { HardAttributeAnswers } from '@/modules/accommodation/repositories/hard-attribute-answers.repository';
import {
  EvaluationMode,
  RunEvidence,
  RunListItem,
  TermEvaluationRepository,
  TermSummary,
} from '@/modules/accommodation/repositories/term-evaluation.repository';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  decodeCursor,
  encodeCursor,
  pageLimit,
} from '@/shared/pagination/page-cursor';
import { Injectable, NotFoundException } from '@nestjs/common';

/** A foreign or missing event, term or run looks the same (§3.2). */
const notAvailable = (): NotFoundException =>
  new NotFoundException('Záznam není dostupný');

const RUN_PAGE = { default: 25, max: 50 };

/** A cursor of another term is refused, so a page never crosses terms. */
const parseRunCursor = (
  value: unknown,
  termId: string,
): { startedAt: Date; id: string } | null => {
  if (typeof value !== 'object' || value === null) return null;
  const { t, s, i } = value as Record<string, unknown>;
  if (t !== termId || typeof s !== 'string' || typeof i !== 'string') {
    return null;
  }
  const startedAt = new Date(s);
  return Number.isNaN(startedAt.getTime()) || !UUID.test(i)
    ? null
    : { startedAt, id: i };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TermEvaluation = {
  mode: EvaluationMode;
  term: TermSummary;
  /** The hard attribute of the event (spec v4 §2); null when there is none. */
  hardAttribute: { attribute: string; nonDeterminingValues: string[] } | null;
  hasRooms: boolean;
  /** When the next evaluation is due; null when none is scheduled. */
  scheduledAt: Date | null;
  view: TermEvaluationView;
};

/**
 * The organizer's term evaluation (S3-01): the evaluation mode, the view of a
 * term, a recalculation on request and the evidence of every run. Reading
 * never evaluates; a recalculation is queued for the evaluation worker.
 */
@Injectable()
export class TermEvaluationService {
  constructor(
    private readonly repository: TermEvaluationRepository,
    private readonly queue: EvaluationQueueRepository,
    private readonly answers: HardAttributeAnswers,
  ) {}

  async mode(scope: EventScope): Promise<EvaluationMode> {
    const mode = await this.repository.findMode(scope);
    if (!mode) throw notAvailable();
    return mode;
  }

  /** Switching never evaluates or changes a participation by itself. */
  async saveMode(
    scope: EventScope,
    mode: EvaluationMode,
  ): Promise<EvaluationMode> {
    if (!(await this.repository.saveMode(scope, mode))) throw notAvailable();
    return mode;
  }

  async term(scope: EventScope, termId: string): Promise<TermEvaluation> {
    const data = await this.repository.findTerm(scope, termId);
    if (!data) throw notAvailable();
    const hard = data.rules.hardAttribute;
    const answers = hard
      ? await this.answers.answers(
          scope.eventId,
          hard.attribute,
          data.people.map((person) => person.registrationId),
        )
      : new Map<string, string | null>();
    return {
      mode: data.mode,
      term: data.term,
      hardAttribute: hard && {
        attribute: hard.attribute,
        nonDeterminingValues: [...hard.nonDeterminingValues],
      },
      hasRooms: data.hasRooms,
      scheduledAt: data.scheduledAt,
      view: buildTermView({
        ...data,
        // A recalculation the organizer asked for counts as running at once.
        isRunning: data.isRunning || data.isRequested,
        people: data.people.map((person) => ({
          ...person,
          answer: answers.get(person.registrationId) ?? null,
        })),
      }),
    };
  }

  /**
   * "Přepočítat", in either mode: the term is evaluated right away, after a
   * running evaluation if there is one. Nothing is confirmed or owed.
   */
  async recalculate(
    scope: EventScope,
    termId: string,
  ): Promise<TermEvaluation> {
    if (!(await this.repository.isTermInScope(scope, termId))) {
      throw notAvailable();
    }
    await this.queue.request(scope.eventId, termId, scope.ownerId);
    return this.term(scope, termId);
  }

  /** One page of a term's runs; the cursor belongs to the term it came from. */
  async runs(
    scope: EventScope,
    termId: string,
    query: { limit?: number; cursor?: string } = {},
  ): Promise<{
    inputVersion: number;
    runs: RunListItem[];
    nextCursor: string | null;
  }> {
    const limit = pageLimit(query.limit, RUN_PAGE);
    const after =
      query.cursor === undefined
        ? undefined
        : decodeCursor(query.cursor, (value) => parseRunCursor(value, termId));
    const found = await this.repository.findRuns(scope, termId, {
      limit,
      after,
    });
    if (!found) throw notAvailable();
    const last = found.runs[found.runs.length - 1];
    return {
      inputVersion: found.inputVersion,
      runs: found.runs,
      nextCursor:
        found.hasMore && last
          ? encodeCursor({
              t: termId,
              s: last.startedAt.toISOString(),
              i: last.id,
            })
          : null,
    };
  }

  async run(scope: EventScope, runId: string): Promise<RunEvidence> {
    const run = await this.repository.findRun(scope, runId);
    if (!run) throw notAvailable();
    return run;
  }
}
