/**
 * Polite request scheduling for portal reads:
 * one request at a time, a minimum gap between requests, exponential backoff on
 * transient failures, a hard cap per sync, and an immediate stop on session expiry.
 */
export interface QueueOptions {
  minSpacingMs: number;
  maxRequests: number;
  retries: number;
  backoffMs: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export class TransientError extends Error {}
export class SessionExpiredError extends Error {}
export class RateLimitError extends Error {}

export class RequestQueue {
  private chain: Promise<unknown> = Promise.resolve();
  private last = -Infinity;
  private count = 0;
  private stopped = false;
  private readonly o: Required<QueueOptions>;

  constructor(opts: QueueOptions) {
    this.o = { sleep: (ms) => new Promise((r) => setTimeout(r, ms)), now: () => Date.now(), ...opts };
  }

  get requestsMade() {
    return this.count;
  }

  run<T>(task: () => Promise<T>): Promise<T> {
    const next = this.chain.then(() => this.exec(task));
    this.chain = next.catch(() => undefined);
    return next;
  }

  private async exec<T>(task: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      if (this.stopped) throw new SessionExpiredError('Stopped after session expiry.');
      if (this.count >= this.o.maxRequests) throw new RateLimitError(`Request cap of ${this.o.maxRequests} reached for this sync.`);
      const wait = this.last + this.o.minSpacingMs - this.o.now();
      if (wait > 0) await this.o.sleep(wait);
      this.count++;
      this.last = this.o.now();
      try {
        return await task();
      } catch (e) {
        if (e instanceof SessionExpiredError) {
          this.stopped = true;
          throw e;
        }
        if (!(e instanceof TransientError) || attempt >= this.o.retries) throw e;
        await this.o.sleep(this.o.backoffMs * 2 ** attempt);
      }
    }
  }
}
