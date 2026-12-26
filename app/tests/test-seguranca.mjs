// Testes de segurança/núcleo (v2.80) — apenas dados sintéticos.
// Cobrem: validador de backup hostil, fronteira numérica do motor,
// limites de PDF/parser e saneamento ao guardar. Correr com:
//   node app/tests/test-seguranca.mjs

import assert from "node:assert/strict";
import {
  validarBackup, validarTextoBackup, resumirBackup, LIMITE_BACKUP_BYTES,
} from "../storage/validacao-backup.js";
import { sanearParaGuardar } from "../storage/db.js";
import { eur, inteiroEntre, round2, somaMapa, LIMITE_EUR } from "../engine/numero.js";
import { idadeNoAno, dataNascimentoValida } from "../engine/idade.js";
import { calcularDeclaracao } from "../engine/calculo-irs.js";
import {
  validarCabecalhoPdf, validarTamanhoPdf, escalaSeguraCanvas,
  reconstruirTextoPagina, LIMITE_PDF_BYTES, LIMITE_CANVAS_PIXELS,
  LIMITE_CANVAS_DIMENSAO,
} from "../parsers/pdf-text.js";
import { parsearTalao } from "../parsers/parser-talao.js";
import { parsearReciboVerde } from "../parsers/parser-recibo-verde.js";

let total = 0;
function ok(condicao, mensagem) {
  total++;
  assert.ok(condicao, mensagem);
  console.log(`OK: ${mensagem}`);
}
function rejeita(fn, padrao, mensagem) {
  total++;
  assert.throws(fn, padrao, mensagem);
  console.log(`OK: ${mensagem}`);
}

// ---------------------------------------------------------------- backup
function backupValido() {
  return {
    versao: 3,
    exportadoEm: "2026-01-15T10:00:00.000Z",
    stores: {
      household: [{ id: "singleton", situacao: "solteiro", regimeTributacao: "individual", anoFiscalAtivo: 2026 }],
      pessoas: [{ id: "A", nome: "Pessoa Sintética", nif: "", dataNascimento: "1990-05-20" }],
      dependentes: [],
      ascendentes: [],
      documentos: [{
        id: 1, pessoaId: "A", mes: 1, anoFiscal: 2026, tipo: "talao",
        status: "processado", origem: "pdf", dataUpload: "2026-01-15T10:00:00.000Z",
        nomeFicheiroOriginal: "ficheiro-sintetico.pdf",
      }],
      rubricas: [{
        id: 1, documentoId: 1, descricao: "Vencimento bruto", categoria: "A",
        tipo: "abono", valorComRedu: 1500,
      }],
      ajusteManual: [],
      deducoesColeta: [{ id: "2026:household", anoFiscal: 2026, pessoaId: "household", saude: 100 }],
      declaracao: [{ id: 1, anoFiscal: 2026, regime: "individual" }],
      simulacaoAnual: [{ declaracaoId: 1, anoFiscal: 2026, resultadoValor: -250.5 }],
      modelosEntidade: [],
    },
  };
}

console.log("--- Validador de backup ---");
{
  const { dump, avisos, resumo } = validarBackup(backupValido());
  ok(dump.stores.documentos[0].nomeFicheiroOriginal === undefined,
    "backup válido: nomeFicheiroOriginal descartado");
  ok(avisos.some((a) => a.includes("nome original")), "backup válido: aviso de descarte registado");
  ok(resumo.pessoas === 1 && resumo.documentos === 1 && resumo.anosFiscais[0] === 2026,
    "resumo do backup com contagens/anos");
  ok(resumirBackup(dump).rubricas === 1, "resumirBackup sobre cópia saneada");
}
rejeita(() => validarTextoBackup('{"versao":3,"stores":{"__proto__":[]}}'),
  /chave proibida/, "backup com __proto__ rejeitado");
rejeita(() => {
  const b = backupValido();
  b.stores.pessoas[0].constructor = { prototype: {} };
  validarBackup(b);
}, /chave proibida/, "backup com constructor/prototype rejeitado");
rejeita(() => validarTextoBackup(JSON.stringify(backupValido()).replace('"saude":100', '"saude":1e999')),
  /não finito/, "Infinity via 1e999 rejeitado");
