import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { termInputsChanged } from '@/modules/accommodation/repositories/term-inputs';
import { fromDate } from '@/modules/events/domain/calendar-date';
import {
  AnswerError,
  invalidAnswers,
} from '@/modules/registrations/domain/questions';
import {
  normalizeEmail,
  RegistrationInput,
  RegistrationResultModel,
} from '@/modules/registrations/domain/registration';
import { normalizeNeeds } from '@/modules/registrations/domain/registration-needs';
import { registrationFormOf } from '@/modules/registrations/repositories/registration-questions.repository';
import { Injectable } from '@nestjs/common';

const resultSelect = {
  id: true,
  receivedAt: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  variableSymbol: true,
  bankAccountPrefix: true,
  bankAccountNumber: true,
  bankCode: true,
  paymentReminderAt: true,
  paymentToken: true,
  event: { select: { name: true, location: true } },
  terms: {
    orderBy: [{ term: { startDate: 'asc' } }, { termId: 'asc' }],
    select: {
      termId: true,
      status: true,
      priceMinor: true,
      term: { select: { label: true, startDate: true, endDate: true } },
    },
  },
} satisfies Prisma.RegistrationSelect;

const toResult = (
  row: Prisma.RegistrationGetPayload<{ select: typeof resultSelect }>,
): RegistrationResultModel =>
  new RegistrationResultModel(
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
    row.bankAccountNumber !== null && row.bankCode !== null
      ? {
          prefix: row.bankAccountPrefix,
          number: row.bankAccountNumber,
          bankCode: row.bankCode,
        }
      : null,
    row.paymentReminderAt,
    { name: row.event.name, location: row.event.location },
    row.paymentToken,
  );

export type StoredSubmission = {
  /** Public link of the event the key was used for. */
  publicId: string;
  payloadHash: string;
  result: RegistrationResultModel;
};

export type SubmitOutcome =
  | { kind: 'created'; result: RegistrationResultModel }
  /** Unknown link, or an event that is not open: the same to the visitor. */
  | { kind: 'event_unavailable' }
  | { kind: 'term_unknown' }
  /** The event has participation terms and the submit did not confirm them. */
  | { kind: 'conditions_unconfirmed' }
  /** The answers do not fit the event's questions now (#485). */
  | { kind: 'answers_invalid'; error: AnswerError };

type OpenEventRow = {
  id: string;
  organizationId: string;
  bankAccountPrefix: string | null;
  bankAccountNumber: string | null;
  bankCode: string | null;
  paymentReminderDays: number | null;
  conditions: string;
};

export type PendingConfirmation = {
  deliveryId: string;
  accountId: string;
  result: RegistrationResultModel;
};

