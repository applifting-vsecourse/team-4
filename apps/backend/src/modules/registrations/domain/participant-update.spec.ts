import { changedValues } from '@/modules/registrations/domain/participant-update';
import { ChangeSummary } from '@/modules/registrations/domain/registration-change';
import { NO_NEEDS } from '@/modules/registrations/domain/registration-needs';

const money = (dueMinor: number): ChangeSummary['original'] => ({
  dueMinor,
  paidMinor: 0,
  balanceMinor: dueMinor,
});

const SUMMARY: ChangeSummary = {
  values: [
    { field: 'phone', original: '+420604123456', proposed: '+420731987654' },
  ],
  answers: [
    {
      questionId: 'q1',
      question: 'Velikost trička',
      original: null,
      proposed: { optionId: 'o1', label: 'M' },
    },
  ],
  needs: null,
  terms: [
    {
      termId: 't1',
      label: 'Léto 1',
      startDate: '2027-07-05',
      endDate: '2027-07-11',
      priceMinor: 240_000,
      original: 'confirmed',
      proposed: 'cancelled',
    },
    {
      termId: 't2',
      label: 'Léto 2',
      startDate: '2027-07-12',
      endDate: '2027-07-18',
      priceMinor: 250_000,
      original: null,
      proposed: 'pending',
    },
    {
      termId: 't3',
      label: 'Léto 3',
      startDate: '2027-07-19',
      endDate: '2027-07-25',
      priceMinor: 250_000,
      original: 'waitlisted',
      proposed: 'waitlisted',
    },
  ],
  original: money(240_000),
  proposed: money(0),
};

describe('changedValues', () => {
  it('lists the values and the answers to the event’s questions', () => {
    expect(changedValues(SUMMARY)).toEqual([
      {
        label: 'Telefon',
        original: '+420604123456',
        proposed: '+420731987654',
      },
      { label: 'Velikost trička', original: 'Neuvedeno', proposed: 'M' },
    ]);
  });

  it('adds the changed terms and the amount due for the organizer’s change (F10-1)', () => {
    expect(changedValues(SUMMARY, { withTerms: true }).slice(2)).toEqual([
      {
        label: 'Termín Léto 1 (5. 7. – 11. 7. 2027)',
        original: 'Potvrzeno',
        proposed: 'Odhlášeno',
      },
      {
        label: 'Termín Léto 2 (12. 7. – 18. 7. 2027)',
        original: 'Nepřihlášeno',
        proposed: 'Čeká na rozhodnutí organizátora',
      },
      {
        label: 'Celkem k úhradě',
        original: '2 400 Kč',
        proposed: '0 Kč',
      },
    ]);
  });

  describe('health (F10-1)', () => {
    const needs = (original: string, proposed: string) =>
      changedValues({
        values: [],
        needs: {
          original: { ...NO_NEEDS, health: original },
          proposed: { ...NO_NEEDS, health: proposed },
        },
      });

    it('says that a given note was updated, never what it says', () => {
      const rows = needs('Astma', 'Astma, alergie na pyl');
      expect(rows).toEqual([
        {
          label: 'Zdravotní omezení',
          original: 'Uvedeno (text je jen v aplikaci)',
          proposed:
            'Zdravotní údaje byly aktualizovány (text je jen v aplikaci)',
        },
      ]);
      expect(JSON.stringify(rows)).not.toMatch(/Astma|pyl/);
    });

    it('reports a note added or removed', () => {
      expect(needs('', 'Astma')[0]).toMatchObject({
        original: 'Neuvedeno',
        proposed: 'Uvedeno (text je jen v aplikaci)',
      });
      expect(needs('Astma', '')[0]).toMatchObject({
        original: 'Uvedeno (text je jen v aplikaci)',
        proposed: 'Neuvedeno',
      });
    });

    it('leaves out a note that stays the same', () => {
      expect(needs('Astma', 'Astma')).toEqual([]);
    });
  });
});
