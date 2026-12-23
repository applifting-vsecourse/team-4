import { randomBytes } from 'node:crypto';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { fromDate, toDate } from '@/modules/events/domain/calendar-date';
import {
  CatalogFilter,
  CatalogPosition,
} from '@/modules/events/domain/catalog-query';
import {
  capacityFromBeds,
  EventDetailModel,
  EventInput,
  EventStatus,
  EventSummaryModel,
  EventTermModel,
  OpeningInput,
  PublicCatalogEventModel,
  PublicCatalogItemModel,
  PublicEventModel,
  publicRegistrationStatus,
  TermInput,
} from '@/modules/events/domain/event';
import { PaymentSettings } from '@/modules/events/domain/payment-settings';
import {
  PresentationInput,
  PublicContact,
} from '@/modules/events/domain/presentation';
import { FreeLimitRefusal } from '@/modules/plans/domain/free-limits';
import { FreeLimitsService } from '@/modules/plans/services/free-limits.service';
import { formOf } from '@/modules/registrations/domain/questions';
import { questionSelect } from '@/modules/registrations/repositories/registration-questions.repository';
import { Injectable } from '@nestjs/common';

/** Every lookup carries the organization and its owner (data-model.md §3.2). */
export type EventScope = {
  organizationId: string;
  ownerId: string;
  eventId: string;
};

export type CreateOutcome =
  | { kind: 'created'; eventId: string }
  | { kind: 'not_found' }
  /** The key created an event in another organization. */
  | { kind: 'key_reused' }
  | { kind: 'refused'; refusal: FreeLimitRefusal };

export type NewPhoto = {
  contentType: string;
  data: Uint8Array<ArrayBuffer>;
};

export type StoredPhoto = { body: Uint8Array; contentType: string };

export type StoredTerm = {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
};

/**
 * Writes on one event inside a transaction that holds the event row lock, so
 * the lock check, the overlap check and the write cannot interleave with
 * another write on the same event or with its first opening (S2-06).
 */
export class LockedEvent {
  constructor(
    private readonly tx: Prisma.TransactionClient,
    public readonly eventId: string,
    public readonly isLocked: boolean,
    public readonly status: EventStatus,
  ) {}

  /** What the opening preconditions are checked against, read under the lock. */
  async openingInput(): Promise<OpeningInput> {
    const event = await this.tx.event.findUniqueOrThrow({
      where: { id: this.eventId },
      select: {
        name: true,
        description: true,
        location: true,
        bankAccountPrefix: true,
        bankAccountNumber: true,
        bankCode: true,
        paymentReminderDays: true,
        _count: { select: { terms: true } },
      },
    });
    const paidTermCount = await this.tx.eventTerm.count({
      where: { eventId: this.eventId, priceMinor: { gt: 0 } },
    });
    return {
      name: event.name,
      description: event.description,
      location: event.location,
      termCount: event._count.terms,
      paidTermCount,
      paymentSettings: toPaymentSettings(event),
    };
  }

  /** The first opening also stamps `firstOpenedAt`, which locks the event. */
  async open(): Promise<void> {
    await this.tx.event.update({
      where: { id: this.eventId },
      data: { status: 'open', firstOpenedAt: new Date() },
    });
  }

  async terms(): Promise<StoredTerm[]> {
    const rows = await this.tx.eventTerm.findMany({
      where: { eventId: this.eventId },
      select: { id: true, label: true, startDate: true, endDate: true },
    });
    return rows.map((row) => ({
      id: row.id,
      label: row.label,
      startDate: fromDate(row.startDate),
      endDate: fromDate(row.endDate),
    }));
  }

  async updateBasics(input: EventInput): Promise<void> {
    await this.tx.event.update({
      where: { id: this.eventId },
      data: input,
    });
  }

  async setPublished(isPublished: boolean): Promise<void> {
    await this.tx.event.update({
      where: { id: this.eventId },
      data: { isPublished },
    });
  }

  async setChangeApprovalDays(days: number | null): Promise<void> {
    await this.tx.event.update({
      where: { id: this.eventId },
      data: { changeApprovalDays: days },
    });
  }

  async description(): Promise<string> {
    const event = await this.tx.event.findUniqueOrThrow({
      where: { id: this.eventId },
      select: { description: true },
    });
    return event.description;
  }

