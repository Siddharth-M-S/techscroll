/** Preserve caller cancellation while bounding the complete fetch operation. */
export function requestWithDeadline(
  request: typeof fetch,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  ms: number,
): Promise<Response> {
  const caller =
    init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const timeout = AbortSignal.timeout(ms);
  return request(input, {
    ...init,
    signal: caller ? AbortSignal.any([caller, timeout]) : timeout,
  });
}

export function withDeadline<T>(request: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("This is taking too long. Try again.")),
      ms,
    );
    request.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