rejeita(() => {
  const b = backupValido(); b.stores.deducoesColeta[0].saude = "<script>alert(1)</script>";
  validarBackup(b);
}, /montante/, "HTML em campo numérico rejeitado");
rejeita(() => {
  const b = backupValido(); b.stores.pessoas[0].id = "<img src=x>";
  validarBackup(b);
}, /valor não reconhecido/, "HTML em ID rejeitado");
rejeita(() => {
  const b = backupValido(); delete b.stores.rubricas;
  validarBackup(b);
}, /em falta/, "store ausente rejeitada");
rejeita(() => {
  const b = backupValido(); b.stores.extra = [];
  validarBackup(b);
}, /não é uma secção reconhecida/, "store desconhecida rejeitada");
rejeita(() => {
  const b = backupValido(); b.stores.pessoas[0].campoInventado = 1;
  validarBackup(b);
}, /não é um campo reconhecido/, "campo desconhecido rejeitado");
rejeita(() => {
  const b = backupValido();
  b.stores.rubricas.push({ ...b.stores.rubricas[0] });
  validarBackup(b);
}, /repetida/, "chave primária duplicada rejeitada");
rejeita(() => {
  const b = backupValido(); b.stores.rubricas[0].documentoId = 999;
  validarBackup(b);
}, /documento que não existe/, "referência rubrica→documento quebrada rejeitada");
rejeita(() => {
  const b = backupValido(); b.stores.documentos[0].pessoaId = "B";
  validarBackup(b);
}, /pessoa que não existe/, "referência documento→pessoa quebrada rejeitada");
rejeita(() => {
  const b = backupValido(); b.versao = 99;
  validarBackup(b);
}, /inteiro entre/, "versão futura de backup rejeitada");
rejeita(() => validarBackup(backupValido(), { tamanhoBytes: LIMITE_BACKUP_BYTES + 1 }),
  /excede o limite/, "backup acima do limite de tamanho rejeitado");
rejeita(() => validarTextoBackup("x".repeat(LIMITE_BACKUP_BYTES + 1)),
  /excede o limite/, "texto de backup enorme rejeitado antes do parse");
rejeita(() => {
  const b = backupValido(); b.stores.pessoas[0].dataNascimento = "2026-02-31";
  validarBackup(b);
}, /data real/, "data de nascimento impossível rejeitada");
rejeita(() => {
  const b = backupValido(); b.stores.deducoesColeta[0].saude = -50;
  validarBackup(b);
}, /montante/, "montante negativo em deduções rejeitado");
{
  // Versão antiga sem ascendentes/modelosEntidade: aceite e preenchida.
  const b = backupValido(); b.versao = 2;
  delete b.stores.ascendentes; delete b.stores.modelosEntidade;
  const { dump } = validarBackup(b);
  ok(Array.isArray(dump.stores.ascendentes) && Array.isArray(dump.stores.modelosEntidade),
    "backup v2 sem stores novas é completado");
}
{
  const saneado = sanearParaGuardar({
    nomeFicheiroOriginal: "x.pdf", nome: "A\u202EB\u0007C",
    aninhado: { nomeFicheiroOriginal: "y.pdf", valor: 1 },
  });
  ok(!("nomeFicheiroOriginal" in saneado) && !("nomeFicheiroOriginal" in saneado.aninhado),
    "sanearParaGuardar remove nomeFicheiroOriginal em qualquer nível");
  ok(saneado.nome === "ABC", "sanearParaGuardar remove control/bidi");
}

// ------------------------------------------------------- fronteira numérica
console.log("\n--- Fronteira numérica ---");
{
  const avisos = [];
  ok(eur("1500", { avisos, campo: "x" }) === 0 && avisos.length === 1,
    "string numérica não é coagida em silêncio");
  ok(eur(Number.NaN) === 0 && eur(Infinity) === 0 && eur(-Infinity) === 0,
    "NaN/Infinity viram 0");
  ok(eur(-10) === 0, "negativo indebido vai ao limite inferior");
  ok(eur(1e12) === LIMITE_EUR, "valor enorme é limitado");
  ok(eur(null) === 0 && eur(undefined) === 0, "null/undefined contam 0");
  ok(round2(Number.NaN) === 0 && round2(Infinity) === 0, "round2 não propaga NaN/Infinity");
  ok(inteiroEntre(2.5, 0, 10) === null && inteiroEntre("3", 0, 10) === null,
    "inteiroEntre rejeita não-inteiros/strings");
  ok(somaMapa({ "p:A": 100, "p:B": -50, "d:1": "x" }) === 100,
    "somaMapa ignora negativos e tipos errados");
  ok(idadeNoAno("2026-02-31", 2026) === null, "data impossível não dá idade");
  ok(idadeNoAno("2030-01-01", 2026) === null, "nascimento futuro não dá idade");
  ok(idadeNoAno("1990-05-20", 2026) === 36, "idade válida calculada");
  ok(dataNascimentoValida("1990-05-20") && !dataNascimentoValida("20/05/1990"),
    "formato de nascimento validado");
}