  async updatePresentation(input: PresentationInput): Promise<void> {
    await this.tx.event.update({
      where: { id: this.eventId },
      data: {
        description: input.description,
        conditions: input.conditions,
        contactName: input.contact?.name ?? null,
        contactEmail: input.contact?.email ?? null,
        contactPhone: input.contact?.phone ?? null,
      },
    });
  }

  async photoCount(): Promise<number> {
    return this.tx.eventPhoto.count({ where: { eventId: this.eventId } });
  }

  async insertPhoto(photo: NewPhoto): Promise<void> {
    await this.tx.eventPhoto.create({
      data: {
        eventId: this.eventId,
        contentType: photo.contentType,
        byteSize: photo.data.byteLength,
        data: photo.data,
      },
    });
  }

  /** False when the photo does not belong to this event. */
  async deletePhoto(photoId: string): Promise<boolean> {
    const { count } = await this.tx.eventPhoto.deleteMany({
      where: { id: photoId, eventId: this.eventId },
    });
    return count > 0;
  }

  async updatePaymentSettings(settings: PaymentSettings): Promise<void> {
    await this.tx.event.update({
      where: { id: this.eventId },
      data: settings,
    });
  }

  async insertTerm(input: TermInput): Promise<void> {
    await this.tx.eventTerm.create({
      data: { eventId: this.eventId, ...termData(input) },
    });
  }

  /** False when the term does not belong to this event. */
  async updateTerm(termId: string, input: TermInput): Promise<boolean> {
    const { count } = await this.tx.eventTerm.updateMany({
      where: { id: termId, eventId: this.eventId },
      data: termData(input),
    });
    return count === 1;
  }

  /** False when the term does not belong to this event. */
  async deleteTerm(termId: string): Promise<boolean> {
    const { count } = await this.tx.eventTerm.deleteMany({
      where: { id: termId, eventId: this.eventId },
    });
    return count === 1;
  }
}

const termData = (
  input: TermInput,
): Pick<
  Prisma.EventTermUncheckedCreateInput,
  'label' | 'startDate' | 'endDate' | 'priceMinor'
> => ({
  label: input.label,
  startDate: toDate(input.startDate),
  endDate: toDate(input.endDate),
  priceMinor: input.priceMinor,
});

const toPaymentSettings = (event: {
  bankAccountPrefix: string | null;
  bankAccountNumber: string | null;
  bankCode: string | null;
  paymentReminderDays: number | null;
}): PaymentSettings | null =>
  event.bankAccountNumber !== null &&
  event.bankCode !== null &&
  event.paymentReminderDays !== null
    ? {
        bankAccountPrefix: event.bankAccountPrefix,
        bankAccountNumber: event.bankAccountNumber,
        bankCode: event.bankCode,
        paymentReminderDays: event.paymentReminderDays,
      }
    : null;

const toContact = (event: {
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
}): PublicContact | null =>
  event.contactName !== null ||
  event.contactEmail !== null ||
  event.contactPhone !== null
    ? {
        name: event.contactName,
        email: event.contactEmail,
        phone: event.contactPhone,
      }
    : null;

const PRESENTATION_SELECT = {
  conditions: true,
  contactName: true,
  contactEmail: true,
  contactPhone: true,
  photos: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true },
  },
} satisfies Prisma.EventSelect;

const PUBLIC_TERM_SELECT = {
  orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
  select: {
    id: true,
    label: true,
    startDate: true,
    endDate: true,
    priceMinor: true,
  },
} satisfies Prisma.Event$termsArgs;

const toPublicTerm = (term: {
  id: string;
  label: string;
  startDate: Date;
  endDate: Date;
  priceMinor: number;
}): Omit<EventTermModel, 'capacity' | 'programmeItemCount'> => ({
  id: term.id,
  label: term.label,
  startDate: fromDate(term.startDate),
  endDate: fromDate(term.endDate),
  priceMinor: term.priceMinor,
});

type SelectedCatalogRow = {
  publicId: string;
  name: string;
  organizationName: string;
  location: string;
  status: EventStatus;
  /** Start of the nearest term, `yyyy-MM-dd`. */
  start: string;
};

/** A text as a LIKE pattern that matches it literally anywhere. */
const containing = (text: string): string =>
  `%${text.trim().replace(/[\\%_]/g, '\\$&')}%`;

const CZECH = Prisma.raw('"cs-x-icu"');
// Link ids tie-break like the former `localeCompare()`: the ICU root collation.
const ROOT = Prisma.raw('"und-x-icu"');
// Same folding as the frontend search: case and diacritics are ignored.
const folded = (column: Prisma.Sql): Prisma.Sql =>
  Prisma.sql`unaccent(lower(${column}))`;

