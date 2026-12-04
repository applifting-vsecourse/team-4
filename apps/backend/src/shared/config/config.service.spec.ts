import { Config } from './config.service';

// Config's env fields are accessors on the prototype, so the rule is read with
// a plain stand-in as `this`.
const isDevelopmentLike = (nodeEnv?: string): boolean =>
  Object.getOwnPropertyDescriptor(
    Config.prototype,
    'isDevelopmentLike',
  )?.get?.call({ nodeEnv }) as boolean;

describe('Config.isDevelopmentLike', () => {
  it.each([
    ['development', true],
    ['test', true],
    ['production', false],
    ['staging', false],
    [undefined, false],
  ])('NODE_ENV=%s → %s', (nodeEnv, expected) => {
    expect(isDevelopmentLike(nodeEnv)).toBe(expected);
  });
});
