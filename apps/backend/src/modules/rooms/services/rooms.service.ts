import { TermRoom } from '@/modules/accommodation/domain/evaluation-input';
import {
  capacityOf,
  Feasibility,
  TermFeasibility,
} from '@/modules/accommodation/services/term-feasibility';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  findCapacityShortfalls,
  RoomInput,
  RoomsOverviewModel,
  RoomTermSetting,
  shrunkTerms,
  TermCapacity,
} from '@/modules/rooms/domain/room';
import {
  isUniqueViolation,
  LockedRooms,
  RoomsRepository,
} from '@/modules/rooms/repositories/rooms.repository';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

// Error bodies carry a `code` (and the form `field` where one fits) next to
// the Czech `message`, so the form can put the error at the right input.
const notAvailable = (): NotFoundException =>
  new NotFoundException('Záznam není dostupný');

const labelTaken = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'room_label_taken',
    field: 'label',
    message: 'Pokoj s tímto označením už v akci existuje.',
  });

/** Why a term refuses the change: too few beds, or rooms the rules cannot fill. */
type ConflictReason = 'capacity' | 'incompatible_rooms';

type TermConflict = {
  termId: string;
  termLabel: string;
  reason: ConflictReason;
  proposedCapacity: number;
  confirmedParticipants: number;
};

const conflictText = (conflict: TermConflict): string =>
  conflict.reason === 'capacity'
    ? `${conflict.termLabel} (nová kapacita ${conflict.proposedCapacity}, potvrzeno ${conflict.confirmedParticipants})`
    : `${conflict.termLabel} (podle pravidel ubytování je nelze rozdělit do pokojů)`;

/** 409 naming every term the change refuses and why (#560); nothing is saved. */
const notFitting = (conflicts: TermConflict[]): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: conflicts.some((conflict) => conflict.reason === 'capacity')
      ? 'capacity_below_confirmed'
      : 'incompatible_rooms',
    conflicts,
    message:
      'Potvrzení účastníci by se po změně do pokojů nevešli: ' +
      conflicts.map(conflictText).join('; '),
  });

const checkUnavailable = (): ServiceUnavailableException =>
  new ServiceUnavailableException({
    statusCode: 503,
    code: 'check_unavailable',
    message: 'Kapacitu se nepodařilo ověřit. Zkuste to znovu.',
  });

const termUnknown = (): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    code: 'term_unknown',
    field: 'terms',
    message: 'Dostupnost lze vybrat jen z termínů této akce.',
  });

const termChanged = (): ConflictException =>
  new ConflictException({
    statusCode: 409,
    code: 'term_changed',
    message:
      'Termín se mezitím změnil. Načtěte aktuální stav a zkuste to znovu.',
  });

/** How often a change checks again when a term moves under it. */
const ATTEMPTS = 3;

/** A room's settings after a change: `label` and terms, or nothing when deleted. */
type RoomAfter = { roomId: string; label: string; terms: RoomTermSetting[] };

@Injectable()
export class RoomsService {
  constructor(
    private readonly repository: RoomsRepository,
    private readonly feasibility: TermFeasibility,
  ) {}

  /** A foreign event looks the same as a missing one (S2-03). */
  async get(scope: EventScope): Promise<RoomsOverviewModel> {
    const overview = await this.repository.findOverview(scope);
    if (!overview) throw notAvailable();
    return overview;
  }

  async add(scope: EventScope, input: RoomInput): Promise<RoomsOverviewModel> {
    // A new room only adds beds: nobody confirmed can stop fitting.
    await this.write(
      scope,
      input.terms.map((term) => term.termId),
      null,
      async (rooms) => {
        await rooms.insertRoom(input);
        return true;
      },
    );
    return this.get(scope);
  }

  async update(
    scope: EventScope,
    roomId: string,
    input: RoomInput,
  ): Promise<RoomsOverviewModel> {
    await this.write(
      scope,
      input.terms.map((term) => term.termId),
      { roomId, label: input.label, terms: input.terms },
      (rooms) => rooms.updateRoom(roomId, input),
    );
    return this.get(scope);
  }

  async remove(scope: EventScope, roomId: string): Promise<RoomsOverviewModel> {
    await this.write(scope, [], { roomId, label: '', terms: [] }, (rooms) =>
      rooms.deleteRoom(roomId),
    );
    return this.get(scope);
  }

