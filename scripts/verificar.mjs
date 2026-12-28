// scripts/verificar.mjs
// Verificações de CI sem dependências: sintaxe JS/MJS, integridade do
// vendor (SHA256SUMS), precache do service worker contra o grafo real
// de imports, coerência de versões, ausência de CDN e escaneo de
// segredos/padrões sensíveis. Sai com código 1 listando os problemas.

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve, relative, extname } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const problemas = [];
const falhar = (mensagem) => problemas.push(mensagem);

function listarFicheiros(dir, { excluir = [] } = {}) {
  const resultado = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const caminho = join(dir, entrada.name);
    const rel = relative(RAIZ, caminho);
    if (excluir.some((prefixo) => rel === prefixo || rel.startsWith(prefixo + "/"))) continue;
    if (entrada.isDirectory()) resultado.push(...listarFicheiros(caminho, { excluir }));
    else resultado.push(caminho);
  }
  return resultado;
}

const EXCLUIR = [".git", "node_modules", "app/vendor"];

// 1. Sintaxe de todo o JS/MJS próprio (vendor é verificado por hash).
for (const ficheiro of listarFicheiros(RAIZ, { excluir: EXCLUIR })) {
  if (![".js", ".mjs"].includes(extname(ficheiro))) continue;
  const r = spawnSync(process.execPath, ["--check", ficheiro], { encoding: "utf8" });
  if (r.status !== 0) falhar(`sintaxe: ${relative(RAIZ, ficheiro)} — ${r.stderr.split("\n")[0]}`);
}

// 2. Vendor: SHA256SUMS completo e correto, sem ficheiros a mais/a menos.
const dirVendor = join(RAIZ, "app/vendor");
const somas = new Map();
for (const linha of readFileSync(join(dirVendor, "SHA256SUMS"), "utf8").trim().split("\n")) {
  const m = /^([0-9a-f]{64}) {2}\.\/(.+)$/.exec(linha.trim());
  if (!m) { falhar(`vendor: linha inválida em SHA256SUMS: ${linha}`); continue; }
  somas.set(m[2], m[1]);
}
const ficheirosVendor = listarFicheiros(dirVendor)
  .map((f) => relative(dirVendor, f))
  .filter((f) => f !== "SHA256SUMS");
for (const rel of ficheirosVendor) {
  if (!somas.has(rel)) { falhar(`vendor: ${rel} não está em SHA256SUMS`); continue; }
  const hash = createHash("sha256").update(readFileSync(join(dirVendor, rel))).digest("hex");
  if (hash !== somas.get(rel)) falhar(`vendor: hash não confere em ${rel}`);
}
for (const rel of somas.keys()) {
  if (!ficheirosVendor.includes(rel)) falhar(`vendor: SHA256SUMS refere ficheiro em falta ${rel}`);
}

// 3. Versões coerentes: package.json, CACHE_NAME, VERSAO_ATUAL, vendor.
const pkg = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8"));
const versaoApp = pkg.version.replace(/\.0$/, "");
const sw = readFileSync(join(RAIZ, "app/sw.js"), "utf8");
if (!sw.includes(`const CACHE_NAME = "antecipa-v${versaoApp}"`)) {
  falhar(`versões: CACHE_NAME do sw.js não é antecipa-v${versaoApp}`);
}
const versaoJs = readFileSync(join(RAIZ, "app/data/versao.js"), "utf8");
if (!versaoJs.includes(`"${versaoApp}"`)) {
  falhar(`versões: app/data/versao.js não declara ${versaoApp}`);
}
for (const [pacote, pasta] of [["pdfjs-dist", "pdfjs"], ["jspdf", "jspdf"]]) {
  const versao = pkg.dependencies?.[pacote];
  if (!versao || /[\^~>=<*x]/.test(versao)) {
    falhar(`versões: dependência ${pacote} devia ter versão exata em package.json`);
  } else if (!existsSync(join(dirVendor, `${pasta}-${versao}`))) {
    falhar(`versões: pasta vendor ${pasta}-${versao} não existe`);
  }
}
if (!existsSync(join(RAIZ, "package-lock.json"))) falhar("versões: falta package-lock.json");

