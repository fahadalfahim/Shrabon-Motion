/**
 * Reads runtime environment variables / secrets uniformly across Node.js,
 * Cloudflare Workers (`nodejs_compat` / `cloudflare:workers`), and Cloudflare Pages (`_worker.js`).
 */
export function getRuntimeEnvVar(name: string): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  if (typeof fromProcess === 'string' && fromProcess.trim()) {
    return fromProcess.trim();
  }
  const cfEnv = (globalThis as { __SHRABON_CF_ENV?: Record<string, unknown> }).__SHRABON_CF_ENV;
  const fromCf = cfEnv?.[name];
  if (typeof fromCf === 'string' && fromCf.trim()) {
    return fromCf.trim();
  }
  return undefined;
}
