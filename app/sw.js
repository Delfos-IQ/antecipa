// sw.js — Antecipa service worker
// Estratégia: network-first com timeout para os assets da própria app —
// tenta a rede primeiro (para nunca ficar preso numa versão antiga) e
// cai para a cache quando está offline ou a rede demora demasiado.
// Só respostas OK de uma lista branca de caminhos são cacheadas; o
// fallback para index.html aplica-se apenas a navegações, nunca a
// módulos JS (servir HTML onde se espera JS parte o arranque).
// Na ativação apagam-se apenas cachés desta app (prefixo antecipa-):
// a CacheStorage é por origem, partilhada com outras apps do mesmo
// domínio, e não se deve tocar nas cachés alheias.
// A lista de precache é verificada em CI contra o grafo real de imports
// e os ficheiros vendor (scripts/verificar.mjs).

const CACHE_NAME = "antecipa-v2.84";
const TIMEOUT_REDE_MS = 3000;

const ASSETS_ESTATICOS = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json",
  "./app.js",
  "./data/i18n.js",
  "./data/legislacao-2026.js",
  "./data/versao.js",
  "./engine/calculo-irs.js",
  "./engine/deducoes/ascendentes.js",
  "./engine/deducoes/deficiencia.js",
  "./engine/deducoes/dependentes.js",
  "./engine/deducoes/despesas-gerais.js",
  "./engine/deducoes/donativos.js",
  "./engine/deducoes/educacao.js",
  "./engine/deducoes/elegibilidade.js",
  "./engine/deducoes/exigencia-fatura.js",
  "./engine/deducoes/habitacao.js",
  "./engine/deducoes/lares.js",
  "./engine/deducoes/limite-agregado.js",
  "./engine/deducoes/pensoes-alimentos.js",
  "./engine/deducoes/ppr.js",
  "./engine/deducoes/saude.js",
  "./engine/deducoes/trabalho-domestico.js",
  "./engine/idade.js",
  "./engine/numero.js",
  "./engine/projecao.js",
  "./engine/quociente.js",
  "./export/pdf-export.js",
  "./integracoes/atlascore.js",
  "./parsers/parser-recibo-verde.js",
  "./parsers/parser-talao.js",
  "./parsers/pdf-text.js",
  "../assets/seguranca-frame.js",
  "./storage/db.js",
  "./storage/validacao-backup.js",
  "./ui/components/confirmacao.js",
  "./ui/components/symbol.js",
  "./ui/onboarding.js",
  "./ui/utils/escape-html.js",
  "./ui/utils/validacao.js",
  "./ui/ventana-13.js",
  "./ui/ventana-14.js",
  "./ui/ventana-deducoes.js",
  "./ui/ventana-perfil.js",
  "./ui/ventanas-mensais.js",
  "./vendor/jspdf-4.2.1/jspdf.umd.min.js",
  "./vendor/pdfjs-6.5.438/pdf.min.mjs",
  "./vendor/pdfjs-6.5.438/pdf.worker.min.mjs",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitDingbats.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitFixed.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitFixedBold.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitFixedBoldItalic.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitFixedItalic.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitSerif.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitSerifBold.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitSerifBoldItalic.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitSerifItalic.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/FoxitSymbol.pfb",
  "./vendor/pdfjs-6.5.438/standard_fonts/LiberationSans-Bold.ttf",
  "./vendor/pdfjs-6.5.438/standard_fonts/LiberationSans-BoldItalic.ttf",
  "./vendor/pdfjs-6.5.438/standard_fonts/LiberationSans-Italic.ttf",
  "./vendor/pdfjs-6.5.438/standard_fonts/LiberationSans-Regular.ttf",
  "../assets/mark-badge.png",
  "../assets/mark.png",
  "../assets/tema.js",
  "../assets/tema-early.js",
  "../icons/icon-192.png",
  "../icons/icon-512.png",
];

const CAMINHOS_PERMITIDOS = new Set(
  ASSETS_ESTATICOS.map((caminho) => new URL(caminho, self.location.href).pathname)
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_ESTATICOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(
          chaves
            .filter((c) => c.startsWith("antecipa-") && c !== CACHE_NAME)
            .map((c) => caches.delete(c))
        )
      )
      .then(() => self.clients.claim())
  );
});

function fetchComTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const temporizador = setTimeout(() => reject(new Error("timeout")), timeoutMs);
    fetch(request).then(
      (resposta) => { clearTimeout(temporizador); resolve(resposta); },
      (erro) => { clearTimeout(temporizador); reject(erro); }
    );
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Cross-origin: nunca cachear nem servir da cache desta app.
  if (url.origin !== self.location.origin) return;
  // Fora da lista branca: rede normal, sem tocar na cache.
  if (!CAMINHOS_PERMITIDOS.has(url.pathname) && request.mode !== "navigate") return;

  const ehNavegacao = request.mode === "navigate";
  event.respondWith(
    fetchComTimeout(request, TIMEOUT_REDE_MS)
      .then((response) => {
        if (response.ok && CAMINHOS_PERMITIDOS.has(url.pathname)) {
          const clone = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          );
        }
        return response;
      })
      .catch(async () => {
        const emCache = await caches.match(request, { ignoreSearch: true });
        if (emCache) return emCache;
        if (ehNavegacao) {
          const shell = await caches.match("./index.html");
          if (shell) return shell;
        }
        return new Response("Sem ligação e sem cópia local deste recurso.", {
          status: 504,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })
  );
});