const rubricasBase = [
  { categoria: "A", tipo: "abono", descricao: "Vencimento bruto", valorComRedu: 1800 * 14 },
  { categoria: "A", tipo: "desconto", descricao: "Retenção IRS", categoriaIRS: true, valorComRedu: 1800 * 0.15 * 12 },
  { categoria: "A", tipo: "desconto", descricao: "Segurança Social", categoriaSS: true, valorComRedu: 1800 * 0.11 * 14 },
];
const entradaBase = {
  anoFiscal: 2026, regime: "individual",
  rubricasPorPessoa: [rubricasBase], dependentes: [],
  deducoesColeta: { saude: 1200, educacao: 500 },
};
const referencia = calcularDeclaracao(entradaBase);
ok(Number.isFinite(referencia.resultado.valor), "caso sintético de referência finito");

{
  const hostil = calcularDeclaracao({
    ...entradaBase,
    rubricasPorPessoa: [[
      ...rubricasBase,
      { categoria: "A", tipo: "abono", descricao: "NaN", valorComRedu: Number.NaN },
      { categoria: "A", tipo: "abono", descricao: "Infinity", valorComRedu: Infinity },
      { categoria: "A", tipo: "abono", descricao: "String", valorComRedu: "999999" },
      { categoria: "Z", tipo: "abono", descricao: "Categoria inválida", valorComRedu: 5000 },
    ]],
  });
  ok(hostil.resultado.valor === referencia.resultado.valor,
    "rubricas NaN/Infinity/string/categoria inválida não alteram o resultado");
  ok(hostil.avisos.length > 0, "fronteira regista avisos em vez de silêncio");
}
{
  const enorme = calcularDeclaracao({
    ...entradaBase,
    rubricasPorPessoa: [[{ categoria: "A", tipo: "abono", descricao: "Enorme", valorComRedu: 1e12 }]],
  });
  ok(Number.isFinite(enorme.resultado.valor) && enorme.avisos.length > 0,
    "rendimento enorme limitado, resultado finito com aviso");
}
{
  const semMaisValias = calcularDeclaracao(entradaBase);
  const negativas = calcularDeclaracao({
    ...entradaBase, deducoesColeta: { ...entradaBase.deducoesColeta, maisValias: -5000 },
  });
  ok(negativas.resultado.valor === semMaisValias.resultado.valor &&
     negativas.resultado.tipo === semMaisValias.resultado.tipo,
    "maisValias negativas não reduzem o imposto");
}
{
  const pagamentoNegativo = calcularDeclaracao({ ...entradaBase, pagamentosPorConta: -1000 });
  ok(pagamentoNegativo.resultado.valor === referencia.resultado.valor &&
     pagamentoNegativo.avisos.some((a) => a.includes("pagamentosPorConta")),
    "pagamentosPorConta negativos ignorados com aviso");
}
{
  const deducoesHostis = calcularDeclaracao({
    ...entradaBase,
    deducoesColeta: { saude: "1200", educacao: Infinity, habitacao: -300 },
  });
  ok(Number.isFinite(deducoesHostis.resultado.valor) && deducoesHostis.avisos.length > 0,
    "deduções string/Infinity/negativas saneadas com aviso");
}
rejeita(() => calcularDeclaracao({ ...entradaBase, anoFiscal: "2026" }),
  /Ano fiscal inválido/, "ano fiscal não inteiro rejeitado com erro claro");

