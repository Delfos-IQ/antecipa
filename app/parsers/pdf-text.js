// parsers/pdf-text.js
// Extração de texto de um PDF com pdf.js autoalojado (app/vendor/), sem
// CDN. A abertura de documentos é unificada aqui — `abrirDocumentoPdf` —
// para que extração e pré-visualização usem sempre as mesmas opções
// defensivas e os mesmos limites de recursos. Quem abre um documento é
// responsável por o fechar com `await fecharDocumentoPdf(pdf)` (ou
// `await pdf.fechar()`) ao terminar.

export const PDFJS_VERSAO = "6.5.438";
export const LIMITE_PDF_BYTES = 10 * 1024 * 1024;
export const LIMITE_PDF_PAGINAS = 20;
export const LIMITE_PDF_ITEMS = 50_000;
export const LIMITE_PDF_TEXTO = 1_000_000;
export const LIMITE_CANVAS_PIXELS = 16_000_000;
export const LIMITE_CANVAS_DIMENSAO = 8192;
export const TIMEOUT_PDF_MS = 30_000;

const URL_PDFJS = new URL(`../vendor/pdfjs-${PDFJS_VERSAO}/pdf.min.mjs`, import.meta.url);
const URL_WORKER = new URL(`../vendor/pdfjs-${PDFJS_VERSAO}/pdf.worker.min.mjs`, import.meta.url);
const URL_FONTES_PADRAO = new URL(`../vendor/pdfjs-${PDFJS_VERSAO}/standard_fonts/`, import.meta.url);

let pdfjsLibPromise = null;
// Carrega o pdf.js local uma única vez. Se a carga falhar, a promessa não
// fica cacheada: uma nova tentativa volta a tentar.
export function carregarPdfJs() {
  if (!pdfjsLibPromise) {
    // URL_PDFJS é uma constante interna (new URL(..., import.meta.url) com
    // versão fixa do package.json), nunca entrada do utilizador; a regra
    // não consegue seguir o valor através de um objeto URL.
    // eslint-disable-next-line no-unsanitized/method -- intencional, ver comentário acima
    pdfjsLibPromise = import(URL_PDFJS.href)
      .then((mod) => {
        mod.GlobalWorkerOptions.workerSrc = URL_WORKER.href;
        return mod;
      })
      .catch((erro) => {
        pdfjsLibPromise = null;
        throw erro;
      });
  }
  return pdfjsLibPromise;
}

function paraUint8Array(dados) {
  if (dados instanceof Uint8Array) return dados;
  if (dados instanceof ArrayBuffer) return new Uint8Array(dados);
  if (ArrayBuffer.isView(dados)) return new Uint8Array(dados.buffer, dados.byteOffset, dados.byteLength);
  return null;
}

