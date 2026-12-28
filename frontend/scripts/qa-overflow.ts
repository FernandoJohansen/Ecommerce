/**
 * QA manual de overflow horizontal (gate de fase, NAO roda no CI).
 *
 * Sem dependencias novas: fala com o Chromium via Chrome DevTools Protocol
 * usando o WebSocket global do Bun, e responde /api/* com fixtures falsas.
 *
 * Uso (contra build de producao, sem VITE_API_URL):
 *   bun run build
 *   node node_modules/wrangler/bin/wrangler.js dev --config dist/server/wrangler.json --port 4315 --ip 127.0.0.1
 *   (vite preview NAO serve o build do Cloudflare e wrangler sob bun trava: use node)
 *   bun scripts/qa-overflow.ts --base http://localhost:4315 [--larguras 360,768,1280]
 *        [--saida /tmp/qa-overflow] [--chrome <caminho>]
 */
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

function arg(nome: string, padrao: string): string {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
}

const BASE = arg("base", "http://localhost:4315").replace(/\/$/, "");
const LARGURAS = arg("larguras", "360,768,1280")
  .split(",")
  .map((n) => Number(n.trim()))
  .filter(Boolean);
const SAIDA = arg("saida", join(process.env.TMPDIR ?? "/tmp", "qa-overflow"));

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

// ---------------------------------------------------------------- fixtures
const PIX_LONGO =
  "00020126580014br.gov.bcb.pix0136" +
  "a1b2c3d4e5f60718293a4b5c6d7e8f90".repeat(6) +
  "5204000053039865802BR5920CAROLINA VIAPIANA LTDA6012PONTA GROSSA62070503***6304ABCD";

const PRODUTOS = [
  {
    id: "p1",
    nome: "Difusor de Vidro",
    tamanhos: ["250ml", "500ml"],
    descricao: "Difusor artesanal de varetas com fragrância duradoura para ambientes amplos.",
    tag: "Mais vendido",
    ordem: 1,
    ativo: true,
    estoque: 12,
    precos: { "250ml": 8900, "500ml": 14900 },
    imagens: [],
  },
  {
    id: "p2",
    nome: "Home Spray",
    tamanhos: ["250ml"],
    descricao: "Spray para ambientes e tecidos.",
    tag: null,
    ordem: 2,
    ativo: true,
    estoque: 5,
    precos: { "250ml": 6900 },
    imagens: [],
  },
  {
    id: "p3",
    nome: "Kit Lavabo",
    tamanhos: ["250ml"],
    descricao: "Kit completo com sabonete líquido, hidratante e aromatizador para o lavabo.",
    tag: "Kit",
    ordem: 3,
    ativo: true,
    estoque: 3,
    precos: { "250ml": 19900 },
    imagens: [],
  },
  {
    id: "p4",
    nome: "Refil",
    tamanhos: ["250ml", "500ml"],
    descricao: null,
    tag: null,
    ordem: 4,
    ativo: true,
    estoque: 20,
    precos: { "250ml": 4900, "500ml": 8900 },
    imagens: [],
  },
];

const AROMAS = [
  { id: "a1", nome: "Lavanda Francesa" },
  { id: "a2", nome: "Bambu e Chá Branco" },
  { id: "a3", nome: "Flor de Laranjeira com Baunilha" },
];

const ITENS_PEDIDO = [
  {
    id: "i1",
    produto_nome: "Difusor de Vidro com um nome bastante longo para testar quebra de linha",
    tamanho: "500ml",
    aroma: "Flor de Laranjeira com Baunilha",
    refil: true,
    quantidade: 2,
    preco_unitario_centavos: 14900,
    subtotal_centavos: 29800,
  },
  {
    id: "i2",
    produto_nome: "Home Spray",
    tamanho: "250ml",
    aroma: "Lavanda Francesa",
    refil: false,
    quantidade: 1,
    preco_unitario_centavos: 6900,
    subtotal_centavos: 6900,
  },
];