// ------------------------------------------------------------------- PDF
console.log("\n--- Limites PDF/parser ---");
{
  const pdfMinimo = new TextEncoder().encode("%PDF-1.7\nconteudo sintetico\n%%EOF");
  ok(validarCabecalhoPdf(pdfMinimo), "magic bytes %PDF- reconhecidos");
  ok(!validarCabecalhoPdf(new TextEncoder().encode("<html>nao e pdf</html>")),
    "HTML disfarçado de PDF rejeitado pelo cabeçalho");
  rejeita(() => validarTamanhoPdf(new Uint8Array(LIMITE_PDF_BYTES + 1)),
    /demasiado grande/, "PDF acima do limite de tamanho rejeitado sem abrir");
  const escala = escalaSeguraCanvas({ larguraPagina: 10000, alturaPagina: 10000, escalaDesejada: 4 });
  ok(10000 * escala <= LIMITE_CANVAS_DIMENSAO &&
     (10000 * escala) ** 2 <= LIMITE_CANVAS_PIXELS + 1,
    "escalaSeguraCanvas respeita píxeis e dimensão máxima");
  ok(escalaSeguraCanvas({ larguraPagina: 595, alturaPagina: 842, escalaDesejada: 2 }) === 2,
    "escala normal não é reduzida");
}
{
  // Tabelas lado a lado: coluna direita marcada, ordem de leitura estável.
  const items = [
    { str: "Abonos", x: 50, y: 700 }, { str: "Descontos", x: 320, y: 700 },
    { str: "101-001 Vencimento", x: 50, y: 680 },
    { str: "201-001 IRS", x: 320, y: 680 },
    { str: "Total Ilíquido", x: 50, y: 640 },
  ];
  const texto = reconstruirTextoPagina(items);
  ok(texto.includes("»201-001 IRS"), "coluna direita marcada com »");
  ok(texto.indexOf("101-001") < texto.indexOf("201-001"), "ordem de leitura esquerda→direita");
}
{
  const talao = [
    "Nome Pessoa Sintetica",
    "NIF 123456789",
    "Relativo a 2026/Janeiro",
    "101-001 Vencimento base 31/01 1.500,00 1.500,00",
    "»201-001 Seguranca Social 31/01 165,00 165,00",
    "»202-001 IRS 31/01 200,00 200,00",
    "Total Iliquido 1.500,00",
    "Total Descontos 365,00",
    "Total Liquido 1.135,00",
  ].join("\n");
  const r = parsearTalao(talao);
  ok(r.metadados.mes === 1 && r.metadados.ano === 2026, "talão sintético: mês/ano lidos");
  ok(r.resumo.bruto === 1500 && r.resumo.liquido === 1135, "talão sintético: totais lidos");
  ok(r.somasLinhas.abonos === 1500 && r.somasLinhas.descontos === 365,
    "talão sintético: soma das linhas bate com totais");
  ok(r.avisos.length === 0, "talão sintético coerente sem avisos");

  const duplicado = parsearTalao(talao + "\nTotal Iliquido 9.999,00\nNIF 987654321");
  ok(duplicado.avisos.some((a) => a.includes("Total Ilíquido")) &&
     duplicado.avisos.some((a) => a.includes("NIF")),
    "totais/NIF duplicados com valores distintos geram aviso");

  const divergente = parsearTalao(talao.replace("Total Iliquido 1.500,00", "Total Iliquido 2.500,00"));
  ok(divergente.avisos.some((a) => a.includes("não bate")) && divergente.confianca !== "alta",
    "total divergente da soma das linhas baixa a confiança");

  const enorme = parsearTalao("x".repeat(1_100_000));
  ok(enorme.avisos.some((a) => a.includes("truncada")), "texto enorme truncado com aviso");
}
{
  const recibo = [
    "NIF Emitente: 123456789",
    "Data de Emissão: 15/01/2026",
    "Descrição: Serviço sintético",
    "Valor Bruto: 1.000,00 €",
    "Taxa de Retenção: 25%",
    "Retenção na Fonte: 250,00 €",
  ].join("\n");
  const r = parsearReciboVerde(recibo);
  ok(r.totais.bruto === 1000 && r.totais.retencao === 250 && r.avisos.length === 0,
    "recibo verde sintético coerente");

  const divergente = parsearReciboVerde(recibo.replace("250,00", "100,00"));
  ok(divergente.avisos.some((a) => a.includes("não bate")),
    "retenção divergente da taxa gera aviso");

  const duplicado = parsearReciboVerde(recibo + "\nValor Bruto: 5.000,00 €");
  ok(duplicado.avisos.some((a) => a.includes('"valor"')),
    "valor duplicado com montante distinto gera aviso");
}

console.log(`\n${total} verificações de segurança concluídas sem falhas.`);
