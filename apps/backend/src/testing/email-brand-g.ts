// What every participant e-mail of brand G renders (S5-T03-2): the sand page,
// the light card, the green pill button and the DM Sans stack, with none of the
// Tailwind default palette the templates used before.

/** `#faf4eb` as react-email may print it: hex or `rgb(250,244,235)`. */
const color = (hex: string): RegExp => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return new RegExp(`(${hex}|rgb\\(${r},\\s?${g},\\s?${b}\\))`, 'i');
};

const style = (html: string, pattern: RegExp): boolean =>
  (html.match(/style="[^"]*"/g) ?? []).some((value) => pattern.test(value));

/** Tailwind defaults the old templates used: gray-50/100/900, lime-300, yellow-400, blue-600, white. */
const OLD_PALETTE = [
  'rgb(249,250,251)',
  'rgb(243,244,246)',
  'rgb(17,24,39)',
  'rgb(190,242,100)',
  'rgb(250,204,21)',
  'rgb(37,99,235)',
  'rgb(255,255,255)',
];

export const expectBrandG = (html: string): void => {
  const background = color('#faf4eb');
  const card = color('#fffdf9');
  const primary = color('#185b37');
  const primaryForeground = color('#fbf9f0');

  expect(style(html, new RegExp(`background-color:${background.source}`))).toBe(
    true,
  );
  expect(style(html, new RegExp(`background-color:${card.source}`))).toBe(true);
  expect(html).toMatch(/font-family:(&quot;|")DM Sans/);

  const button = (html.match(/<a[^>]+style="[^"]*"[^>]*>/g) ?? []).find((tag) =>
    new RegExp(`background-color:${primary.source}`).test(tag),
  );
  expect(button).toBeDefined();
  expect(button).toMatch(new RegExp(`color:${primaryForeground.source}`));
  expect(button).toMatch(/border-radius:9999px/);

  const flat = html.replace(/\s/g, '');
  for (const old of OLD_PALETTE) expect(flat).not.toContain(old);
  // react-email's own grey rule line.
  expect(html).not.toMatch(/#eaeaea/i);
  expect(html).not.toMatch(/oklch\(/);
};
