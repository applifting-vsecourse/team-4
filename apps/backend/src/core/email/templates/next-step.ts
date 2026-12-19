import { PaymentOverview } from '@/modules/registrations/domain/payment-overview';
import { formatMoney } from './format';

/**
 * What a participant message asks for, from the same payment overview as
 * its amounts: only a remaining amount of confirmed terms asks for payment;
 * waiting, waitlisted, free, paid and overpaid participation never does.
 */
export type NextStep =
  | { kind: 'pay'; remainingMinor: number; text: string }
  | { kind: 'none'; text: string };

export const nextStep = (
  overview: PaymentOverview,
  terms: readonly { status: string }[],
): NextStep => {
  const settle = (minor: number): string =>
    `O naložení s přeplatkem ${formatMoney(minor)} se domluvte s organizátorem.`;
  const overpaid = (minor: number): NextStep => ({
    kind: 'none',
    text: `Další platba není potřeba. ${settle(minor)}`,
  });
  // A cancelled participation has no amounts below, so the step names it.
  if (overview.kind === 'cancelled') {
    return {
      kind: 'none',
      text:
        overview.overpaidMinor > 0
          ? `Účast je zrušená. ${settle(overview.overpaidMinor)}`
          : 'Účast je zrušená. Nemusíte nic dělat.',
    };
  }
  if (overview.kind === 'preliminary') {
    const wait = terms.some((term) => term.status === 'pending')
      ? 'Zatím nic neplaťte. O čekajících termínech rozhodne organizátor; platit budete jen za potvrzené termíny.'
      : 'Zatím nic neplaťte. Pokud se uvolní místo a organizátor vás potvrdí, pošleme vám e-mail.';
    return {
      kind: 'none',
      text:
        overview.overpaidMinor > 0
          ? `${wait} ${settle(overview.overpaidMinor)}`
          : wait,
    };
  }
  if (overview.remainingMinor > 0) {
    return {
      kind: 'pay',
      remainingMinor: overview.remainingMinor,
      text:
        overview.paidMinor > 0
          ? `Zaplaťte prosím zbývajících ${formatMoney(overview.remainingMinor)}.`
          : `Zaplaťte prosím ${formatMoney(overview.remainingMinor)} za potvrzené termíny.`,
    };
  }
  if (overview.overpaidMinor > 0) return overpaid(overview.overpaidMinor);
  return overview.paidMinor === 0
    ? { kind: 'none', text: 'Nemusíte nic dělat. Potvrzená účast je zdarma.' }
    : { kind: 'none', text: 'Nemusíte nic dělat. Vše je uhrazeno.' };
};
