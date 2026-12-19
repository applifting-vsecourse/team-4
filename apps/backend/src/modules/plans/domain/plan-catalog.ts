import { SubscriptionPlan } from '@/generated/prisma/client';

/** What Free allows; enforcement belongs to the features that create events and confirm participants. */
export const FREE_LIMITS = {
  /** Created over the organization's whole life; deleting one does not give it back. */
  events: 3,
  /** Distinct people with a confirmed term in one event. */
  confirmedParticipantsPerEvent: 25,
} as const;

export type FreeLimits = typeof FREE_LIMITS;

/** Final prices in haléře, paid in advance; a subscription covers every event of the organization. */
export const SUBSCRIPTION_PRICES_MINOR: Readonly<
  Record<SubscriptionPlan, number>
> = {
  monthly: 39_900,
  yearly: 159_900,
};

/** Both plans unlock the same features. Manual room management stays Free. */
export const PREMIUM_FEATURES = [
  'room_proposals',
  'transport_lists',
  'meal_reports',
  'economics',
] as const;

export type PremiumFeature = (typeof PREMIUM_FEATURES)[number];
