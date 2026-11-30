import { ChangeProposalDto } from '@/modules/registrations/dto/registration-change.dto';
import { ValidationPipe } from '@nestjs/common';

// The pipe of the controllers, so a body is judged as over HTTP.
const pipe = new ValidationPipe({ whitelist: true, transform: true });
const validate = (body: object): Promise<unknown> =>
  pipe.transform(
    { moves: [], cancelledTermIds: [], ...body },
    { type: 'body', metatype: ChangeProposalDto },
  );

describe('ChangeProposalDto phone (F10-1)', () => {
  it.each([
    ['+420 (777) 123-456', '+420777123456'],
    ['+420 777 123 456', '+420777123456'],
    ['+421 905 123 456', '+421905123456'],
  ])('stores %s as %s', async (phone, stored) => {
    await expect(validate({ phone })).resolves.toMatchObject({ phone: stored });
  });

  it.each(['+999 123 4567', '+9991234567', '777 123 456', '+420 12'])(
    'refuses %s',
    async (phone) => {
      await expect(validate({ phone })).rejects.toThrow();
    },
  );

  it('enforces the 100-character names', async () => {
    await expect(
      validate({ firstName: 'J'.repeat(100) }),
    ).resolves.toBeDefined();
    await expect(validate({ lastName: 'N'.repeat(101) })).rejects.toThrow();
  });
});
