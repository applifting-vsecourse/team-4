import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { families, familyGroupName } from './families.mjs';

const read = (path) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

// The groups block of .github/dependabot.yml:
// { name: { patterns, excludePatterns, hasUpdateTypes } }.
function dependabotGroups() {
  const groups = {};
  let current;
  let inGroups = false;
  let excluding;
  for (const line of read('.github/dependabot.yml').split('\n')) {
    if (/^ {4}groups:/.test(line)) inGroups = true;
    else if (inGroups && /^ {0,4}\S/.test(line)) inGroups = false;
    let m;
    if (inGroups && (m = line.match(/^ {6}([\w-]+):$/))) {
      current = groups[m[1]] = {
        patterns: [],
        excludePatterns: [],
        hasUpdateTypes: false,
        order: Object.keys(groups).length,
      };
    } else if (
      inGroups &&
      current &&
      (m = line.match(/^ {8}patterns: \[(.*)\]$/))
    ) {
      current.patterns = m[1]
        .split(',')
        .map((p) => p.trim().replace(/^'|'$/g, ''));
    } else if (inGroups && current && /^ {8}update-types:/.test(line)) {
      current.hasUpdateTypes = true;
    } else if (inGroups && current && /^ {8}exclude-patterns:/.test(line)) {
      excluding = current;
    } else if (inGroups && excluding && (m = line.match(/^ {10}- '(.*)'$/))) {
      excluding.excludePatterns.push(m[1]);
    } else if (inGroups && /^ {8}\S/.test(line)) {
      excluding = undefined;
    }
  }
  return groups;
}

test('every family has a Dependabot group with its patterns and every update type', () => {
  const groups = dependabotGroups();
  for (const family of families) {
    const group = groups[familyGroupName(family)];
    assert.ok(
      group,
      `${family.name}: no group ${familyGroupName(family)} in dependabot.yml`,
    );
    const expected = [
      ...new Set(family.members.flatMap((m) => m.packages)),
    ].sort();
    assert.deepEqual([...group.patterns].sort(), expected, family.name);
    assert.equal(
      group.hasUpdateTypes,
      false,
      `${family.name}: a group must not filter update types`,
    );
  }
});

test('family groups come before the catch-all group', () => {
  const groups = dependabotGroups();
  const last = Math.max(
    ...families.map((f) => groups[familyGroupName(f)].order),
  );
  assert.ok(groups['minor-and-patch'].order > last);
});

// Dependabot hands a dependency to the most specific matching group and ranks
// a group with update-types above a patterns-only one, so without this
// exclusion the catch-all takes every wildcard family member on a minor or
// patch and splits the family across PRs.
test('the catch-all group excludes every family pattern', () => {
  const expected = [
    ...new Set(families.flatMap((f) => f.members.flatMap((m) => m.packages))),
  ].sort();
  assert.deepEqual(
    [...dependabotGroups()['minor-and-patch'].excludePatterns].sort(),
    expected,
  );
});

// The workflow without its comment lines, so a command only mentioned in a
// comment is not taken for a step.
const withoutComments = (yaml) =>
  yaml
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n');

test('every family check is a command CI runs', () => {
  const ci = withoutComments(read('.github/workflows/ci.yml'));
  for (const family of families) {
    assert.ok(family.checks.length > 0, `${family.name}: no check`);
    for (const command of family.checks) {
      assert.ok(
        ci.includes(command),
        `${family.name}: CI never runs "${command}"`,
      );
    }
  }
});

test('CI runs the alignment check', () => {
  assert.ok(
    withoutComments(read('.github/workflows/ci.yml')).includes(
      'run: pnpm deps:check',
    ),
  );
});

test('every family is documented', () => {
  const docs = read('docs/dependency-families.md');
  for (const family of families) {
    assert.ok(
      new RegExp(`\\|\\s*${family.name}\\s*\\|`).test(docs),
      `${family.name}: missing from docs/dependency-families.md`,
    );
  }
});
