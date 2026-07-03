export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  label?: string;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  { retries = 3, baseDelayMs = 1000, label = 'operation' }: RetryOptions = {}
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === retries) break;
      const delay = baseDelayMs * 2 ** attempt;
      console.warn(
        `[retry] ${label} failed (attempt ${attempt + 1}/${retries + 1}): ${(err as Error).message}. Retrying in ${delay}ms...`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}