const PEDIDO = {
  id: "qa-pedido",
  nome_cliente: "Maria da Silva Sauro de Albuquerque Cavalcanti",
  telefone: "(42) 99999-0000",
  cep: "84010-000",
  rua: "Rua Comendador Miró, avenida das Palmeiras Imperiais",
  numero: "1234",
  complemento: "Apto 101 bloco B",
  bairro: "Centro",
  cidade: "Ponta Grossa",
  estado: "PR",
  cpf_cnpj: "000.000.000-00",
  observacoes: null,
  total_centavos: 40700,
  frete_centavos: 4000,
  frete_servico: "PAC",
  frete_prazo_dias: 7,
  codigo_rastreio: "AA123456789BR",
  status: "enviado",
  created_at: "2026-12-01T12:00:00Z",
  token_pagamento: null,
  itens: ITENS_PEDIDO,
};

const PERFIL = {
  id: "u1",
  email: "qa-com-email-bem-comprido-para-teste@exemplo.com.br",
  name: "Maria da Silva",
  phone: "(42) 99999-0000",
  avatar_url: null,
  role: "admin",
};

type Resposta = { status: number; corpo: unknown };

function mock(metodo: string, caminho: string): Resposta | null {
  const p = caminho.split("?")[0].replace(/^\/api/, "");
  if (p === "/produtos" || p === "/produtos/admin") return { status: 200, corpo: PRODUTOS };
  if (p === "/aromas") return { status: 200, corpo: AROMAS };
  if (p === "/categorias") {
    return {
      status: 200,
      corpo: [
        { nome: "Difusores", total_produtos: 2 },
        { nome: "Sprays", total_produtos: 1 },
      ],
    };
  }
  if (p === "/avaliacoes") {
    return {
      status: 200,
      corpo: {
        media: 4.5,
        total: 1,
        avaliacoes: [
          {
            id: "r1",
            nota: 5,
            comentario: "Aroma maravilhoso e dura muito tempo, recomendo demais!",
            created_at: "2026-11-20T10:00:00Z",
            nome_avaliador: "Ana",
          },
        ],
      },
    };
  }
  if (p === "/auth/me") return { status: 200, corpo: PERFIL };
  if (p === "/carrinho" && metodo === "GET") return { status: 200, corpo: ITENS_PEDIDO };
  if (p === "/pedidos/meus") return { status: 200, corpo: [PEDIDO, { ...PEDIDO, id: "qa-2" }] };
  if (p === "/pedidos" && metodo === "GET") return { status: 200, corpo: [PEDIDO] };
  if (p.startsWith("/pedidos/rastreio/")) return { status: 200, corpo: PEDIDO };
  if (p === "/admin/usuarios") {
    return {
      status: 200,
      corpo: [{ id: "u1", email: PERFIL.email, name: "Maria", role: "admin", created_at: null }],
    };
  }
  if (p === "/admin/auditoria") {
    return {
      status: 200,
      corpo: [
        {
          id: "e1",
          user_email: PERFIL.email,
          acao: "pedido.atualizar",
          alvo_tipo: "pedido",
          alvo_id: "qa-pedido",
          detalhes: { status: "enviado" },
          created_at: "2026-12-01T12:00:00Z",
        },
      ],
    };
  }
  if (p === "/pagamento/metodos") {
    return { status: 200, corpo: { pix: true, cartao: true, boleto: true, max_parcelas: 12 } };
  }
  if (p.startsWith("/pagamento/resumo/")) {
    return {
      status: 200,
      corpo: { pedido_id: "qa-pedido", total_centavos: 40700, status: "novo", tem_documento: true },
    };
  }
  if (p === "/pagamento/pix" || p.startsWith("/pagamento/pix/")) {
    return {
      status: 200,
      corpo: {
        txid: "tx1",
        pedido_id: "qa-pedido",
        status: "pending",
        valor_centavos: 40700,
        brcode: PIX_LONGO,
        qrcode: null,
      },
    };
  }
  if (p === "/frete/cotacao") {
    return {
      status: 200,
      corpo: {
        opcoes: [
          {
            servico_id: 1,
            nome: "Envio",
            transportadora: "Correios",
            valor_centavos: 2200,
            prazo_dias: null,
            frete_gratis: false,
          },
        ],
        frete_gratis_minimo_centavos: 30000,
      },
    };
  }
  return null;
}

