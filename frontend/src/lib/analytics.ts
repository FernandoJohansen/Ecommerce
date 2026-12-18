// Cloudflare Web Analytics (sem cookies). Sem token válido não há script,
// e a CSP do worker também fica fechada (ver csp.ts).
export const CF_BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";
export const CF_INSIGHTS_ORIGIN = "https://cloudflareinsights.com";

const TOKEN_VALIDO = /^[A-Za-z0-9_-]{16,64}$/;

export function cfBeaconScripts(
  token: string | undefined,
): Array<{ src: string; defer: true; "data-cf-beacon": string }> {
  const t = token?.trim() ?? "";
  if (!TOKEN_VALIDO.test(t)) return [];
  return [{ src: CF_BEACON_SRC, defer: true, "data-cf-beacon": JSON.stringify({ token: t }) }];
}
