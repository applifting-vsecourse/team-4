import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  confirmedTermsOf,
  termLayoutChanged,
} from '@/modules/accommodation/repositories/term-inputs';
import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  byName,
  fullName,
  invalidWishes,
  Roommate,
  RoommateWishes,
} from '@/modules/registrations/domain/roommate-wish';
import { Injectable } from '@nestjs/common';

/** What saving the wishes did; null when the participant cannot use them. */
export type WishesSave =
  | {
      result: 'saved';
      wishes: RoommateWishes;
      change: { original: Roommate[]; proposed: Roommate[] };
    }
  | { result: 'invalid'; message: string }
  | null;

export type OrganizerWishesSave =
  WishesSave | { result: 'stale' } | { result: 'unchanged' };

const confirmedSomewhere = {
  terms: { some: { status: 'confirmed' as const } },
};

const named = { id: true, firstName: true, lastName: true } as const;

const roommate = (person: {
  id: string;
  firstName: string;
  lastName: string;
}): Roommate => ({ registrationId: person.id, name: fullName(person) });

/** Roommate wishes of registrations (S4-05, #339). */
@Injectable()
export class RoommateWishesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The author's candidates and wishes; null unless the registration is the
   * participant's own and confirmed in at least one term.
   */
  async findForParticipant(
    accountId: string,
    registrationId: string,
  ): Promise<RoommateWishes | null> {
    return this.read(this.prisma, accountId, registrationId);
  }

  /**
   * Replaces the author's wishes with `registrationIds`, or nothing. The
   * author's registration is locked first, so two saves of the same author
   * run one after the other. NO KEY UPDATE leaves the key-share locks of the
   * wishes' foreign keys free, so two people saving wishes for each other at
   * once don't deadlock.
   *
   * A wish that came or went makes the room proposals stale of the terms
   * where both people are confirmed (phase-2 spec §7.1).
   */
  async replaceForParticipant(
    accountId: string,
    registrationId: string,
    registrationIds: readonly string[],
  ): Promise<WishesSave> {
    return this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ eventId: string }[]>`
        SELECT "eventId" FROM "registration"
        WHERE "id" = ${registrationId}::uuid
          AND "participantAccountId" = ${accountId}::uuid
        FOR NO KEY UPDATE`;
      if (!locked) return null;
      return this.replaceInTransaction(
        tx,
        accountId,
        registrationId,
        registrationIds,
        locked.eventId,
      );
    });
  }

  /** Reuses the same validation and room-layout invalidation in a larger save transaction. */
  async replaceInTransaction(
    tx: Prisma.TransactionClient,
    accountId: string,
    registrationId: string,
    registrationIds: readonly string[],
    eventId?: string,
  ): Promise<WishesSave> {
    const current = await this.read(tx, accountId, registrationId);
    if (!current) return null;
    return this.replaceAgainstCurrent(
      tx,
      registrationId,
      registrationIds,
      current,
      eventId ??
        (
          await tx.registration.findUniqueOrThrow({
            where: { id: registrationId },
            select: { eventId: true },
          })
        ).eventId,
    );
  }

  /** Replaces wishes after proving the organizer's scope inside the transaction. */
  async replaceForOrganizerInTransaction(
    tx: Prisma.TransactionClient,
    scope: EventScope,
    registrationId: string,
    registrationIds: readonly string[],
    expectedIds: readonly string[],
  ): Promise<OrganizerWishesSave> {
    const current = await this.readForOrganizer(
      tx,
      scope,
      registrationId,
      true,
    );
    if (!current) return null;
    const currentIds = current.wishes
      .map((person) => person.registrationId)
      .sort();
    const openedIds = [...expectedIds].sort();
    if (
      currentIds.length !== openedIds.length ||
      currentIds.some((id, index) => id !== openedIds[index])
    )
      return { result: 'stale' };
    const selectedIds = [...registrationIds].sort();
    if (
      currentIds.length === selectedIds.length &&
      currentIds.every((id, index) => id === selectedIds[index])
    )
      return { result: 'unchanged' };
    return this.replaceAgainstCurrent(
      tx,
      registrationId,
      registrationIds,
      current,
      scope.eventId,
    );
  }

  private async replaceAgainstCurrent(
    tx: Prisma.TransactionClient,
    registrationId: string,
    registrationIds: readonly string[],
    current: RoommateWishes,
    eventId: string,
  ): Promise<WishesSave> {
    const invalid = invalidWishes(
      registrationId,
      registrationIds,
      new Set(current.candidates.map((c) => c.registrationId)),
      new Set(current.wishes.map((w) => w.registrationId)),
    );
    if (invalid) return { result: 'invalid', message: invalid };
    await tx.roommateWish.deleteMany({
      where: {
        fromRegistrationId: registrationId,
        toRegistrationId: { notIn: [...registrationIds] },
      },
    });
    await tx.roommateWish.createMany({
      data: registrationIds.map((toRegistrationId) => ({
        eventId,
        fromRegistrationId: registrationId,
        toRegistrationId,
      })),
      skipDuplicates: true,
    });
    const before = new Set(current.wishes.map((w) => w.registrationId));
    const after = new Set(registrationIds);
    const changed = [
      ...[...before].filter((id) => !after.has(id)),
      ...[...after].filter((id) => !before.has(id)),
    ];
    if (changed.length > 0) {
      const own = await confirmedTermsOf(tx, registrationId);
      const shared = await tx.registrationTerm.findMany({
        where: {
          registrationId: { in: changed },
          status: 'confirmed',
          termId: { in: own },
        },
        select: { termId: true },
        distinct: ['termId'],
      });
      await termLayoutChanged(
        tx,
        eventId,
        shared.map((row) => row.termId),
      );
    }
    const known = new Map(
      [...current.wishes, ...current.candidates].map((person) => [
        person.registrationId,
        person,
      ]),
    );
    const proposed = [...known.values()]
      .filter((person) => after.has(person.registrationId))
      .sort(byName);
    return {
      result: 'saved',
      wishes: { candidates: current.candidates, wishes: proposed },
      change: { original: current.wishes, proposed },
    };
  }

  /**
   * The wishes of a registration as its event's organizer sees them;
   * undefined for a registration outside the organizer's events.
   */
  async findForOrganizer(
    scope: EventScope,
    registrationId: string,
  ): Promise<Roommate[] | undefined> {
    const current = await this.readForOrganizer(
      this.prisma,
      scope,
      registrationId,
    );
    if (!current) return undefined;
    return current.wishes;
  }

  async findEditorForOrganizer(
    scope: EventScope,
    registrationId: string,
  ): Promise<RoommateWishes | undefined> {
    return (
      (await this.readForOrganizer(this.prisma, scope, registrationId)) ??
      undefined
    );
  }

  private async readForOrganizer(
    db: Prisma.TransactionClient | PrismaService,
    scope: EventScope,
    registrationId: string,
    requireConfirmed = false,
  ): Promise<RoommateWishes | null> {
    const registration = await db.registration.findFirst({
      where: {
        id: registrationId,
        eventId: scope.eventId,
        organizationId: scope.organizationId,
        ...(requireConfirmed ? confirmedSomewhere : {}),
        event: { organization: { ownerId: scope.ownerId } },
      },
      select: {
        eventId: true,
        roommateWishes: { select: { to: { select: named } } },
      },
    });
    if (!registration) return null;
    const candidates = await db.registration.findMany({
      where: {
        eventId: registration.eventId,
        id: { not: registrationId },
        ...confirmedSomewhere,
      },
      select: named,
    });
    return {
      candidates: candidates.map(roommate).sort(byName),
      wishes: registration.roommateWishes
        .map((w) => roommate(w.to))
        .sort(byName),
    };
  }

  private async read(
    db: Prisma.TransactionClient,
    accountId: string,
    registrationId: string,
  ): Promise<RoommateWishes | null> {
    const author = await db.registration.findFirst({
      where: {
        id: registrationId,
        participantAccountId: accountId,
        ...confirmedSomewhere,
      },
      select: {
        eventId: true,
        roommateWishes: { select: { to: { select: named } } },
      },
    });
    if (!author) return null;
    const candidates = await db.registration.findMany({
      where: {
        eventId: author.eventId,
        id: { not: registrationId },
        ...confirmedSomewhere,
      },
      select: named,
    });
    return {
      candidates: candidates.map(roommate).sort(byName),
      wishes: author.roommateWishes.map((w) => roommate(w.to)).sort(byName),
    };
  }
}
