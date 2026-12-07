import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test, after } from 'node:test';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const frontendRoot = path.join(root, 'apps/frontend');
const requireFrontend = createRequire(path.join(frontendRoot, 'package.json'));
const { Linter } = requireFrontend('eslint');
const shadcn = (
  await import(pathToFileURL(requireFrontend.resolve('@shadcn/lint')))
).default;
const linter = new Linter({ configType: 'flat' });
const config = [
  {
    files: ['**/*.tsx'],
    languageOptions: {
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: { shadcn },
    rules: { 'shadcn/no-unknown-classes': 'error' },
  },
];
const fixtureDir = mkdtempSync(
  path.join(frontendRoot, 'src/features/meals/components/lint-rule-'),
);
const cssPath = path.join(fixtureDir, 'declared.css');
const unusedCssPath = path.join(fixtureDir, 'unused.css');
const sourcePath = path.join(fixtureDir, 'fixture.tsx');
writeFileSync(
  cssPath,
  '.fixture-card, /* .comment-only */ .fixture-label { color: red; }\n',
);
writeFileSync(unusedCssPath, '.fixture-orphan { color: blue; }\n');

after(() => rmSync(fixtureDir, { recursive: true, force: true }));

function unknownClassMessages(source, filename = sourcePath) {
  return linter
    .verify(source, config, { filename })
    .filter((message) => message.ruleId === 'shadcn/no-unknown-classes');
}

const component = (className) =>
  `export const Fixture = () => <div className="${className}" />;`;

test('accepts selectors from a directly imported relative stylesheet', () => {
  const messages = unknownClassMessages(
    `import './declared.css';\n${component('fixture-card fixture-label flex')}`,
  );
  assert.deepEqual(messages, []);
});

test('keeps Tailwind recognition and rejection behavior intact', () => {
  const known = unknownClassMessages(component('flex'));
  assert.deepEqual(known, []);

  const unknown = unknownClassMessages(component('totally-not-tailwind'));
  assert.ok(
    unknown.some((message) => message.message.includes('totally-not-tailwind')),
  );
});

test('rejects misspellings and selectors that only exist in an unimported stylesheet', () => {
  const misspelled = unknownClassMessages(
    `import './declared.css';\n${component('fixture-caard')}`,
  );
  assert.ok(
    misspelled.some((message) => message.message.includes('fixture-caard')),
  );

  const unimported = unknownClassMessages(
    `import './declared.css';\n${component('fixture-orphan')}`,
  );
  assert.ok(
    unimported.some((message) => message.message.includes('fixture-orphan')),
  );
});

test('does not treat selector-like text inside CSS comments as declared classes', () => {
  const messages = unknownClassMessages(
    `import './declared.css';\n${component('comment-only')}`,
  );
  assert.ok(
    messages.some((message) => message.message.includes('comment-only')),
  );
});

test('resolves directly imported @/ stylesheet paths in MealCountsTable', () => {
  const mealCountsTable = path.join(
    frontendRoot,
    'src/features/meals/components/MealCountsTable.tsx',
  );
  const source = readFileSync(mealCountsTable, 'utf8');
  const messages = unknownClassMessages(source, mealCountsTable);
  assert.ok(
    !messages.some((message) =>
      message.message.includes('meal-counts-sticky-header'),
    ),
  );
});
