import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, updateProps } from './fixtures';

/**
 * The organizer released a term. Optional data is missing: no organizer
 * e-mail or phone, no account prefix and no reminder date.
 */
const UpdateOrganizerChange = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'organizerChange',
        terms: [FIRST],
        selectedPriceMinor: 300_000,
        organizer: { name: 'Spolek Lipnice', email: null, phone: null },
        changes: [
          {
            label: 'Termín 2. turnus (11. 7. – 18. 7. 2027)',
            original: 'Náhradník',
            proposed: 'Odhlášeno',
          },
        ],
      },
      {
        bank: {
          prefix: null,
          number: '2301234567',
          bankCode: '2010',
          variableSymbol: '2027014',
          reminderAt: null,
        },
      },
    )}
  />
);

export default UpdateOrganizerChange;
