import * as React from 'react';
import { Section, Text } from 'react-email';
import { UpdateTerm } from '@/modules/registrations/domain/participant-update';
import { EmailRule } from './email-layout';
import { EmailSectionTitle } from './email-section-title';
import { formatDateRange } from './format';

type TermStatus = UpdateTerm['status'];
type Term = Pick<UpdateTerm, 'label' | 'startDate' | 'endDate'> & {
  status: TermStatus;
};

export const TERM_STATUS_LABELS: Record<TermStatus, string> = {
  confirmed: 'Potvrzeno',
  waitlisted: 'Náhradník',
  pending: 'Čeká na rozhodnutí organizátora',
  proposed: 'Čeká na schválení',
  cancelled: 'Odhlášeno',
};

const TERM_STATUS_TONES: Record<TermStatus, string> = {
  confirmed: 'text-success',
  waitlisted: 'text-warning',
  pending: 'text-muted-foreground',
  proposed: 'text-muted-foreground',
  cancelled: 'text-muted-foreground',
};

/** Terms with their dates and the participation state of each. */
export const TermList = ({
  title,
  terms,
}: {
  title: string;
  terms: Term[];
}): React.JSX.Element | null =>
  terms.length === 0 ? null : (
    <>
      <EmailSectionTitle>{title}</EmailSectionTitle>
      {terms.map((term, index) => (
        <Section
          key={index}
          className="border-solid border-0 border-t border-border py-2"
        >
          <table
            width="100%"
            role="presentation"
            cellPadding={0}
            cellSpacing={0}
          >
            <tbody>
              <tr>
                <td className="align-top">
                  <Text className="m-0 text-sm font-semibold text-foreground">
                    {term.label}
                  </Text>
                  <Text className="m-0 text-sm text-muted-foreground">
                    {formatDateRange(term.startDate, term.endDate)}
                  </Text>
                </td>
                <td className="align-top text-right">
                  <Text
                    className={`m-0 text-xs font-semibold ${TERM_STATUS_TONES[term.status]}`}
                  >
                    {TERM_STATUS_LABELS[term.status]}
                  </Text>
                </td>
              </tr>
            </tbody>
          </table>
        </Section>
      ))}
      <EmailRule className="my-0" />
    </>
  );

const OUTCOME_ORDER: TermStatus[] = ['confirmed', 'waitlisted', 'pending'];

/**
 * The state of each term in one line per state, for the opening of a
 * message: "Potvrzeno: 1. turnus, 3. turnus".
 */
export const TermOutcome = ({
  terms,
}: {
  terms: Term[];
}): React.JSX.Element => (
  <>
    {OUTCOME_ORDER.map((status) => {
      const labels = terms
        .filter((term) => term.status === status)
        .map((term) => term.label);
      return labels.length === 0 ? null : (
        <Text key={status} className="text-base text-foreground leading-6 m-0">
          <strong>{`${TERM_STATUS_LABELS[status]}:`}</strong>
          {` ${labels.join(', ')}`}
        </Text>
      );
    })}
  </>
);
