import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'ov_lazy_reload_attempted';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Loading chunk') ||
    msg.includes('Outdated Optimize Dep')
  );
}

function isRateLimitError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('rate exceeded') || msg.includes('rate limit') || msg.includes('429');
}

/**
 * Wraps React.lazy with an automatic retry for transient network hiccups, and a single
 * guarded page reload if a dynamic module fails because the dev server restarted or
 * dependency hashes rotated while the tab remained open.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      const mod = await factory();
      try {
        sessionStorage.removeItem(RELOAD_KEY);
      } catch {
        // Ignore storage errors in restricted iframes
      }
      return mod;
    } catch (firstError) {
      if (!isChunkLoadError(firstError) || isRateLimitError(firstError)) {
        throw firstError;
      }

      // Retry once after a backoff delay so transient proxy throttling settles
      await new Promise((resolve) => setTimeout(resolve, 1200));
      try {
        const mod = await factory();
        try {
          sessionStorage.removeItem(RELOAD_KEY);
        } catch {
          // Ignore storage errors
        }
        return mod;
      } catch (secondError) {
        if (isChunkLoadError(secondError) && !isRateLimitError(secondError)) {
          let alreadyReloaded = false;
          try {
            alreadyReloaded = sessionStorage.getItem(RELOAD_KEY) === '1';
            if (!alreadyReloaded) {
              sessionStorage.setItem(RELOAD_KEY, '1');
            }
          } catch {
            // If sessionStorage is blocked, do not auto-reload in a loop
            alreadyReloaded = true;
          }
          if (!alreadyReloaded) {
            window.location.reload();
            return new Promise<{ default: T }>(() => {});
          }
        }
        throw secondError;
      }
    }
  });
}
