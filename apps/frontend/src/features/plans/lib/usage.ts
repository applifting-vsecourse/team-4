// Czech takes "ze" before a number read with a leading s, t, č or dv sound
// (ze tří, ze čtyř, ze sedmi, ze dvou, ze třiceti) and "z" otherwise (z 25).
const ZE_SINGLE = new Set(["2", "3", "4", "7"])
const ZE_LEADING = new Set(["3", "4", "7"])

/** "1 ze 3", "24 z 25": how much of a Free limit is used. */
export function ofLimit(used: number, limit: number): string {
  const digits = String(limit)
  const isZe = digits.length === 1 ? ZE_SINGLE.has(digits) : ZE_LEADING.has(digits[0] ?? "")
  return `${used} ${isZe ? "ze" : "z"} ${limit}`
}

/** The share of the limit used, for a progress bar; never past full. */
export const usedShare = (used: number, limit: number) =>
  limit > 0 ? Math.min(100, (used / limit) * 100) : 100
