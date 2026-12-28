import { CF_BEACON_SRC, CF_INSIGHTS_ORIGIN } from "./analytics";

// O que a página realmente carrega: fontes do Google, fotos dos buckets
// públicos do Supabase, QR PIX em data:, e o Card Payment Brick do Mercado
// Pago (SDK externo + iframes + XHR nos domínios MP/ML). 'unsafe-inline' em
// script-src é exigido pelos scripts de hidratação do TanStack Start (sem
// suporte a nonce); ainda assim a CSP bloqueia qualquer script de origem
// estranha. Em style-src cobre os atributos style dos componentes.
// connect-src inclui o ViaCEP, que preenche o endereço no checkout.
// Com analytics ligado abre só os dois hosts do Cloudflare Web Analytics.
export function montarCsp(o: { apiOrigin: string | null; analytics: boolean }): string {
  const beaconHost = new URL(CF_BEACON_SRC).origin;
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' https://*.mercadopago.com https://*.mlstatic.com https://*.mercadolibre.com${o.analytics ? ` ${beaconHost}` : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https://*.supabase.co https://*.mercadopago.com https://*.mlstatic.com",
    `connect-src 'self'${o.apiOrigin ? ` ${o.apiOrigin}` : ""} https://viacep.com.br https://*.mercadopago.com https://*.mercadolibre.com https://*.mlstatic.com${o.analytics ? ` ${CF_INSIGHTS_ORIGIN}` : ""}`,
    "frame-src https://*.mercadopago.com https://*.mercadolibre.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
