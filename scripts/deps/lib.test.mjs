import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { families } from './families.mjs';
import { checkFamilies, parseLockfile } from './lib.mjs';

const lockfile = (storybook) => `lockfileVersion: '9.0'

importers:

  apps/frontend:
    devDependencies:
      '@storybook/addon-a11y':
        specifier: ${storybook.addon}
        version: ${storybook.addon}(storybook@${storybook.core}(react@19.3.1))
      '@storybook/react-vite':
        specifier: ${storybook.addon}
        version: ${storybook.addon}(storybook@${storybook.core}(react@19.3.1))
      storybook:
        specifier: ${storybook.core}
        version: ${storybook.core}(react@19.3.1)

packages:

  storybook@9.0.0:
    resolution: {}
`;

const check = (storybook) =>
  checkFamilies(
    families.filter((f) => f.name === 'storybook'),
    parseLockfile(lockfile(storybook)),
  );

test('Storybook 10 core with v11 addons is rejected (#518)', () => {
  const problems = check({ core: '10.4.1', addon: '11.0.4' });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /storybook: same-version violated/);
  assert.match(problems[0], /storybook@10\.4\.1/);
  assert.match(problems[0], /@storybook\/addon-a11y@11\.0\.4/);
});

test('Storybook with every package on one version passes', () => {
  assert.deepEqual(check({ core: '11.0.4', addon: '11.0.4' }), []);
});

test('the lockfile parser keeps resolved versions without peer suffixes', () => {
  const deps = parseLockfile(lockfile({ core: '11.0.4', addon: '11.0.4' }));
  assert.deepEqual(deps[2], {
    importer: 'apps/frontend',
    name: 'storybook',
    version: '11.0.4',
  });
  assert.equal(deps.length, 3);
});

test('same-minor and same-major differ in what they tolerate', () => {
  const dep = (name, version) => ({ importer: 'x', name, version });
  const family = (rule) => ({
    name: 'f',
    members: [{ rule, packages: ['a', 'b'] }],
  });
  const deps = [dep('a', '12.6.3'), dep('b', '12.1.3')];
  assert.deepEqual(checkFamilies([family('same-major')], deps), []);
  assert.equal(checkFamilies([family('same-minor')], deps).length, 1);
  assert.equal(checkFamilies([family('same-version')], deps).length, 1);
});

test('every family still finds at least two packages in the real lockfile', () => {
  const deps = parseLockfile(
    readFileSync(new URL('../../pnpm-lock.yaml', import.meta.url), 'utf8'),
  );
  for (const { name, members } of families) {
    for (const { packages } of members) {
      const names = new Set(
        deps
          .filter((d) =>
            packages.some((p) =>
              p.endsWith('/*')
                ? d.name.startsWith(p.slice(0, -1))
                : d.name === p,
            ),
          )
          .map((d) => d.name),
      );
      assert.ok(names.size >= 2, `${name}: ${packages} matched ${[...names]}`);
    }
  }
});

test('the real workspace is aligned', () => {
  const deps = parseLockfile(
    readFileSync(new URL('../../pnpm-lock.yaml', import.meta.url), 'utf8'),
  );
  assert.deepEqual(checkFamilies(families, deps), []);
});

test('a family that matches nothing is a problem, not a pass', () => {
  const family = {
    name: 'f',
    members: [{ rule: 'same-version', packages: ['a', 'b'] }],
  };
  assert.equal(checkFamilies([family], []).length, 1);
});

test('React type packages must match the runtime major', () => {
  const react = families.filter((f) => f.name === 'react');
  const dep = (name, version) => ({ importer: 'x', name, version });
  const runtime = [dep('react', '19.3.1'), dep('react-dom', '19.3.1')];
  assert.deepEqual(
    checkFamilies(react, [
      ...runtime,
      dep('@types/react', '19.3.3'),
      dep('@types/react-dom', '19.3.0'),
    ]),
    [],
  );
  const problems = checkFamilies(react, [
    ...runtime,
    dep('@types/react', '20.0.1'),
    dep('@types/react-dom', '20.0.0'),
  ]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /same-major violated/);
});
