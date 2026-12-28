// parsers/parser-talao.js
// Parser de talão de vencimento. Formato de referência: rubricas
// numeradas tipo "101-001", cada uma com descrição, data e um ou dois
// valores. Trabalha sobre o texto reconstruído em ordem de leitura por
// parsers/pdf-text.js, que separa tabelas lado a lado (Abonos/Descontos)
// em linhas independentes e marca as da coluna direita com "»".
//
// O que a app extrai é um conjunto de agregados — bruto, IRS retido,
// Segurança Social, quotização sindical, ADSE e líquido. A ADSE é
// contribuição obrigatória para um subsistema legal de saúde e soma-se
// à Segurança Social para a dedução específica de Categoria A
// (art.º 25º/1-2 CIRS). A quotização para uma ordem profissional é
// diferente: não vem do talão mensal, é um campo manual em Perfil
// (`pessoas[i].quotizacaoOrdemProfissionalAnual`) que eleva o teto da
// dedução específica (art.º 25º/4 CIRS). A quotização sindical ativa a
// majoração do art.º 25º/1-c CIRS.
//
// Os totais impressos no documento têm prioridade sobre a soma das
// linhas, mas divergências entre ambos geram aviso e baixam a confiança
// (ver parsearTalao). `correcoes` é o mapa de classificações aprendidas
// por entidade, sobreposto à classificação automática por regex.
//
// O resultado nunca é gravado diretamente: passa sempre pelo ecrã de
// confirmação editável antes de persistir.

import { MARCADOR_COLUNA_DIREITA } from "./pdf-text.js";

export const LIMITE_TEXTO_PARSER = 1_000_000;
const LIMITE_LINHAS = 20_000;
const LIMITE_COMPRIMENTO_LINHA = 500;
const LIMITE_RUBRICAS = 2_000;
const LIMITE_VALOR = 10_000_000;

