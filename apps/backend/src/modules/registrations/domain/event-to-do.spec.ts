import {
  eventToDo,
  ToDoTermInput,
} from '@/modules/registrations/domain/event-to-do';

const term = (overrides: Partial<ToDoTermInput> = {}): ToDoTermInput => ({
  id: 't1',
  label: 'Turnus 1',
  participations: [],
  placedRegistrationIds: [],
  ...overrides,
});

const noFailures = { registrations: [], total: 0 };

describe('eventToDo (F36)', () => {
  it('has nothing to handle for an event without registrations', () => {
    expect(
      eventToDo({
        terms: [term()],
        pendingRequestCount: 0,
        failedEmails: noFailures,
      }),
    ).toEqual({
      pendingRequestCount: 0,
      failedEmails: noFailures,
      terms: [{ termId: 't1', label: 'Turnus 1', pending: 0, unplaced: 0 }],
    });
  });

  it('counts the participations waiting for the evaluation per term', () => {
    const [result] = eventToDo({
      terms: [
        term({
          participations: [
            { registrationId: 'a', status: 'pending' },
            { registrationId: 'b', status: 'pending' },
            { registrationId: 'c', status: 'waitlisted' },
            { registrationId: 'd', status: 'cancelled' },
          ],
        }),
      ],
      pendingRequestCount: 2,
      failedEmails: noFailures,
    }).terms;
    expect(result.pending).toBe(2);
  });

  it('counts confirmed participations without a saved room', () => {
    const [result] = eventToDo({
      terms: [
        term({
          participations: [
            { registrationId: 'anna', status: 'confirmed' },
            { registrationId: 'petr', status: 'confirmed' },
          ],
          placedRegistrationIds: ['anna'],
        }),
      ],
      pendingRequestCount: 0,
      failedEmails: noFailures,
    }).terms;
    expect(result.unplaced).toBe(1);
  });

  it('ignores a room kept by a participation that is no longer confirmed', () => {
    const [result] = eventToDo({
      terms: [
        term({
          participations: [{ registrationId: 'a', status: 'waitlisted' }],
          placedRegistrationIds: ['a'],
        }),
      ],
      pendingRequestCount: 0,
      failedEmails: noFailures,
    }).terms;
    expect(result.unplaced).toBe(0);
  });
});