@Injectable()
export class RegistrationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findBySubmissionKey(
    submissionKey: string,
  ): Promise<StoredSubmission | null> {
    const row = await this.prisma.registration.findUnique({
      where: { submissionKey },
      select: {
        ...resultSelect,
        payloadHash: true,
        event: { select: { publicId: true, name: true, location: true } },
      },
    });
    if (!row) return null;
    return {
      publicId: row.event.publicId,
      payloadHash: row.payloadHash,
      result: toResult(row),
    };
  }

  /**
   * Saves the registration, each term waiting for the organizer's decision,
   * and the queued confirmation e-mail in one transaction (data-model.md §3.6,
   * §3.7, S3-01). Capacity does not decide anything here, so a full or
   * bed-less term is saved the same way, and nothing is due yet.
   *
   * The event row is share-locked, so it cannot leave `open` meanwhile; the
   * selected terms are then locked in id order, the serialization point shared
   * with room changes. A second registration of the e-mail, or a concurrent
   * one with the same key, fails on a unique index and rolls back.
   */
  async submit(
    publicId: string,
    input: RegistrationInput,
    payloadHash: string,
  ): Promise<SubmitOutcome> {
    return this.prisma.$transaction(async (tx) => {
      const [event] = await tx.$queryRaw<OpenEventRow[]>`
        SELECT "id", "organizationId", "bankAccountPrefix", "bankAccountNumber",
               "bankCode", "paymentReminderDays", "conditions"
        FROM "event"
        WHERE "publicId" = ${publicId} AND "status" = 'open'
        FOR SHARE`;
      if (!event) return { kind: 'event_unavailable' };
      // Read under the same share lock, so the terms cannot change between
      // the check and the save (F07). A blank text is no terms.
      if (
        event.conditions.trim() !== '' &&
        input.conditionsConfirmed !== true
      ) {
        return { kind: 'conditions_unconfirmed' };
      }
      const hasPaymentSettings =
        event.bankAccountNumber !== null &&
        event.bankCode !== null &&
        event.paymentReminderDays !== null;

      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "event_term"
        WHERE "eventId" = ${event.id}::uuid
          AND "id" = ANY(${input.termIds}::uuid[])
        ORDER BY "id" FOR UPDATE`;
      if (locked.length !== input.termIds.length) {
        return { kind: 'term_unknown' };
      }

      const terms = await tx.eventTerm.findMany({
        where: { eventId: event.id, id: { in: input.termIds } },
        select: { id: true, priceMinor: true },
      });

      // Against the questions as they are now: a form opened before a change
      // is asked again (#485). An option removed meanwhile fails the answer's
      // foreign key, which the service reports the same way.
      const answers = input.answers ?? [];
      const answerError = invalidAnswers(
        await registrationFormOf(tx, event.id),
        answers,
        input.questionsVersion,
        input.gender,
      );
      if (answerError) return { kind: 'answers_invalid', error: answerError };

      // Opening requires settings for any paid term (S2-06, S3-C04) and S2-09
      // keeps them valid; only an all-free event may have none.
      if (!hasPaymentSettings && terms.some((term) => term.priceMinor > 0)) {
        throw new Error(`Open event ${event.id} has no payment settings`);
      }

      // ON CONFLICT DO NOTHING: a concurrent first registration of the same
      // e-mail elsewhere cannot fail this one.
      const email = normalizeEmail(input.email);
      await tx.participantAccount.createMany({
        data: [{ email }],
        skipDuplicates: true,
      });
      const account = await tx.participantAccount.findUniqueOrThrow({
        where: { email },
        select: { id: true },
      });

      const registration = await tx.registration.create({
        data: {
          organizationId: event.organizationId,
          eventId: event.id,
          participantAccountId: account.id,
          submissionKey: input.submissionKey,
          payloadHash,
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email,
          phone: input.phone,
          ...(input.needs ? normalizeNeeds(input.needs) : {}),
          gender: input.gender ?? null,
          genderOther: input.genderOther ?? null,
          // All or none, as the table requires (S3-C04).
          bankAccountPrefix: hasPaymentSettings
            ? event.bankAccountPrefix
            : null,
          bankAccountNumber: hasPaymentSettings
            ? event.bankAccountNumber
            : null,
          bankCode: hasPaymentSettings ? event.bankCode : null,
          paymentReminderDays: hasPaymentSettings
            ? event.paymentReminderDays
            : null,
        },
        select: { id: true, receivedAt: true },
      });

      const decidedAt = new Date();
      await tx.registrationTerm.createMany({
        data: terms.map((term) => ({
          registrationId: registration.id,
          termId: term.id,
          eventId: event.id,
          status: 'pending' as const,
          priceMinor: term.priceMinor,
          decidedAt,
          // The submitted terms wait from the receipt of the registration (F10-1).
          queuedAt: registration.receivedAt,
        })),
      });
      if (answers.length > 0)
        await tx.registrationAnswer.createMany({
          data: answers.map((answer) => ({
            registrationId: registration.id,
            eventId: event.id,
            questionId: answer.questionId,
            optionId: answer.optionId,
          })),
        });
      await termInputsChanged(tx, event.id, input.termIds);

      await tx.emailDelivery.create({
        data: {
          type: 'registration_confirmation',
          recipientEmail: input.email,
          registrationId: registration.id,
          participantAccountId: account.id,
        },
      });

      const saved = await tx.registration.findUniqueOrThrow({
        where: { id: registration.id },
        select: resultSelect,
      });
      return { kind: 'created', result: toResult(saved) };
    });
  }

  /**
   * The saved registration and its queued confirmation, or `null` when the
   * e-mail was already handed over, failed, or never queued.
   */
  async findPendingConfirmation(
    registrationId: string,
  ): Promise<PendingConfirmation | null> {
    const delivery = await this.prisma.emailDelivery.findFirst({
      where: {
        registrationId,
        type: 'registration_confirmation',
        status: 'pending',
      },
      select: {
        id: true,
        registration: {
          select: { ...resultSelect, participantAccountId: true },
        },
      },
    });
    if (!delivery?.registration) return null;
    return {
      deliveryId: delivery.id,
      accountId: delivery.registration.participantAccountId,
      result: toResult(delivery.registration),
    };
  }

  async markConfirmation(
    deliveryId: string,
    outcome:
      | { status: 'accepted'; providerMessageId: string | null }
      | { status: 'failed'; error: string },
  ): Promise<void> {
    await this.prisma.emailDelivery.update({
      where: { id: deliveryId },
      data:
        outcome.status === 'accepted'
          ? {
              status: 'accepted',
              providerMessageId: outcome.providerMessageId,
            }
          : { status: 'failed', errorMessage: outcome.error },
    });
  }
}
