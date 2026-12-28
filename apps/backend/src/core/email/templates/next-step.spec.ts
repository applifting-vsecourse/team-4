import { paymentOverview } from '@/modules/registrations/domain/payment-overview';
import { nextStep } from './next-step';

const step = (
  statuses: string[],
  dueMinor: number,
  paidMinor: number,
): ReturnType<typeof nextStep> => {
  const terms = statuses.map((status) => ({ status }));
  return nextStep(
    paymentOverview({
      terms,
      selectedPriceMinor: 300_000,
      dueMinor,
      paidMinor,
    }),
    terms,
  );
};

describe('nextStep', () => {
  it('asks for the remaining amount of confirmed terms', () => {
    expect(step(['confirmed'], 300_000, 100_000)).toEqual({
      kind: 'pay',
      remainingMinor: 200_000,
      text: 'Zaplaťte prosím zbývajících 2\u00a0000\u00a0Kč.',
    });
  });

  it('asks a waiting participant to wait, without payment', () => {
    const result = step(['pending'], 0, 0);
    expect(result.kind).toBe('none');
    expect(result.text).toContain('Zatím nic neplaťte.');
    expect(result.text).not.toContain('přeplat');
  });

  it('names an overpayment of a waiting participant, still without payment', () => {
    const result = step(['pending'], 0, 200_000);
    expect(result.kind).toBe('none');
    expect(result.text).toBe(
      'Zatím nic neplaťte. O čekajících termínech rozhodne organizátor; platit budete jen za potvrzené termíny. O naložení s přeplatkem 2\u00a0000\u00a0Kč se domluvte s organizátorem.',
    );
  });

  it('names an overpayment of a waitlisted participant', () => {
    const result = step(['waitlisted'], 0, 50_000);
    expect(result.kind).toBe('none');
    expect(result.text).toContain('Pokud se uvolní místo');
    expect(result.text).toContain('přeplatkem 500\u00a0Kč');
  });

  it('asks for nothing once everything is paid, free or cancelled', () => {
    expect(step(['confirmed'], 300_000, 300_000).text).toBe(
      'Nemusíte nic dělat. Vše je uhrazeno.',
    );
    expect(step(['confirmed'], 0, 0).text).toBe(
      'Nemusíte nic dělat. Potvrzená účast je zdarma.',
    );
    expect(step([], 0, 0).text).toBe('Účast je zrušená. Nemusíte nic dělat.');
  });
});
