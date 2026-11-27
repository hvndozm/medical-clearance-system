import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import { ParseIdPipe } from './parse-id.pipe.js';

const metadata: ArgumentMetadata = { type: 'param', data: 'studentId' };

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it.each([
    ['1', 1],
    ['42', 42],
    ['2147483647', 2147483647],
  ])('accepts %s', async (value, expected) => {
    await expect(pipe.transform(value, metadata)).resolves.toBe(expected);
  });

  it.each([
    '0',
    '-1',
    '1.5',
    '1e3',
    '0x10',
    ' 12',
    'abc',
    '2147483648',
    '99999999999',
    '',
  ])('rejects %j with 400', async (value) => {
    await expect(pipe.transform(value, metadata)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('uses the standard "Validation failed." message', async () => {
    await expect(pipe.transform('abc', metadata)).rejects.toMatchObject({
      response: {
        message: 'Validation failed.',
        errors: [
          'studentId must be a positive integer between 1 and 2147483647.',
        ],
      },
    });
  });
});
