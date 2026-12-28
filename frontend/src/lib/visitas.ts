// Contador de visitas do painel admin. Envia só a página e se é o começo de uma
// visita; não usa cookie nem identifica o visitante.
import { isStaff } from "./auth";

const EQUIPE_KEY = "cv_equipe";
const ROBO = /bot|crawl|spider|headless|lighthouse/i;

// Navegador onde alguém da equipe já entrou: fica fora da conta mesmo depois de sair.
function navegadorDaEquipe(): boolean {
  if (isStaff()) localStorage.setItem(EQUIPE_KEY, "1");
  return localStorage.getItem(EQUIPE_KEY) === "1";
}

// Visita = chegada ao site vinda de fora (link, busca, endereço digitado).
// Recarregar, voltar ou navegar dentro do site conta só como página vista.
export function ehNovaVisita(tipoNavegacao: string, referrer: string, host: string): boolean {
  if (tipoNavegacao !== "navigate") return false;
  if (!referrer) return true;
  try {
    return new URL(referrer).host !== host;
  } catch {
    return true;
  }
}

let primeiraPagina = true;

export function contarPagina(caminho: string): void {
  try {
    const primeira = primeiraPagina;
    primeiraPagina = false;
    if (import.meta.env.DEV || navigator.webdriver || ROBO.test(navigator.userAgent)) return;
    if (navegadorDaEquipe() || caminho.startsWith("/admin")) return;
    const nav = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    const nova_visita =
      primeira && ehNovaVisita(nav?.type ?? "navigate", document.referrer, location.host);
    void fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/visitas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caminho, nova_visita }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // a contagem nunca pode atrapalhar a navegação
  }
}
