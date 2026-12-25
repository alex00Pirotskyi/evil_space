// The pinned Workers runtime supports manual redirects. Never forward a key,
// bot token or request body to a Location supplied by a remote server.
export function providerRequest(url, timeout, init = {}) {
  return new Request(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(timeout) });
}
