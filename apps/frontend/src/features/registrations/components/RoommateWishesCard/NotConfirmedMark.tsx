// The candidates are the other confirmed participants: anyone chosen who isn't
// one of them is no longer confirmed. A stored wish stays until it is removed.
export function NotConfirmedMark() {
  return <span className="text-muted-foreground"> · už není potvrzený účastník</span>
}
