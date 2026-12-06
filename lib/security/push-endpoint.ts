const pushHosts = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
]);

export function isSupportedPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false;
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      url.pathname !== '/' &&
      (pushHosts.has(url.hostname) ||
        url.hostname.endsWith('.notify.windows.com') ||
        url.hostname.endsWith('.push.apple.com'))
    );
  } catch {
    return false;
  }
}
