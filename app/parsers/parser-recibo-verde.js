// parsers/parser-recibo-verde.js
// Parser de recibo verde. Extrai valor bruto, retenção na fonte (se
// houver), NIF do emissor, data e descrição do serviço, com avisos
// quando etiquetas críticas aparecem duplicadas com valores distintos
// ou quando retenção/taxa/valor não batem entre si.

import { LIMITE_TEXTO_PARSER, sanearTextoDocumento } from "./parser-talao.js";

const LIMITE_VALOR = 10_000_000;

function paraNumero(valorTexto) {
  if (!valorTexto) return null;
  const limpo = String(valorTexto).trim().slice(0, 30).replace(/\./g, "").replace(",", ".");
  const n = parseFloat(limpo);
  return Number.isFinite(n) && Math.abs(n) <= LIMITE_VALOR ? n : null;
}

function valoresDistintos(texto, regex) {
  const valores = new Set();
  for (const m of texto.matchAll(regex)) valores.add(m[1]);
  return [...valores];
}

export function parsearReciboVerde(textoBruto) {
  const avisos = [];
  let texto = typeof textoBruto === "string" ? textoBruto : "";
  if (texto.length > LIMITE_TEXTO_PARSER) {
    texto = texto.slice(0, LIMITE_TEXTO_PARSER);
    avisos.push("Documento com texto a mais: leitura truncada. Confira os valores contra o documento.");
  }

  for (const [rotulo, regex] of [
    ["valor", /(?:Valor|Total)\s*(?:Bruto|Ilíquido)?[:\s]+([\d.,]+)\s*€?/gi],
    // A taxa ("Taxa de Retenção: 25%") não é a retenção em euros.
    ["retenção", /(?<!Taxa\s+de\s*)Reten[çc][ãa]o(?:\s*na\s*Fonte)?[:\s]+([\d.,]+)\s*€?(?!\s*%)/gi],
    ["NIF", /NIF(?:\s*(?:do\s*)?(?:Emitente|Prestador))?[:\s]+(\d{9})/gi],
    ["data", /Data(?:\s*de\s*Emiss[ãa]o)?[:\s]+(\d{2}[\/\-]\d{2}[\/\-]\d{4})/gi],
  ]) {
    if (valoresDistintos(texto, regex).length > 1) {
      avisos.push(`O documento apresenta valores diferentes para "${rotulo}". Confira qual é o correto na pré-visualização.`);
    }
  }

  const valorBruto = paraNumero(texto.match(/(?:Valor|Total)\s*(?:Bruto|Ilíquido)?[:\s]+([\d.,]+)\s*€?/i)?.[1]);
  const retencao = paraNumero(texto.match(/(?<!Taxa\s+de\s*)Reten[çc][ãa]o(?:\s*na\s*Fonte)?[:\s]+([\d.,]+)\s*€?(?!\s*%)/i)?.[1]);
  const taxaRetencao = paraNumero(texto.match(/Taxa\s*de\s*Reten[çc][ãa]o[:\s]+([\d.,]+)\s*%/i)?.[1]);
  const nifEmitente = texto.match(/NIF(?:\s*(?:do\s*)?(?:Emitente|Prestador))?[:\s]+(\d{9})/i)?.[1] ?? null;
  const data = texto.match(/Data(?:\s*de\s*Emiss[ãa]o)?[:\s]+(\d{2}[\/\-]\d{2}[\/\-]\d{4})/i)?.[1] ?? null;
  const descricaoBruta = texto.match(/Descri[çc][ãa]o[:\s]+([^\n]{3,120})/i)?.[1]?.trim() ?? null;
  const descricao = descricaoBruta ? sanearTextoDocumento(descricaoBruta, 200) : null;

  if (valorBruto !== null && retencao !== null && taxaRetencao !== null) {
    const esperado = Math.round(valorBruto * (taxaRetencao / 100) * 100) / 100;
    if (Math.abs(esperado - retencao) > 0.02) {
      avisos.push("A retenção lida não bate com a taxa de retenção sobre o valor bruto. Confira os valores.");
    }
  }
  if (retencao !== null && valorBruto !== null && retencao > valorBruto) {
    avisos.push("A retenção lida é maior do que o valor bruto. Confira os valores.");
  }
  if (!data) {
    avisos.push("Não foi possível ler a data do documento: confirme que está a carregá-lo no mês certo.");
  }

  const rubricas = [];
  if (valorBruto !== null) {
    rubricas.push({
      codigo: null,
      descricao: descricao ?? "Serviço prestado",
      categoria: "B",
      tipo: "abono",
      valorSemRedu: valorBruto,
      valorComRedu: valorBruto,
    });
  }
  if (retencao !== null && retencao > 0) {
    rubricas.push({
      codigo: null,
      descricao: "Retenção na fonte (Cat. B)",
      categoria: "B",
      tipo: "desconto",
      valorSemRedu: retencao,
      valorComRedu: retencao,
      categoriaIRS: true,
    });
  }

  const confianca = valorBruto !== null ? (nifEmitente && data && avisos.length === 0 ? "alta" : "media") : "baixa";

  return {
    metadados: { nifEmitente, data, descricao, taxaRetencao: taxaRetencao ? taxaRetencao / 100 : null },
    totais: { bruto: valorBruto, retencao },
    rubricas,
    confianca,
    avisos,
  };
}