/**
 * The events of one catalog page, plus one more when a page follows. Czech
 * sort and the nearest term first are the order of the whole list; the
 * continuation compares the same three keys, so it holds when events change.
 */
const selectCatalogPage = (
  filter: CatalogFilter,
  page: { limit: number; after?: CatalogPosition },
): Prisma.Sql => {
  const q = filter.q?.trim();
  const place = filter.place?.trim();
  const conditions = [
    Prisma.sql`e."isPublished"`,
    ...(filter.open ? [Prisma.sql`e."status" = 'open'`] : []),
    ...(q
      ? [
          Prisma.sql`(${folded(Prisma.sql`e."name"`)} LIKE ${folded(Prisma.sql`${containing(q)}::text`)} ESCAPE '\\'
            OR ${folded(Prisma.sql`o."name"`)} LIKE ${folded(Prisma.sql`${containing(q)}::text`)} ESCAPE '\\')`,
        ]
      : []),
    ...(place
      ? [
          Prisma.sql`${folded(Prisma.sql`e."location"`)} LIKE ${folded(Prisma.sql`${containing(place)}::text`)} ESCAPE '\\'`,
        ]
      : []),
    ...(filter.from || filter.to
      ? [
          Prisma.sql`EXISTS (
            SELECT 1 FROM "event_term" t WHERE t."eventId" = e."id"
              ${filter.to ? Prisma.sql`AND t."startDate" <= ${filter.to}::date` : Prisma.empty}
              ${filter.from ? Prisma.sql`AND t."endDate" >= ${filter.from}::date` : Prisma.empty})`,
        ]
      : []),
  ];
  const after = page.after
    ? Prisma.sql`WHERE (c."start", c."name" COLLATE ${CZECH}, c."publicId" COLLATE ${ROOT})
        > (${page.after.start}::date, ${page.after.name} COLLATE ${CZECH}, ${page.after.publicId} COLLATE ${ROOT})`
    : Prisma.empty;
  return Prisma.sql`
    WITH c AS (
      SELECT e."publicId", e."name", o."name" AS "organizationName", e."location", e."status",
        COALESCE(
          (SELECT MIN(t."startDate") FROM "event_term" t WHERE t."eventId" = e."id"),
          DATE '9999-12-31') AS "start"
      FROM "event" e JOIN "organization" o ON o."id" = e."organizationId"
      WHERE ${Prisma.join(conditions, ' AND ')}
    )
    SELECT c."publicId", c."name", c."organizationName", c."location", c."status",
      to_char(c."start", 'YYYY-MM-DD') AS "start"
    FROM c ${after}
    ORDER BY c."start", c."name" COLLATE ${CZECH}, c."publicId" COLLATE ${ROOT}
    LIMIT ${page.limit + 1}`;
};

// 9 random bytes are 12 URL-safe characters for the public link /e/:publicId.
const newPublicId = (): string => randomBytes(9).toString('base64url');