// Um PDF válido tem "%PDF-" no início (a especificação tolera algum
// lixo antes do cabeçalho; aceita-se dentro dos primeiros 1024 bytes).
export function validarCabecalhoPdf(dados) {
  const bytes = paraUint8Array(dados);
  if (!bytes || bytes.byteLength === 0) return false;
  const limite = Math.min(bytes.byteLength - 4, 1024);
  for (let i = 0; i < limite; i++) {
    if (
      bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

export function validarTamanhoPdf(dados) {
  const bytes = paraUint8Array(dados);
  if (!bytes) throw new Error("Ficheiro inválido: não foi possível ler os dados do PDF.");
  if (bytes.byteLength > LIMITE_PDF_BYTES) {
    throw new Error(
      `Este PDF é demasiado grande (${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB; limite ${LIMITE_PDF_BYTES / 1024 / 1024} MB) para ser um talão/recibo.`
    );
  }
  if (!validarCabecalhoPdf(bytes)) {
    throw new Error("Este ficheiro não parece ser um PDF válido.");
  }
  return bytes;
}

/**
 * Escala segura para desenhar uma página num canvas: nunca excede o
 * limite de píxeis nem a dimensão máxima, por maior que seja a página
 * ou o zoom pedido. A pré-visualização deve usar esta função em vez de
 * multiplicar viewport × devicePixelRatio × zoom sem teto.
 */
export function escalaSeguraCanvas({ larguraPagina, alturaPagina, escalaDesejada, limitePixels = LIMITE_CANVAS_PIXELS } = {}) {
  const largura = Number(larguraPagina);
  const altura = Number(alturaPagina);
  const desejada = Number(escalaDesejada);
  if (!Number.isFinite(largura) || !Number.isFinite(altura) || largura <= 0 || altura <= 0) return 1;
  let escala = Number.isFinite(desejada) && desejada > 0 ? desejada : 1;
  const pixels = largura * altura * escala * escala;
  if (pixels > limitePixels) escala *= Math.sqrt(limitePixels / pixels);
  escala = Math.min(escala, LIMITE_CANVAS_DIMENSAO / largura, LIMITE_CANVAS_DIMENSAO / altura);
  return Math.max(escala, 0.01);
}

const tarefasPorDocumento = new WeakMap();

/** Fecha um documento aberto com abrirDocumentoPdf (liberta o worker). */
export async function fecharDocumentoPdf(pdf) {
  const tarefa = tarefasPorDocumento.get(pdf);
  tarefasPorDocumento.delete(pdf);
  try { await pdf?.cleanup?.(); } catch { /* já fechado */ }
  try { await tarefa?.destroy?.(); } catch { /* já fechado */ }
}

/**
 * Abre um PDF com opções defensivas e limites. Devolve o
 * PDFDocumentProxy; o chamador deve fechá-lo com fecharDocumentoPdf().
 * Rejeita com mensagem clara se o ficheiro for grande demais, não for
 * PDF, tiver páginas a mais ou demorar demasiado a abrir.
 */
export async function abrirDocumentoPdf(dados, { timeoutMs = TIMEOUT_PDF_MS } = {}) {
  const bytes = validarTamanhoPdf(dados);
  const pdfjsLib = await carregarPdfJs();
  // Cópia: o pdf.js transfere o buffer para o worker; assim o buffer do
  // chamador continua utilizável (ex.: pré-visualização a seguir).
  const copia = new Uint8Array(bytes);
  const tarefa = pdfjsLib.getDocument({
    data: copia,
    // Defesa em profundidade contra PDFs maliciosos: sem avaliação de
    // expressões, sem scripting incorporado, sem XFA. Versões recentes
    // do pdf.js ignoram opções que já não existem.
    isEvalSupported: false,
    enableScripting: false,
    enableXfa: false,
    standardFontDataUrl: URL_FONTES_PADRAO.href,
    useSystemFonts: true,
    verbosity: 0,
  });
  let temporizador = null;
  try {
    const pdf = await Promise.race([
      tarefa.promise,
      new Promise((_, reject) => {
        temporizador = setTimeout(() => {
          tarefa.destroy().catch(() => {});
          reject(new Error("O PDF demorou demasiado a abrir e foi interrompido."));
        }, timeoutMs);
      }),
    ]);
    if (pdf.numPages > LIMITE_PDF_PAGINAS) {
      const paginas = pdf.numPages;
      await tarefa.destroy().catch(() => {});
      throw new Error(
        `Este PDF tem ${paginas} páginas (limite ${LIMITE_PDF_PAGINAS}) — não parece ser um talão/recibo.`
      );
    }
    tarefasPorDocumento.set(pdf, tarefa);
    // Atalho para quem prefere fechar a partir do próprio documento.
    try { pdf.fechar = () => fecharDocumentoPdf(pdf); } catch { /* proxy selado */ }
    return pdf;
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}

// Pares de cabeçalhos de tabelas lado a lado conhecidos. Um talão de
// vencimento português típico desenha "Abonos" e "Descontos" como duas
// tabelas na mesma linha visual — o texto extraído segue a ordem interna
// do stream de desenho, não a ordem de leitura. Quando os dois rótulos
// aparecem na mesma página, a posição x do segundo separa cada linha da
// zona da tabela em duas linhas independentes, uma por tabela.
const PARES_TABELA_DUPLA = [["Abonos", "Descontos"]];

// Marcador de linha pertencente à "coluna direita" de um par de tabelas
// (ex.: Descontos). Os parsers usam-no para saber a que tabela pertence
// cada linha sem voltarem a olhar para coordenadas.
export const MARCADOR_COLUNA_DIREITA = "»";

// Agrupa itens por linha visual em tempo O(n log n): ordenados por y
// descendente, cada item só pode pertencer à última linha criada (as
// anteriores estão todas acima da tolerância).
export function agruparPorLinha(items, tolY = 2.5) {
  const ordenado = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const linhas = [];
  for (const it of ordenado) {
    const ultima = linhas[linhas.length - 1];
    if (ultima && Math.abs(ultima.y - it.y) <= tolY) {
      ultima.items.push(it);
    } else {
      linhas.push({ y: it.y, items: [it] });
    }
  }
  for (const linha of linhas) linha.items.sort((a, b) => a.x - b.x);
  return linhas;
}

export function reconstruirTextoPagina(items) {
  const linhas = agruparPorLinha(items);

  let splitX = null;
  let splitYMax = null;
  let splitYMin = 0;
  for (const [rotuloEsq, rotuloDir] of PARES_TABELA_DUPLA) {
    const hdrEsq = items.find((i) => i.str.trim() === rotuloEsq);
    const hdrDir = items.find((i) => i.str.trim() === rotuloDir);
    if (hdrEsq && hdrDir) {
      // Pequeno recuo: o rótulo do cabeçalho fica tipicamente um pouco
      // mais à direita do que o início real da coluna de dados.
      splitX = hdrDir.x - 10;
      splitYMax = Math.max(hdrEsq.y, hdrDir.y) + 2.5;
      // A zona de tabela termina na primeira linha "Total ..." abaixo do
      // cabeçalho — a partir daí o layout volta a ser um único bloco.
      const totalItem = items.find((i) => i.y < splitYMax && /^Total\b/.test(i.str.trim()));
      if (totalItem) splitYMin = totalItem.y - 1;
      break;
    }
  }

  const linhasTexto = [];
  for (const linha of linhas) {
    const dentroDaTabela = splitX !== null && linha.y < splitYMax && linha.y >= splitYMin;
    if (dentroDaTabela) {
      const esquerda = linha.items.filter((i) => i.x < splitX);
      const direita = linha.items.filter((i) => i.x >= splitX);
      if (esquerda.length) linhasTexto.push(esquerda.map((i) => i.str).join(" "));
      if (direita.length) linhasTexto.push(MARCADOR_COLUNA_DIREITA + direita.map((i) => i.str).join(" "));
    } else {
      linhasTexto.push(linha.items.map((i) => i.str).join(" "));
    }
  }
  return linhasTexto.join("\n");
}

// Extrai texto de um documento já aberto (partilhado com a
// pré-visualização), com limites de itens/texto e descarte de texto
// invisível provável (tamanho ~0 ou fora da página), que é um vetor
// clássico de envenenamento semântico: valores escondidos que o
// utilizador não vê na pré-visualização mas o parser leria.
export async function extrairTextoDeDocumento(pdf) {
  const paginas = [];
  const avisos = [];
  let totalItens = 0;
  let itensIgnorados = 0;
  let totalCaracteres = 0;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    try {
      const viewport = page.getViewport({ scale: 1 });
      const conteudo = await page.getTextContent();
      totalItens += conteudo.items.length;
      if (totalItens > LIMITE_PDF_ITEMS) {
        throw new Error("Este PDF tem texto a mais para ser um talão/recibo e foi interrompido.");
      }
      const items = [];
      for (const item of conteudo.items) {
        if (typeof item.str !== "string" || item.str.trim() === "") continue;
        const x = item.transform?.[4];
        const y = item.transform?.[5];
        const tamanhoFonte = Math.hypot(item.transform?.[2] ?? 0, item.transform?.[3] ?? 0);
        const foraDaPagina =
          !Number.isFinite(x) || !Number.isFinite(y) ||
          x < -50 || y < -50 || x > viewport.width + 50 || y > viewport.height + 50;
        if (foraDaPagina || tamanhoFonte < 0.5) {
          itensIgnorados++;
          continue;
        }
        items.push({ str: item.str, x, y });
      }
      const textoPagina = reconstruirTextoPagina(items);
      totalCaracteres += textoPagina.length;
      if (totalCaracteres > LIMITE_PDF_TEXTO) {
        throw new Error("Este PDF tem texto a mais para ser um talão/recibo e foi interrompido.");
      }
      paginas.push(textoPagina);
    } finally {
      page.cleanup?.();
    }
  }
  if (itensIgnorados > 0) {
    avisos.push(
      `Foram ignorados ${itensIgnorados} fragmento(s) de texto invisível ou fora da página. Confira os valores contra o documento.`
    );
  }
  return { texto: paginas.join("\n"), paginas: pdf.numPages, itens: totalItens, itensIgnorados, avisos };
}

// Devolve o texto do PDF reconstruído em ordem de leitura visual.
// Abre e fecha o documento internamente.
export async function extrairTextoPdf(arrayBuffer) {
  const { texto } = await extrairTextoPdfComDetalhes(arrayBuffer);
  return texto;
}

export async function extrairTextoPdfComDetalhes(arrayBuffer) {
  const pdf = await abrirDocumentoPdf(arrayBuffer);
  try {
    return await extrairTextoDeDocumento(pdf);
  } finally {
    await fecharDocumentoPdf(pdf);
  }
}

export async function ficheiroParaArrayBuffer(file) {
  if (file && typeof file.size === "number" && file.size > LIMITE_PDF_BYTES) {
    throw new Error(`Este PDF é demasiado grande (limite ${LIMITE_PDF_BYTES / 1024 / 1024} MB) para ser um talão/recibo.`);
  }
  return file.arrayBuffer();
}
