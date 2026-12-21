import { describe, expect, it } from 'vitest';

import { describeError, toError } from '../errors';

describe('toError / describeError', () => {
  it('returns an existing Error instance untouched', () => {
    const error = new TypeError('boom');
    expect(toError(error)).toBe(error);
    expect(describeError(error)).toBe('boom');
  });

  it('wraps non-empty strings and objects that carry a message', () => {
    expect(toError('permintaan gagal')).toBeInstanceOf(Error);
    expect(toError('permintaan gagal').message).toBe('permintaan gagal');
    expect(describeError({ message: 'dari objek' })).toBe('dari objek');
    expect(describeError('  pesan dengan spasi  ')).toBe('  pesan dengan spasi  ');
  });

  it('falls back for empty, non-textual or unusable values', () => {
    for (const value of [
      '',
      '   ',
      42,
      true,
      null,
      undefined,
      {},
      { message: '' },
      { message: '   ' },
      { message: 42 },
    ]) {
      expect(toError(value, 'cadangan').message, `toError(${String(value)})`).toBe(
        'cadangan',
      );
      expect(describeError(value, 'cadangan'), `describeError(${String(value)})`).toBe(
        'cadangan',
      );
    }
  });

  it('uses a readable default fallback when none is supplied', () => {
    expect(describeError(null)).toMatch(/kesalahan/i);
    expect(toError(new Error('')).message).toBe('');
    expect(describeError(new Error(''))).toMatch(/kesalahan/i);
    expect(describeError(new Error('   '))).toMatch(/kesalahan/i);
  });

  it('preserves Error subclasses and their message in describeError', () => {
    class FirebaseLikeError extends Error {}
    const error = new FirebaseLikeError('PERMISSION_DENIED: Permission denied');
    expect(describeError(error)).toBe('PERMISSION_DENIED: Permission denied');
  });
});
