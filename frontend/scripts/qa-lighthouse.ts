/**
 * QA manual com Lighthouse (gate de fase, NAO roda no CI).
 *
 * Rode sempre contra um build de producao, nunca `bun dev`:
 *   bun run build
 *   node node_modules/wrangler/bin/wrangler.js dev --config dist/server/wrangler.json --port 4315 --ip 127.0.0.1
 *   bun scripts/qa-lighthouse.ts --base http://127.0.0.1:4315 [--rotas /,/produtos] [--execucoes 3]
 *        [--saida /tmp/qa-lh] [--so-home]
 *
 * Lighthouse roda via `bunx` e NAO e dependencia do projeto.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

function arg(nome: string, padrao: string): string {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
}

const BASE = arg("base", "http://127.0.0.1:4315").replace(/\/$/, "");
const SAIDA = arg("saida", join(process.env.TMPDIR ?? "/tmp", "qa-lighthouse"));
const EXECUCOES = Number(arg("execucoes", "3"));
const SO_HOME = process.argv.includes("--so-home");
const ROTAS = SO_HOME
  ? ["/"]
  : arg(
      "rotas",
      "/,/produtos,/produto/difusor-de-varetas-vidro,/sobre,/atendimento,/privacidade,/termos,/trocas-e-devolucoes,/login,/cadastro",
    ).split(",");

function resolverChrome(): string {
  const manual = arg("chrome", process.env.CHROME_PATH ?? "");
  if (manual) return manual;
  const raiz = join(homedir(), ".cache", "ms-playwright");
  if (existsSync(raiz)) {
    for (const d of readdirSync(raiz)
      .filter((n) => n.startsWith("chromium-"))
      .sort()
      .reverse()) {
      for (const sub of readdirSync(join(raiz, d)).filter((n) => n.startsWith("chrome-linux"))) {
        const bin = join(raiz, d, sub, "chrome");
        if (existsSync(bin)) return bin;
      }
    }
  }
  throw new Error("Chromium nao encontrado: use --chrome ou CHROME_PATH");
}

type Execucao = {
  a11y: number;
  perf: number;
  seo: number;
  lcp: number;
  lcpElemento: string;
  falhas: string[];
};

type Audit = {
  score: number | null;
  scoreDisplayMode?: string;
  numericValue?: number;
  details?: unknown;
};

function slug(rota: string): string {
  return rota === "/" ? "home" : rota.replace(/^\//, "").replace(/\//g, "_");
}

async function rodar(rota: string, n: number, chrome: string): Promise<Execucao> {
  const arquivo = join(SAIDA, `${slug(rota)}-${n}.json`);
  const proc = Bun.spawn(
    [
      "bunx",
      "--bun",
      "lighthouse",
      BASE + rota,
      "--form-factor=mobile",
      "--only-categories=accessibility,performance,seo,best-practices",
      "--output=json",
      `--output-path=${arquivo}`,
      "--quiet",
      "--chrome-flags=--headless=new --no-sandbox",
    ],
    { env: { ...process.env, CHROME_PATH: chrome }, stdout: "ignore", stderr: "pipe" },
  );
  const code = await proc.exited;
  if (code !== 0 || !existsSync(arquivo)) {
    throw new Error(`lighthouse falhou em ${rota}: ${await new Response(proc.stderr).text()}`);
  }
  const lhr = JSON.parse(readFileSync(arquivo, "utf8")) as {
    categories: Record<string, { score: number | null }>;
    audits: Record<string, Audit>;
  };
  const nota = (c: string) => Math.round((lhr.categories[c]?.score ?? 0) * 100);
  // Lighthouse 13: o elemento LCP vem em lcp-breakdown-insight (type "node");
  // versoes antigas usavam largest-contentful-paint-element.
  type Detalhe = { type?: string; snippet?: string; items?: Detalhe[] };
  const achar = (d: Detalhe | undefined): string | undefined => {
    if (!d) return undefined;
    if (d.type === "node" && d.snippet) return d.snippet;
    for (const i of d.items ?? []) {
      const r = achar(i);
      if (r) return r;
    }
    return undefined;
  };
  const snippet =
    achar(lhr.audits["lcp-breakdown-insight"]?.details as Detalhe | undefined) ??
    achar(lhr.audits["largest-contentful-paint-element"]?.details as Detalhe | undefined) ??
    "(desconhecido)";
  const falhas = Object.entries(lhr.audits)
    .filter(
      ([id, a]) =>
        a.score !== null &&
        a.score < 1 &&
        (a.scoreDisplayMode === "binary" || a.scoreDisplayMode === "numeric") &&
        lhr.categories.accessibility !== undefined &&
        (
          (lhr.categories.accessibility as unknown as { auditRefs?: Array<{ id: string }> })
            .auditRefs ?? []
        ).some((r) => r.id === id),
    )
    .map(([id]) => id);
  return {
    a11y: nota("accessibility"),
    perf: nota("performance"),
    seo: nota("seo"),
    lcp: Math.round(lhr.audits["largest-contentful-paint"]?.numericValue ?? 0),
    lcpElemento: snippet.replace(/\s+/g, " ").slice(0, 90),
    falhas,
  };
}

const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function main() {
  mkdirSync(SAIDA, { recursive: true });
  const chrome = resolverChrome();
  let falhou = false;
  console.log("rota".padEnd(30), "a11y", "perf", "seo", "LCP(ms)", "elemento LCP / falhas a11y");
  for (const rota of ROTAS) {
    const n = rota === "/" ? EXECUCOES : 1;
    const execs: Execucao[] = [];
    for (let i = 1; i <= n; i++) execs.push(await rodar(rota, i, chrome));
    const lcp = mediana(execs.map((e) => e.lcp));
    const ref = execs.find((e) => e.lcp === lcp) ?? execs[0];
    const a11y = mediana(execs.map((e) => e.a11y));
    const perf = mediana(execs.map((e) => e.perf));
    const seo = mediana(execs.map((e) => e.seo));
    console.log(
      rota.padEnd(30),
      String(a11y).padStart(4),
      String(perf).padStart(4),
      String(seo).padStart(3),
      String(lcp).padStart(7),
      ref.lcpElemento,
      ref.falhas.length ? `| a11y: ${ref.falhas.join(", ")}` : "",
    );
    if (a11y < 90) falhou = true;
    if (rota === "/" && lcp >= 2500) {
      console.log(`  LCP da home (mediana de ${n}) = ${lcp} ms >= 2500 ms`);
      falhou = true;
    }
  }
  process.exit(falhou ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