@Injectable()
export class EventsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly freeLimits: FreeLimitsService,
  ) {}

  /** Null when the organization is not owned by the caller. */
  async findAllInOrganization(
    organizationId: string,
    ownerId: string,
  ): Promise<EventSummaryModel[] | null> {
    const organization = await this.prisma.organization.findFirst({
      where: { id: organizationId, ownerId },
      select: {
        events: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            name: true,
            description: true,
            location: true,
            status: true,
            terms: { select: { startDate: true, endDate: true } },
          },
        },
      },
    });
    if (!organization) return null;
    return organization.events.map((event) => {
      const starts = event.terms.map((term) => fromDate(term.startDate));
      const ends = event.terms.map((term) => fromDate(term.endDate));
      return new EventSummaryModel(
        event.id,
        event.name,
        event.description,
        event.location,
        event.status,
        event.terms.length,
        event.terms.length > 0
          ? {
              startDate: starts.reduce((a, b) => (b < a ? b : a)),
              endDate: ends.reduce((a, b) => (b > a ? b : a)),
            }
          : null,
      );
    });
  }

  async findDetail(scope: EventScope): Promise<EventDetailModel | null> {
    const event = await this.prisma.event.findFirst({
      where: {
        id: scope.eventId,
        organizationId: scope.organizationId,
        organization: { ownerId: scope.ownerId },
      },
      select: {
        id: true,
        publicId: true,
        name: true,
        description: true,
        location: true,
        status: true,
        firstOpenedAt: true,
        isPublished: true,
        changeApprovalDays: true,
        bankAccountPrefix: true,
        bankAccountNumber: true,
        bankCode: true,
        paymentReminderDays: true,
        ...PRESENTATION_SELECT,
        terms: {
          orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            label: true,
            startDate: true,
            endDate: true,
            priceMinor: true,
            roomAvailabilities: {
              select: { isAvailable: true, baseBeds: true, extraBeds: true },
            },
            _count: { select: { programmeItems: true } },
          },
        },
      },
    });
    if (!event) return null;
    return new EventDetailModel(
      event.id,
      event.name,
      event.description,
      event.location,
      event.status,
      event.firstOpenedAt !== null,
      event.terms.map(
        (term) =>
          new EventTermModel(
            term.id,
            term.label,
            fromDate(term.startDate),
            fromDate(term.endDate),
            term.priceMinor,
            capacityFromBeds(term.roomAvailabilities),
            term._count.programmeItems,
          ),
      ),
      toPaymentSettings(event),
      event.publicId,
      event.isPublished,
      event.changeApprovalDays,
      event.conditions,
      toContact(event),
      event.photos.map((photo) => photo.id),
    );
  }

  /** A photo of the caller's event; null otherwise. */
  async findPhoto(
    scope: EventScope,
    photoId: string,
  ): Promise<StoredPhoto | null> {
    const photo = await this.prisma.eventPhoto.findFirst({
      where: {
        id: photoId,
        event: {
          id: scope.eventId,
          organizationId: scope.organizationId,
          organization: { ownerId: scope.ownerId },
        },
      },
      select: { data: true, contentType: true },
    });
    return photo && { body: photo.data, contentType: photo.contentType };
  }

  /**
   * A new event is a draft. The organization is locked, so the Free count,
   * the event and its usage row are one step (ADR-0016). The same key again
   * returns the event it created, without counting it twice.
   */
  async create(
    organizationId: string,
    ownerId: string,
    input: EventInput,
    creationKey: string,
  ): Promise<CreateOutcome> {
    const organization = await this.prisma.organization.findFirst({
      where: { id: organizationId, ownerId },
      select: { id: true },
    });
    if (!organization) return { kind: 'not_found' };
    const replay = async (
      db: Prisma.TransactionClient,
    ): Promise<CreateOutcome | null> => {
      const saved = await db.event.findUnique({
        where: { creationKey },
        select: { id: true, organizationId: true },
      });
      if (!saved) return null;
      return saved.organizationId === organizationId
        ? { kind: 'created', eventId: saved.id }
        : { kind: 'key_reused' };
    };
    try {
      return await this.createCounted(
        organizationId,
        input,
        creationKey,
        replay,
      );
    } catch (error) {
      // The same key at once in another organization, which locks another row.
      const isKeyTaken =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002';
      if (!isKeyTaken) throw error;
      const saved = await replay(this.prisma);
      if (!saved) throw error;
      return saved;
    }
  }

  /** One create under the organization's lock (ADR-0016). */
  private createCounted(
    organizationId: string,
    input: EventInput,
    creationKey: string,
    replay: (db: Prisma.TransactionClient) => Promise<CreateOutcome | null>,
  ): Promise<CreateOutcome> {
    return this.prisma.$transaction(async (tx): Promise<CreateOutcome> => {
      const check = await this.freeLimits.beforeEventCreation(
        tx,
        organizationId,
      );
      const saved = await replay(tx);
      if (saved) return saved;
      if (check.refusal) return { kind: 'refused', refusal: check.refusal };
      const event = await tx.event.create({
        data: {
          organizationId,
          publicId: newPublicId(),
          creationKey,
          ...input,
        },
        select: { id: true },
      });
      await check.record(event.id);
      return { kind: 'created', eventId: event.id };
    });
  }

  /** `{ found: false }` when the event is not in the caller's organization. */
  async withLockedEvent<T>(
    scope: EventScope,
    work: (event: LockedEvent) => Promise<T>,
  ): Promise<{ found: true; result: T } | { found: false }> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        { firstOpenedAt: Date | null; status: EventStatus }[]
      >`
        SELECT e."firstOpenedAt", e."status"
        FROM "event" e
        JOIN "organization" o ON o."id" = e."organizationId"
        WHERE e."id" = ${scope.eventId}::uuid
          AND e."organizationId" = ${scope.organizationId}::uuid
          AND o."ownerId" = ${scope.ownerId}
        FOR UPDATE OF e`;
      const row = rows[0];
      if (!row) return { found: false };
      const result = await work(
        new LockedEvent(
          tx,
          scope.eventId,
          row.firstOpenedAt !== null,
          row.status,
        ),
      );
      return { found: true, result };
    });
  }

  /**
   * Only an open event is public. A draft, a closed and a missing event all
   * give null, so the link reveals nothing about which of them it is.
   */
  async findOpenByPublicId(publicId: string): Promise<PublicEventModel | null> {
    const event = await this.prisma.event.findFirst({
      where: { publicId, status: 'open' },
      select: {
        name: true,
        description: true,
        location: true,
        isPublished: true,
        conditions: true,
        terms: PUBLIC_TERM_SELECT,
        questions: questionSelect,
        accommodationRules: { select: { hardAttribute: true } },
      },
    });
    if (!event) return null;
    const form = formOf(
      event.questions,
      event.accommodationRules?.hardAttribute,
    );
    return new PublicEventModel(
      event.name,
      event.description,
      event.location,
      event.terms.map(toPublicTerm),
      event.isPublished,
      event.conditions,
      form.questions,
      form.isGenderRequired,
    );
  }

  /**
   * Only a published event has a catalog detail, whatever its registration
   * status. An unpublished and a missing event both give null (F55).
   */
  async findPublishedByPublicId(
    publicId: string,
  ): Promise<PublicCatalogEventModel | null> {
    const event = await this.prisma.event.findFirst({
      where: { publicId, isPublished: true },
      select: {
        name: true,
        description: true,
        location: true,
        status: true,
        organization: { select: { name: true } },
        ...PRESENTATION_SELECT,
        terms: PUBLIC_TERM_SELECT,
      },
    });
    if (!event) return null;
    return new PublicCatalogEventModel(
      event.name,
      event.organization.name,
      event.description,
      event.location,
      event.conditions,
      toContact(event),
      event.photos.map((photo) => photo.id),
      publicRegistrationStatus(event.status),
      event.terms.map(toPublicTerm),
    );
  }

  /**
   * One page of the published events matching the filters, nearest term first;
   * events without a term last (F54-2a). The database applies the filters, the
   * order and the continuation, then cuts the page, so a request reads at most
   * `limit` events. Selecting and loading the page share one snapshot, so an
   * event unpublished meanwhile cannot leave a gap in the page. `next` is the
   * position after the last selected event; null on the last page.
   */
  async findPublished(
    filter: CatalogFilter,
    page: { limit: number; after?: CatalogPosition },
  ): Promise<{
    items: PublicCatalogItemModel[];
    next: CatalogPosition | null;
  }> {
    return this.prisma.$transaction(
      async (tx) => {
        const selected = await tx.$queryRaw<SelectedCatalogRow[]>(
          selectCatalogPage(filter, page),
        );
        const rows = selected.slice(0, page.limit);
        const events = await tx.event.findMany({
          where: { publicId: { in: rows.map((row) => row.publicId) } },
          select: {
            publicId: true,
            photos: {
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
              select: { id: true },
              take: 1,
            },
            terms: PUBLIC_TERM_SELECT,
          },
        });
        const byId = new Map(events.map((event) => [event.publicId, event]));
        const items = rows.flatMap((row) => {
          const event = byId.get(row.publicId);
          return event
            ? [
                new PublicCatalogItemModel(
                  row.publicId,
                  row.name,
                  row.organizationName,
                  row.location,
                  event.photos[0]?.id ?? null,
                  publicRegistrationStatus(row.status),
                  event.terms.map(toPublicTerm),
                ),
              ]
            : [];
        });
        const last = rows[rows.length - 1];
        return {
          items,
          next:
            selected.length > page.limit && last
              ? { start: last.start, name: last.name, publicId: last.publicId }
              : null,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /** A photo of a published event; null otherwise. */
  async findPublishedPhoto(
    publicId: string,
    photoId: string,
  ): Promise<StoredPhoto | null> {
    const photo = await this.prisma.eventPhoto.findFirst({
      where: { id: photoId, event: { publicId, isPublished: true } },
      select: { data: true, contentType: true },
    });
    return photo && { body: photo.data, contentType: photo.contentType };
  }
}
