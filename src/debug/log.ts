export const debugEnabled =
  import.meta.env.DEV || new URLSearchParams(location.search).has('debug');

export function debugLog(...args: unknown[]): void {
  if (debugEnabled) console.log(...args);
}