// 4. Precache cobre o grafo de imports + vendor runtime + módulos da app.
const precache = new Set(
  [...sw.matchAll(/"(\.\.?\/[^"]+)"/g)].map((m) => m[1])
);
function caminhoPrecache(ficheiroAbs) {
  const rel = relative(join(RAIZ, "app"), ficheiroAbs).split("\\").join("/");
  return rel.startsWith("..") ? rel : `./${rel}`;
}
const visitados = new Set();
const fila = [
  join(RAIZ, "app/app.js"),
  join(RAIZ, "app/seguranca-frame.js"),
  join(RAIZ, "assets/tema.js"),
  join(RAIZ, "assets/tema-early.js"),
];
while (fila.length) {
  const atual = fila.pop();
  if (visitados.has(atual) || !existsSync(atual)) continue;
  visitados.add(atual);
  const fonte = readFileSync(atual, "utf8");
  const imports = [
    ...fonte.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["'](\.[^"']+)["']/g),
    ...fonte.matchAll(/new URL\(\s*["'`](\.[^"'`]+)["'`]/g),
  ];
  for (const m of imports) {
    if (m[1].includes("${")) continue; // caminho montado com versão (vendor verificado à parte)
    const destino = resolve(dirname(atual), m[1].split("?")[0]);
    if (!existsSync(destino)) falhar(`imports: ${relative(RAIZ, atual)} importa ${m[1]} inexistente`);
    else if (extname(destino) === ".js") fila.push(destino);
    else visitados.add(destino);
  }
}
for (const ficheiro of visitados) {
  const caminho = caminhoPrecache(ficheiro);
  if (!precache.has(caminho)) falhar(`precache: falta ${caminho} (grafo de imports)`);
}
for (const rel of ficheirosVendor) {
  if (rel === "README.md" || rel.includes("LICENSE")) continue;
  if (!precache.has(`./vendor/${rel}`)) falhar(`precache: falta ./vendor/${rel}`);
}
for (const ficheiro of listarFicheiros(join(RAIZ, "app"), { excluir: ["app/vendor", "app/tests"] })) {
  if (extname(ficheiro) !== ".js" || ficheiro.endsWith("app/sw.js")) continue;
  const caminho = caminhoPrecache(ficheiro);
  if (!precache.has(caminho)) falhar(`precache: falta ${caminho} (módulo da app)`);
}
for (const caminho of precache) {
  const abs = resolve(join(RAIZ, "app"), caminho);
  if (caminho !== "./" && !existsSync(abs)) falhar(`precache: ${caminho} não existe no repo`);
}

// 5. Sem CDN/fontes de terceiros na app nem na landing.
const PADROES_CDN = [/cdnjs\.cloudflare\.com/, /fonts\.googleapis\.com/, /fonts\.gstatic\.com/];
for (const ficheiro of [
  ...listarFicheiros(join(RAIZ, "app"), { excluir: ["app/vendor"] }),
  join(RAIZ, "index.html"), join(RAIZ, "landing.css"),
  ...listarFicheiros(join(RAIZ, "assets")),
]) {
  if (![".js", ".html", ".css", ".json"].includes(extname(ficheiro))) continue;
  const fonte = readFileSync(ficheiro, "utf8");
  for (const padrao of PADROES_CDN) {
    if (padrao.test(fonte)) falhar(`cdn: ${relative(RAIZ, ficheiro)} refere ${padrao.source}`);
  }
}

// 6. Escaneo de segredos (padrões genéricos, sem reproduzir valores).
const PADROES_SEGREDO = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bghp_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /\bBearer\s+[A-Za-z0-9._-]{20,}\b/,
  /\bPT\d{2}(?:[ ]?\d{4}){5}[ ]?\d{1}\b/,
];
for (const ficheiro of listarFicheiros(RAIZ, { excluir: [...EXCLUIR, "package-lock.json"] })) {
  if (![".js", ".mjs", ".html", ".css", ".json", ".md", ".yml", ".yaml", ".txt"].includes(extname(ficheiro))) continue;
  const fonte = readFileSync(ficheiro, "utf8");
  for (const padrao of PADROES_SEGREDO) {
    if (padrao.test(fonte)) falhar(`segredos: padrão sensível em ${relative(RAIZ, ficheiro)} (${padrao.source.slice(0, 24)}…)`);
  }
}

// 7. Comentários com referências a casos/documentos reais ou diário de
// pedidos ("pedido do utilizador", "caso real", etc.) — é assim que um
// nome ou cifra real se infiltra num comentário (aconteceu em dez/2026:
// um nome e uma cifra reais acabaram em app/tests e app/style.css).
//
// No núcleo (parsers/engine/storage/export) estes padrões nunca deviam
// aparecer — são áreas de lógica pura, qualquer ocorrência falha sempre.
//
// Fora do núcleo (tests/data/ui/style.css) este tipo de comentário É a
// convenção aceite de histórico de desenvolvimento do projeto — por
// isso aqui compara-se contra uma lista de exceções já revista
// (scripts/excecoes-comentarios.json, uma entrada por ficheiro+linha
// exacta): uma ocorrência já na lista passa; uma ocorrência NOVA (linha
// que não está lá) falha a CI, obrigando a rever à mão se há um nome ou
// cifra real antes de a aprovar (adicionando-a ao ficheiro de exceções).
const PADROES_DIARIO = [
  /tal[õo]es reais/i, /declaraç[ãa]o real/i, /caso real/i,
  /pedido do utilizador/i, /bug reportado/i, /documentos reais/i,
];
const AREAS_NUCLEO = ["app/parsers", "app/engine", "app/storage", "app/export"];
const AREAS_HISTORICO = ["app/tests", "app/data", "app/ui"];
const FICHEIROS_HISTORICO = ["app/style.css"];

for (const area of AREAS_NUCLEO) {
  for (const ficheiro of listarFicheiros(join(RAIZ, area))) {
    const fonte = readFileSync(ficheiro, "utf8");
    for (const padrao of PADROES_DIARIO) {
      if (padrao.test(fonte)) falhar(`comentários: referência não genérica em ${relative(RAIZ, ficheiro)} (${padrao.source})`);
    }
  }
}

const ficheiroExcecoes = join(RAIZ, "scripts/excecoes-comentarios.json");
const excecoes = existsSync(ficheiroExcecoes) ? JSON.parse(readFileSync(ficheiroExcecoes, "utf8")) : [];
const excecoesPorChave = new Map(excecoes.map((e) => [`${e.ficheiro}\u0000${e.linha.trim()}`, e]));
const excecoesUsadas = new Set();

function verificarComExcecoes(ficheiroAbs) {
  if (!existsSync(ficheiroAbs)) return;
  const rel = relative(RAIZ, ficheiroAbs);
  const linhas = readFileSync(ficheiroAbs, "utf8").split("\n");
  linhas.forEach((linha, i) => {
    for (const padrao of PADROES_DIARIO) {
      if (!padrao.test(linha)) continue;
      const chave = `${rel}\u0000${linha.trim()}`;
      if (excecoesPorChave.has(chave)) {
        excecoesUsadas.add(chave);
      } else {
        falhar(
          `comentários: referência NOVA e não revista em ${rel}:${i + 1} (${padrao.source}) — ` +
          `confirme que não há nome/cifra real e, se for genérica, aprove acrescentando-a a scripts/excecoes-comentarios.json`
        );
      }
    }
  });
}

for (const area of AREAS_HISTORICO) {
  for (const ficheiro of listarFicheiros(join(RAIZ, area))) verificarComExcecoes(ficheiro);
}
for (const nome of FICHEIROS_HISTORICO) verificarComExcecoes(join(RAIZ, nome));

if (excecoesUsadas.size < excecoesPorChave.size) {
  const obsoletas = excecoesPorChave.size - excecoesUsadas.size;
  console.warn(`Aviso: ${obsoletas} exceção(ões) em excecoes-comentarios.json já não correspondem a nenhuma linha atual — pode limpá-las.`);
}

if (problemas.length) {
  console.error(`Verificação FALHOU (${problemas.length} problema(s)):`);
  for (const p of problemas) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("Verificação OK: sintaxe, vendor, precache, versões, CDN e segredos.");