// Remove caracteres de controlo e de direção bidirecional de texto livre
// vindo do documento, para não confundir a leitura na confirmação.
export function sanearTextoDocumento(texto, maximo = 200) {
  return String(texto ?? "")
    // Remove caracteres de controlo e bidi de texto não confiável (ver comentário acima).
    // eslint-disable-next-line no-control-regex -- intencional, ver comentário acima
    .replace(/[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .slice(0, maximo)
    .trim();
}

// Uma linha de rubrica, já reconstruída em ordem de leitura, tem a forma:
//   [»]CÓD SUBCÓD DESCRIÇÃO... DD/MM [a)] NÚM [NÚM [NÚM]]
// Cada NÚM pode vir com um "-" à frente: acontece em linhas de
// regularização/correção, quando a entidade corrige um mês anterior.
// Sem o "-?" na regex, essas linhas não batiam e eram descartadas em
// silêncio, inflacionando os descontos e reduzindo o líquido.
const REGEX_LINHA_RUBRICA =
  /^(»)?\s*(\d{3})[\s-]?(\d{3})\s+(.+?)\s+(\d{2}\/\d{2})\s*(?:[a-z]\)\s*)?((?:-?[\d.]+,\d{2}\s*){1,3})$/;

const CATEGORIAS_DESCONTO = ["irs", "ss", "sindicato", "adse", "outros"];

const PADROES_DESCONTO = [
  ["irs", /IRS|IMPOSTO SOBRE O RENDIMENTO/i],
  ["ss", /SEGURAN[ÇC]A SOCIAL|SS\b|S\.S\./i],
  ["sindicato", /\bSIND[A-ZÀ-Ú.]*|QUOTIZA[ÇC][ÃA]O SINDICAL/i],
  ["adse", /\bADSE\b/i],
];

const MESES_PT = {
  janeiro: 1, fevereiro: 2, março: 3, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
};

function paraNumero(valorTexto) {
  if (!valorTexto) return null;
  const texto = String(valorTexto).trim().slice(0, 30);
  const limpo = texto.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(limpo);
  return Number.isFinite(n) && Math.abs(n) <= LIMITE_VALOR ? n : null;
}

// Todos os valores distintos que uma etiqueta crítica apresenta no
// documento. Mais do que um valor distinto = possível texto duplicado/
// escondido a tentar ganhar ao valor visível: avisa-se na confirmação.
function valoresDistintos(texto, regex) {
  const valores = new Set();
  for (const m of texto.matchAll(regex)) valores.add(m[1]);
  return [...valores];
}

function arredondar(n) {
  return Math.round(n * 100) / 100;
}

// Chave estável para uma descrição de rubrica — usada para aprender/aplicar
// correções por entidade empregadora. Remove parênteses (ex.: "(1%)", que
// muda de mês para mês) e dígitos/pontuação, para que a mesma rubrica
// continue a corresponder mesmo com um valor percentual diferente.
export function chaveDescricao(descricao) {
  return String(descricao ?? "")
    .slice(0, 200)
    .replace(/\([^)]*\)/g, "")
    .replace(/[0-9.,%]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function classificarDesconto(descricao, correcoes) {
  const correcao = correcoes?.[chaveDescricao(descricao)];
  if (correcao && CATEGORIAS_DESCONTO.includes(correcao)) return correcao;
  for (const [categoria, regex] of PADROES_DESCONTO) {
    if (regex.test(descricao)) return categoria;
  }
  return "outros";
}

function extrairMetadados(texto) {
  const nome =
    texto.match(/\bNome\s+([^\n]{3,60}?)(?:\s{2,}[A-ZÀ-Ú][a-zà-ú]|\n|$)/)?.[1]?.trim() ??
    texto.match(/\bNome\s+([^\n]{3,60})/)?.[1]?.trim() ??
    null;
  const nif =
    texto.match(/N[rú°.]*\.?\s*Contribuinte\s+(\d{9})/i)?.[1] ??
    texto.match(/\bNIF\s*[:\s]\s*(\d{9})/i)?.[1] ??
    null;
  const categoriaProfissional = texto.match(/\bCategoria\s+([^\n]{3,50})/i)?.[1]?.trim() ?? null;
  const relativoA = texto.match(/Relativo a\s+(\d{4})\s*\/\s*([A-Za-zà-ú]+)/i);
  const taxaIrsMensal = texto.match(/Taxa\s*IRS\s*Mensal\s+([\d.,]+)/i)?.[1] ?? null;
  const situacaoFamiliar = texto.match(/SITUA[ÇC][ÃA]O\s*:\s*([A-Za-zà-ú]+)/i)?.[1]?.trim() ?? null;

  const mesNome = relativoA ? relativoA[2].toLowerCase() : null;
  const mes = mesNome ? MESES_PT[mesNome] ?? null : null;

  return {
    nome: nome ? sanearTextoDocumento(nome, 120) : null,
    nif,
    categoriaProfissional: categoriaProfissional ? sanearTextoDocumento(categoriaProfissional, 80) : null,
    mes,
    ano: relativoA ? Number(relativoA[1]) : null,
    taxaIrsMensal: taxaIrsMensal ? paraNumero(taxaIrsMensal) / 100 : null,
    situacaoFamiliarDeclarada: situacaoFamiliar ? sanearTextoDocumento(situacaoFamiliar, 40) : null,
  };
}

function extrairTotais(texto) {
  const iliquido = paraNumero(texto.match(/Total\s*Il[íi]quido\s+([\d.,]+)/i)?.[1]);
  const descontos = paraNumero(texto.match(/Total\s*Descontos\s+([\d.,]+)/i)?.[1]);
  const liquido = paraNumero(texto.match(/Total\s*L[íi]quido\s+([\d.,]+)/i)?.[1]);
  return { iliquido, descontos, liquido };
}

function parsearLinhaRubrica(linha, correcoes) {
  const match = linha.match(REGEX_LINHA_RUBRICA);
  if (!match) return null;
  const [, marcador, , , descricaoBruta, , numerosTexto] = match;
  const descricao = descricaoBruta.trim();
  const numeros = numerosTexto
    .trim()
    .split(/\s+/)
    .map(paraNumero)
    .filter((n) => n !== null);
  if (numeros.length < 2) return null;

  const ehDesconto = marcador === MARCADOR_COLUNA_DIREITA;
  const valorComRedu = numeros[numeros.length - 1];

  if (!ehDesconto) {
    return { descricao, tipo: "abono", valorComRedu };
  }
  return { descricao, tipo: "desconto", valorComRedu, categoriaClassificada: classificarDesconto(descricao, correcoes) };
}

// Reduz as rubricas individuais aos números que a app usa: um total por
// categoria de desconto, mais bruto/líquido. Os totais impressos no
// documento (quando existem) têm prioridade sobre a soma das linhas.
function calcularResumo(rubricas, totais) {
  const somaAbonos = rubricas.filter((r) => r.tipo === "abono").reduce((s, r) => s + r.valorComRedu, 0);
  const somaPorCategoria = Object.fromEntries(CATEGORIAS_DESCONTO.map((c) => [c, 0]));
  for (const r of rubricas) {
    if (r.tipo === "desconto") somaPorCategoria[r.categoriaClassificada] += r.valorComRedu;
  }

  const bruto = totais.iliquido ?? (rubricas.length ? arredondar(somaAbonos) : null);
  const irsRetido = arredondar(somaPorCategoria.irs);
  const segurancaSocial = arredondar(somaPorCategoria.ss);
  const sindicato = arredondar(somaPorCategoria.sindicato);
  const adse = arredondar(somaPorCategoria.adse);
  const somaClassificados = irsRetido + segurancaSocial + sindicato + adse;
  const descontosTotal =
    totais.descontos ?? (rubricas.length ? arredondar(somaClassificados + somaPorCategoria.outros) : null);
  const outrosDescontos =
    descontosTotal !== null ? arredondar(Math.max(descontosTotal - somaClassificados, 0)) : arredondar(somaPorCategoria.outros);
  const liquido =
    totais.liquido ?? (bruto !== null && descontosTotal !== null ? arredondar(bruto - descontosTotal) : null);

  return { bruto, irsRetido, segurancaSocial, sindicato, adse, outrosDescontos, liquido };
}

/**
 * @param {string} texto - texto extraído do PDF (parsers/pdf-text.js)
 * @param {Object} [correcoes] - mapa chaveDescricao(descrição) → categoria, aprendido para esta entidade
 * @returns {{metadados: Object, resumo: Object, linhasDesconto: Array, confianca: "alta"|"media"|"baixa"}}
 */
export function parsearTalao(textoBruto, correcoes = {}) {
  const avisos = [];
  let texto = typeof textoBruto === "string" ? textoBruto : "";
  if (texto.length > LIMITE_TEXTO_PARSER) {
    texto = texto.slice(0, LIMITE_TEXTO_PARSER);
    avisos.push("Documento com texto a mais: leitura truncada. Confira os valores contra o documento.");
  }
  const metadados = extrairMetadados(texto);
  const totais = extrairTotais(texto);

  // Etiquetas críticas duplicadas com valores distintos: o primeiro
  // valor continua a ser o usado, mas a discrepância fica visível.
  for (const [rotulo, regex] of [
    ["Total Ilíquido", /Total\s*Il[íi]quido\s+([\d.,]+)/gi],
    ["Total Descontos", /Total\s*Descontos\s+([\d.,]+)/gi],
    ["Total Líquido", /Total\s*L[íi]quido\s+([\d.,]+)/gi],
    ["NIF", /\bNIF\s*[:\s]\s*(\d{9})/gi],
  ]) {
    const distintos = valoresDistintos(texto, regex);
    if (distintos.length > 1) {
      avisos.push(`O documento apresenta valores diferentes para "${rotulo}". Confira qual é o correto na pré-visualização.`);
    }
  }

  const rubricas = [];
  const linhas = texto.split("\n").slice(0, LIMITE_LINHAS);
  for (const linha of linhas) {
    if (linha.length > LIMITE_COMPRIMENTO_LINHA) continue;
    const rubrica = parsearLinhaRubrica(linha, correcoes);
    if (rubrica) rubricas.push(rubrica);
    if (rubricas.length >= LIMITE_RUBRICAS) break;
  }
  for (const r of rubricas) r.descricao = sanearTextoDocumento(r.descricao, 200);

  const resumo = calcularResumo(rubricas, totais);
  const linhasDesconto = rubricas.filter((r) => r.tipo === "desconto");

  // Totais impressos contra a soma das linhas lidas: divergência além
  // de cêntimos baixa a confiança e fica registada para a confirmação.
  const somaAbonosLinhas = arredondar(
    rubricas.filter((r) => r.tipo === "abono").reduce((soma, r) => soma + r.valorComRedu, 0)
  );
  const somaDescontosLinhas = arredondar(linhasDesconto.reduce((soma, r) => soma + r.valorComRedu, 0));
  const somasLinhas = { abonos: somaAbonosLinhas, descontos: somaDescontosLinhas };
  let discrepanciaTotais = false;
  if (totais.iliquido !== null && rubricas.length && Math.abs(totais.iliquido - somaAbonosLinhas) > 0.02) {
    discrepanciaTotais = true;
    avisos.push("O Total Ilíquido do documento não bate com a soma das linhas de abono lidas. Confira os valores.");
  }
  if (totais.descontos !== null && linhasDesconto.length && Math.abs(totais.descontos - somaDescontosLinhas) > 0.02) {
    discrepanciaTotais = true;
    avisos.push("O Total Descontos do documento não bate com a soma das linhas de desconto lidas. Confira os valores.");
  }
  if (metadados.mes === null || metadados.ano === null) {
    avisos.push("Não foi possível ler o mês/ano do documento: confirme que está a carregá-lo no mês certo.");
  }

  const somaDescontos = arredondar(
    resumo.irsRetido + resumo.segurancaSocial + resumo.sindicato + resumo.adse + resumo.outrosDescontos
  );
  const bateCerto =
    resumo.bruto !== null && resumo.liquido !== null && Math.abs(resumo.bruto - somaDescontos - resumo.liquido) < 0.02;

  let confianca;
  if (totais.iliquido !== null && totais.descontos !== null && totais.liquido !== null && bateCerto && !discrepanciaTotais) {
    confianca = "alta";
  } else if (resumo.bruto !== null && resumo.liquido !== null) {
    confianca = "media";
  } else {
    confianca = "baixa";
  }

  return { metadados, resumo, linhasDesconto, confianca, avisos, totais, somasLinhas };
}