// ---------------------------------------------------------------- rotas
const ANONIMAS = [
  "/",
  "/produtos",
  "/produto/difusor-de-vidro",
  "/sobre",
  "/atendimento",
  "/privacidade",
  "/termos",
  "/trocas-e-devolucoes",
  "/login",
  "/cadastro",
  "/esqueci-senha",
  "/redefinir-senha",
  "/rota-inexistente",
];
const LOGADAS = [
  "/carrinho",
  "/checkout",
  "/pedidos",
  "/perfil",
  "/admin",
  "/pagamento/qa-pedido",
  "/rastreio/qa-pedido",
];

// ---------------------------------------------------------------- CDP
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CdpMsg = any;

type Pendente = { resolve: (v: CdpMsg) => void; reject: (e: Error) => void };

class Cdp {
  private id = 0;
  private pend = new Map<number, Pendente>();
  private ouvintes: Array<(m: CdpMsg) => void> = [];
  constructor(private ws: WebSocket) {
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id !== undefined) {
        const p = this.pend.get(m.id);
        if (!p) return;
        this.pend.delete(m.id);
        if (m.error) p.reject(new Error(`${m.error.message}`));
        else p.resolve(m.result);
      } else {
        for (const o of this.ouvintes) o(m);
      }
    });
  }
  static conectar(url: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => resolve(new Cdp(ws)));
      ws.addEventListener("error", () => reject(new Error("falha ao conectar no CDP")));
    });
  }
  enviar(method: string, params: object = {}, sessionId?: string): Promise<CdpMsg> {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pend.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  ouvir(fn: (m: CdpMsg) => void) {
    this.ouvintes.push(fn);
  }
  fechar() {
    this.ws.close();
  }
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function iniciarChrome(perfil: string) {
  const proc = Bun.spawn(
    [
      resolverChrome(),
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${perfil}`,
      "--no-first-run",
      "--no-sandbox",
      "--disable-gpu",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" },
  );
  const leitor = proc.stderr.getReader();
  const dec = new TextDecoder();
  let acc = "";
  const limite = Date.now() + 20000;
  while (Date.now() < limite) {
    const { value, done } = await leitor.read();
    if (done) break;
    acc += dec.decode(value);
    const m = acc.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) return { proc, ws: m[1] };
  }
  proc.kill();
  throw new Error("Chromium nao iniciou");
}

type Resultado = {
  rota: string;
  largura: number;
  estado: "OK" | "OVERFLOW" | "ERRO";
  excesso: number;
  largos: Array<{ tag: string; classe: string; texto: string; direita: number }>;
  erro?: string;
};

const desconhecidos = new Set<string>();

async function medir(cdp: Cdp, rota: string, largura: number, logada: boolean): Promise<Resultado> {
  const { targetId } = await cdp.enviar("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.enviar("Target.attachToTarget", { targetId, flatten: true });
  const s = (m: string, p: object = {}) => cdp.enviar(m, p, sessionId);

  const ouvinte = (m: CdpMsg) => {
    if (m.sessionId !== sessionId || m.method !== "Fetch.requestPaused") return;
    const { requestId, request } = m.params;
    const url = new URL(request.url);
    const r = mock(request.method, url.pathname + url.search);
    if (!r) desconhecidos.add(`${request.method} ${url.pathname}`);
    const resp = r ?? { status: 404, corpo: { detail: "qa-mock" } };
    s("Fetch.fulfillRequest", {
      requestId,
      responseCode: resp.status,
      responseHeaders: [
        { name: "Content-Type", value: "application/json" },
        { name: "Access-Control-Allow-Origin", value: "*" },
      ],
      body: Buffer.from(JSON.stringify(resp.corpo)).toString("base64"),
    }).catch(() => {});
  };
  cdp.ouvir(ouvinte);

  try {
    await s("Page.enable");
    await s("Runtime.enable");
    await s("Emulation.setDeviceMetricsOverride", {
      width: largura,
      height: 740,
      deviceScaleFactor: 1,
      mobile: largura < 768,
    });
    await s("Fetch.enable", { patterns: [{ urlPattern: "*/api/*", requestStage: "Request" }] });
    if (logada) {
      await s("Page.addScriptToEvaluateOnNewDocument", {
        source: `localStorage.setItem("cv_token","qa-token");localStorage.setItem("cv_role","admin");`,
      });
    }
    await s("Page.navigate", { url: BASE + rota });
    await dormir(4000);

    const { result } = await s("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
        const de = document.documentElement;
        const excesso = de.scrollWidth - de.clientWidth;
        const vw = de.clientWidth;
        const largos = [...document.querySelectorAll("body *")]
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter((x) => x.r.width > 0 && x.r.right > vw + 1)
          .sort((a, b) => b.r.right - a.r.right)
          .slice(0, 5)
          .map((x) => ({
            tag: x.el.tagName.toLowerCase(),
            classe: String(x.el.className?.baseVal ?? x.el.className).slice(0, 80),
            texto: (x.el.textContent || "").trim().slice(0, 40),
            direita: Math.round(x.r.right),
          }));
        const erro = document.body.innerText.includes("Algo deu errado") || document.body.innerText.startsWith("Error");
        return { excesso, largos, erro, caminho: location.pathname };
      })()`,
    });
    const v = result.value as { excesso: number; largos: Resultado["largos"]; erro: boolean };

    const png = await s("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    const nome =
      (rota === "/" ? "home" : rota.replace(/^\//, "").replace(/\//g, "_")) + `-${largura}.png`;
    writeFileSync(join(SAIDA, nome), Buffer.from(png.data, "base64"));

    if (v.erro) {
      return {
        rota,
        largura,
        estado: "ERRO",
        excesso: v.excesso,
        largos: v.largos,
        erro: "error boundary",
      };
    }
    return {
      rota,
      largura,
      estado: v.excesso > 0 ? "OVERFLOW" : "OK",
      excesso: v.excesso,
      largos: v.excesso > 0 ? v.largos : [],
    };
  } catch (e) {
    return { rota, largura, estado: "ERRO", excesso: 0, largos: [], erro: String(e) };
  } finally {
    cdp.enviar("Target.closeTarget", { targetId }).catch(() => {});
  }
}

async function main() {
  mkdirSync(SAIDA, { recursive: true });
  const perfil = mkdtempSync(join(tmpdir(), "qa-chrome-"));
  const { proc, ws } = await iniciarChrome(perfil);
  let falhou = false;
  try {
    const cdp = await Cdp.conectar(ws);
    const resultados: Resultado[] = [];
    for (const largura of LARGURAS) {
      for (const [rotas, logada] of [
        [ANONIMAS, false],
        [LOGADAS, true],
      ] as const) {
        for (const rota of rotas) {
          const r = await medir(cdp, rota, largura, logada);
          resultados.push(r);
          const detalhe =
            r.estado === "OVERFLOW" ? ` +${r.excesso}px` : r.estado === "ERRO" ? ` ${r.erro}` : "";
          console.log(`${r.estado.padEnd(8)} ${String(largura).padStart(4)}px ${rota}${detalhe}`);
          if (r.estado === "OVERFLOW") {
            for (const l of r.largos) {
              console.log(`           ${l.tag}.${l.classe} -> ${l.direita}px "${l.texto}"`);
            }
          }
          if (r.estado !== "OK") falhou = true;
        }
      }
    }
    writeFileSync(
      join(SAIDA, "relatorio.json"),
      JSON.stringify(
        { base: BASE, larguras: LARGURAS, resultados, apiSemMock: [...desconhecidos] },
        null,
        2,
      ),
    );
    if (desconhecidos.size > 0) {
      console.log(`\nAPI sem fixture (404): ${[...desconhecidos].join(", ")}`);
    }
    cdp.fechar();
  } finally {
    proc.kill();
    await proc.exited.catch(() => {});
    rmSync(perfil, { recursive: true, force: true });
  }
  process.exit(falhou ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
