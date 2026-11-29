import "server-only";

const g = globalThis as unknown as { __settleRate?: Map<string, number[]> };
const hits = (g.__settleRate ??= new Map<string, number[]>());

/** Simple per-IP sliding window so a public demo can't burn through the API key. */
export function rateLimited(req: Request, max = 60, windowMs = 10 * 60_000) {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max;
}
