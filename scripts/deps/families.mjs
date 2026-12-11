// Packages that must move together. The one source for the alignment check
// (check.mjs), the Dependabot groups and the CI commands, which
// families.test.mjs keeps in step. Add a family here, see docs/dependency-families.md.
//
// Rules, compared on the version pnpm-lock.yaml resolves:
//   same-version  identical version (packages released in lockstep)
//   same-minor    same major.minor
//   same-major    same major (independent minor/patch trains)

export const families = [
  {
    name: 'storybook',
    why: 'Core, builder and addons share internal APIs; a mix of v10 and v11 passes the story tests but Storybook does not start.',
    members: [
      { rule: 'same-version', packages: ['storybook', '@storybook/*'] },
    ],
    checks: ['pnpm frontend storybook:smoke', 'pnpm frontend test:stories'],
  },
  {
    name: 'vitest',
    why: 'The runner, browser mode and its provider are released in lockstep and import each other.',
    members: [{ rule: 'same-version', packages: ['vitest', '@vitest/*'] }],
    checks: ['pnpm frontend test:ci', 'pnpm frontend test:stories'],
  },
  {
    name: 'nestjs',
    why: 'Nest packages share one major; the platform, Swagger, CLI and testing packages version their minors separately.',
    members: [{ rule: 'same-major', packages: ['@nestjs/*'] }],
    checks: ['pnpm backend test', 'pnpm backend build'],
  },
  {
    name: 'prisma',
    why: 'The CLI generates the client and adapter code; a different minor warns or generates incompatible code.',
    members: [{ rule: 'same-minor', packages: ['prisma', '@prisma/*'] }],
    checks: ['pnpm backend prisma:generate', 'pnpm backend test:db'],
  },
  {
    name: 'react',
    why: 'react and react-dom must be the same version at runtime; their type packages follow the major.',
    members: [
      { rule: 'same-version', packages: ['react', 'react-dom'] },
      {
        rule: 'same-major',
        packages: ['react', 'react-dom', '@types/react', '@types/react-dom'],
      },
    ],
    checks: [
      'pnpm frontend type-check',
      'pnpm frontend build',
      'pnpm backend test',
    ],
  },
  {
    name: 'playwright',
    why: 'The test runner and the browser library drive the same browser build.',
    members: [
      { rule: 'same-version', packages: ['playwright', '@playwright/*'] },
    ],
    checks: ['pnpm --filter frontend exec playwright test'],
  },
];

export const familyGroupName = (family) => `${family.name}-family`;
