import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  answersSelect,
  hardAttributeFrom,
  questionAttributesSelect,
} from '@/modules/accommodation/domain/attributes';
import { fromDate } from '@/modules/events/domain/calendar-date';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  ManagedRegistrationDetailModel,
  ManagedRegistrationModel,
  RegistrationFilter,
} from '@/modules/registrations/domain/managed-registration';
import { answersView } from '@/modules/registrations/domain/questions';
import {
  needsOf,
  needsSelect,
} from '@/modules/registrations/domain/registration-needs';
import { questionSelect } from '@/modules/registrations/repositories/registration-questions.repository';
import { Injectable } from '@nestjs/common';

const registrationSelect = {
  id: true,
  receivedAt: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  gender: true,
  genderOther: true,
  answers: answersSelect,
  variableSymbol: true,
  paymentReminderAt: true,
  // Whether the accommodation must be determined by hand (F64, S3-01).
  event: {
    select: {
      accommodationRules: {
        select: { hardAttribute: true, nonDeterminingValues: true },
      },
      // A determination counts only with a value the question still has (#485).
      questions: questionAttributesSelect,
    },
  },
  accommodationManualValue: {
    select: { attribute: true, value: true, basedOnAnswer: true },
  },
  terms: {
    orderBy: [{ term: { startDate: 'asc' } }, { termId: 'asc' }],
    select: {
      termId: true,
      status: true,
      priceMinor: true,
      term: { select: { label: true, startDate: true, endDate: true } },
    },
  },
  payments: {
    orderBy: [{ receivedOn: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, receivedOn: true, amountMinor: true, source: true },
  },
  refunds: {
    orderBy: [{ refundedOn: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, refundedOn: true, amountMinor: true, note: true },
  },
} satisfies Prisma.RegistrationSelect;

/** The list leaves out what only the detail shows (F63). */
const detailSelect = {
  ...registrationSelect,
  version: true,
  ...needsSelect,
  event: {
    select: {
      ...registrationSelect.event.select,
      questions: questionSelect,
    },
  },
} satisfies Prisma.RegistrationSelect;

const registrationOf = (
  row: Prisma.RegistrationGetPayload<{ select: typeof registrationSelect }>,
): ConstructorParameters<typeof ManagedRegistrationModel> => [
  row.id,
  row.receivedAt,
  row.firstName,
  row.lastName,
  row.email,
  row.phone,
  row.terms.map((term) => ({
    termId: term.termId,
    label: term.term.label,
    startDate: fromDate(term.term.startDate),
    endDate: fromDate(term.term.endDate),
    priceMinor: term.priceMinor,
    status: term.status,
  })),
  row.variableSymbol,
  row.paymentReminderAt,
  row.payments.map((payment) => ({
    id: payment.id,
    receivedOn: fromDate(payment.receivedOn),
    amountMinor: payment.amountMinor,
    source: payment.source,
  })),
  row.gender,
  row.genderOther,
  {
    hardAttribute: hardAttributeFrom(
      row.event.accommodationRules ?? null,
      row.event.questions,
    ),
    manualValue: row.accommodationManualValue,
    answers: row.answers,
  },
  row.refunds.map((refund) => ({
    id: refund.id,
    refundedOn: fromDate(refund.refundedOn),
    amountMinor: refund.amountMinor,
    note: refund.note,
  })),
];

const toModel = (
  row: Prisma.RegistrationGetPayload<{ select: typeof registrationSelect }>,
): ManagedRegistrationModel =>
  new ManagedRegistrationModel(...registrationOf(row));

const toDetail = (
  row: Prisma.RegistrationGetPayload<{ select: typeof detailSelect }>,
): ManagedRegistrationDetailModel =>
  new ManagedRegistrationDetailModel(
    registrationOf(row),
    needsOf(row),
    row.version,
    answersView(row.event.questions, row.answers),
  );

/** Registrations of the scope's event only, of an organization of the caller (§3.2). */
const inScope = (scope: EventScope): Prisma.RegistrationWhereInput => ({
  eventId: scope.eventId,
  organizationId: scope.organizationId,
  event: { organization: { ownerId: scope.ownerId } },
});

export type NeedsCorrection =
  | { kind: 'corrected'; registration: ManagedRegistrationDetailModel }
  | { kind: 'not_found' }
  /** The registration changed after the organizer loaded it. */
  | { kind: 'stale' }
  /** A participant change request waits for a decision. */
  | { kind: 'change_pending' };

@Injectable()
export class EventRegistrationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Null when the event is not in an organization of the caller. Term and
   * status are matched on one registration term (data-model.md §3.10); the
   * payment state is derived, so the service filters on it.
   */
  async findAll(
    scope: EventScope,
    filter: Pick<RegistrationFilter, 'termId' | 'status'>,
  ): Promise<{
    total: number;
    registrations: ManagedRegistrationModel[];
  } | null> {
    const event = await this.prisma.event.findFirst({
      where: {
        id: scope.eventId,
        organizationId: scope.organizationId,
        organization: { ownerId: scope.ownerId },
      },
      select: { id: true },
    });
    if (!event) return null;
    const byTerm =
      filter.termId || filter.status
        ? { terms: { some: { termId: filter.termId, status: filter.status } } }
        : {};
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.registration.count({ where: inScope(scope) }),
      this.prisma.registration.findMany({
        where: { ...inScope(scope), ...byTerm },
        orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }],
        select: registrationSelect,
      }),
    ]);
    return { total, registrations: rows.map(toModel) };
  }

  /** Null for a registration of another event, organization or owner. */
  async findOne(
    scope: EventScope,
    registrationId: string,
  ): Promise<ManagedRegistrationDetailModel | null> {
    const row = await this.prisma.registration.findFirst({
      where: { id: registrationId, ...inScope(scope) },
      select: detailSelect,
    });
    return row ? toDetail(row) : null;
  }
}
