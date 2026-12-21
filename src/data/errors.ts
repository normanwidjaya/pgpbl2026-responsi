/**
 * Small helpers for turning unknown thrown values (Firebase errors, DOM
 * exceptions, plain strings, ...) into readable messages. Keeping this in one
 * place lets both repositories surface consistent, Indonesian-friendly errors.
 */

const FALLBACK_MESSAGE = 'Terjadi kesalahan yang tidak diketahui.';

/** Coerces any thrown value into an Error without losing the original message. */
export function toError(error: unknown, fallbackMessage = FALLBACK_MESSAGE): Error {
  if (error instanceof Error) return error;

  if (typeof error === 'string' && error.trim().length > 0) {
    return new Error(error);
  }

  if (error !== null && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return new Error(message);
    }
  }

  return new Error(fallbackMessage);
}

/** Returns a non-empty, human-readable message for any thrown value. */
export function describeError(error: unknown, fallbackMessage = FALLBACK_MESSAGE): string {
  const message = toError(error, fallbackMessage).message;
  return message.trim().length > 0 ? message : fallbackMessage;
}