  /**
   * Checks that the confirmed participants still fit every term the room
   * loses beds in, then applies `change` under the term locks if none of
   * those terms changed since; otherwise checks again (§3.6, #560). The
   * solver never runs under a lock. Throwing rolls the whole change back, so
   * a change touching several terms is saved completely or not at all.
   * Nothing here depends on the event being open or locked: rooms stay
   * editable (S2-05).
   */
  private async write(
    scope: EventScope,
    termIds: string[],
    after: RoomAfter | null,
    change: (rooms: LockedRooms) => Promise<boolean>,
  ): Promise<void> {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const checked = after
        ? await this.checkFits(scope, after)
        : new Map<string, number>();
      let outcome;
      try {
        outcome = await this.repository.withLockedRooms(scope, (rooms) =>
          this.apply(rooms, termIds, checked, change),
        );
      } catch (error) {
        if (isUniqueViolation(error)) throw labelTaken();
        throw error;
      }
      if (!outcome.found) throw notAvailable();
      if (outcome.result === 'saved') return;
    }
    throw termChanged();
  }

  private async apply(
    rooms: LockedRooms,
    termIds: string[],
    checked: ReadonlyMap<string, number>,
    change: (rooms: LockedRooms) => Promise<boolean>,
  ): Promise<'saved' | 'changed'> {
    // A confirmation or another room change after the check: check again.
    if (!(await rooms.isAtVersions(checked))) return 'changed';
    const before = await rooms.termCapacities();
    const known = new Set(before.map((term) => term.id));
    if (termIds.some((termId) => !known.has(termId))) throw termUnknown();
    if (!(await change(rooms))) throw notAvailable();
    // A term that did not fit before the change is not blamed on it, unless
    // the change lowers its beds below the confirmed participants.
    const shortfalls = findCapacityShortfalls(
      before,
      await rooms.termCapacities(),
    );
    if (shortfalls.length > 0) {
      throw notFitting(shortfalls.map((term) => shortfall(term)));
    }
    return 'saved';
  }

  /**
   * The input version of every term of the event as the check read them,
   * once the confirmed participants were found to fit every term the room
   * loses beds in. Throws the refusal for the terms they no longer fit. The
   * versions are read first, so a change after any read is caught under the
   * lock, whichever term it touched.
   */
  private async checkFits(
    scope: EventScope,
    after: RoomAfter,
  ): Promise<Map<string, number>> {
    const read = await this.repository.termVersions(scope.eventId);
    // The caller's event first: nothing is checked, or told, about another one.
    const overview = await this.repository.findOverview(scope);
    if (!overview) throw notAvailable();
    // A term of another event is refused before anything is checked.
    const known = new Set(overview.terms.map((term) => term.id));
    if (after.terms.some((term) => !known.has(term.termId)))
      throw termUnknown();
    const room = overview.rooms.find(
      (candidate) => candidate.id === after.roomId,
    );
    const versions = new Map(
      overview.terms.map((term) => [term.id, read.get(term.id) ?? 0]),
    );
    // A room not of this event is refused under the lock.
    if (!room) return versions;
    const conflicts: TermConflict[] = [];
    for (const termId of shrunkTerms(room.terms, after.terms)) {
      const term = await this.feasibility.load(scope.eventId, termId);
      if (!term) continue;
      const confirmed = term.participants.filter((p) => p.isConfirmed).length;
      const rooms = roomsAfter(term.rooms, after, termId);
      const verdict: Feasibility =
        confirmed === 0
          ? 'fits'
          : await this.feasibility.check(term, { rooms });
      if (verdict === 'unavailable') throw checkUnavailable();
      if (verdict === 'fits') continue;
      // A term the confirmed participants did not fit already is left to the
      // bed count under the lock, so corrections can come in any order.
      const before = await this.feasibility.check(term);
      if (before === 'unavailable') throw checkUnavailable();
      if (before !== 'fits') continue;
      conflicts.push({
        termId,
        termLabel:
          overview.terms.find((candidate) => candidate.id === termId)?.label ??
          '',
        reason: verdict === 'no_capacity' ? 'capacity' : 'incompatible_rooms',
        proposedCapacity: capacityOf(rooms),
        confirmedParticipants: confirmed,
      });
    }
    if (conflicts.length > 0) throw notFitting(conflicts);
    return versions;
  }
}

const shortfall = (term: TermCapacity): TermConflict => ({
  termId: term.id,
  termLabel: term.label,
  reason: 'capacity',
  proposedCapacity: term.capacity,
  confirmedParticipants: term.confirmed,
});

/** The term's available rooms with the changed room as it would be, in the order the term reads them. */
const roomsAfter = (
  rooms: TermRoom[],
  after: RoomAfter,
  termId: string,
): TermRoom[] => {
  const setting = after.terms.find((term) => term.termId === termId);
  const others = rooms.filter((room) => room.roomId !== after.roomId);
  if (!setting?.isAvailable) return others;
  return [
    ...others,
    {
      roomId: after.roomId,
      label: after.label,
      baseBeds: setting.baseBeds,
      extraBeds: setting.extraBeds,
    },
  ].sort(
    (a, b) =>
      a.label.localeCompare(b.label) || a.roomId.localeCompare(b.roomId),
  );
};
