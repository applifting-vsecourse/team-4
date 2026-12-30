import { Entitlement } from '@/modules/plans/domain/entitlement';

/** Why Free refuses a step; Premium has no such limits (ADR-0016). */
export type FreeLimitRefusal =
  | { limit: 'events'; used: number; allowed: number }
  | {
      limit: 'confirmed_participants';
      used: number;
      adding: number;
      allowed: number;
    };

/** Whether creating one more event would exceed Free; null when it may. */
export function eventLimitRefusal(
  entitlement: Entitlement,
  used: number,
): FreeLimitRefusal | null {
  if (!entitlement.limits) return null;
  const allowed = entitlement.limits.events;
  return used < allowed ? null : { limit: 'events', used, allowed };
}

/**
 * Whether confirming `adding` people not yet confirmed in any term of the
 * event would exceed Free; null when it may. A person already confirmed in
 * another term is not counted again, and nothing is refused when no new
 * person is added.
 */
export function participantLimitRefusal(
  entitlement: Entitlement,
  used: number,
  adding: number,
): FreeLimitRefusal | null {
  if (!entitlement.limits || adding === 0) return null;
  const allowed = entitlement.limits.confirmedParticipantsPerEvent;
  return used + adding <= allowed
    ? null
    : { limit: 'confirmed_participants', used, adding, allowed };
}
