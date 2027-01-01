// Teste sintético do conector opcional com o AtlasCore — NÃO faz parte
// do app, serve só para verificar nesta sessão que
// integracoes/atlascore.js constrói o IncomeStatement corretamente e
// nunca inclui dados pessoais (nome, NIF) nem o ficheiro original.

import { construirIncomeStatement, calcularDocHash } from "../integracoes/atlascore.js";

function assert(condicao, mensagem) {
  if (!condicao) {
    console.error(`FALHOU: ${mensagem}`);
    process.exitCode = 1;
  } else {
    console.log(`OK: ${mensagem}`);
  }
}

const documento = { tipo: "talao", status: "processado", mes: 12, anoFiscal: 2026, pessoaId: "p1" };
const rubricas = [
  { tipo: "abono", descricao: "Remuneração base", valorComRedu: 2450 },
  { tipo: "desconto", descricao: "Retenção IRS", categoriaClassificada: "irs", valorComRedu: 312.58 },
  { tipo: "desconto", descricao: "Segurança Social", categoriaClassificada: "ss", valorComRedu: 244 },
  { tipo: "desconto", descricao: "Quotização sindical", categoriaClassificada: "sindicato", valorComRedu: 12 },
];

const resource = await construirIncomeStatement({ documento, rubricas, subject: "D", appVersion: "2.83.0" });

assert(resource !== null, "produz um recurso para um talão processado");
assert(resource.resourceType === "IncomeStatement", "resourceType correto");
assert(resource.paymentMonth === "2026-12", "paymentMonth no formato AAAA-MM");
assert(resource.gross === 2450, `gross = soma dos abonos (obtido ${resource.gross})`);
assert(resource.withheld.irs === 312.58, `withheld.irs correto (obtido ${resource.withheld.irs})`);
assert(resource.withheld.ss === 244, `withheld.ss correto (obtido ${resource.withheld.ss})`);
assert(resource.withheld.adse === 0, `withheld.adse a zero quando não há linha adse (obtido ${resource.withheld.adse})`);
assert(
  Math.abs(resource.net - (2450 - 312.58 - 244 - 12)) < 0.005,
  `net = bruto - todos os descontos, incluindo sindicato (obtido ${resource.net})`,
);
assert(/^[a-f0-9]{64}$/.test(resource.docHash), "docHash é um sha256 em hex");

const json = JSON.stringify(resource);
assert(!/nome|nif|niss|iban/i.test(json), "o recurso nunca contém nome/NIF/NISS/IBAN");

const hash1 = await calcularDocHash({ subject: "D", paymentMonth: "2026-12", gross: 2450, net: 1881.42, withheld: { irs: 312.58, ss: 244, adse: 0 } });
const hash2 = await calcularDocHash({ subject: "D", paymentMonth: "2026-12", gross: 2450, net: 1881.42, withheld: { irs: 312.58, ss: 244, adse: 0 } });
assert(hash1 === hash2, "o mesmo recibo dá sempre o mesmo docHash (idempotência)");

const hash3 = await calcularDocHash({ subject: "V", paymentMonth: "2026-12", gross: 2450, net: 1881.42, withheld: { irs: 312.58, ss: 244, adse: 0 } });
assert(hash1 !== hash3, "titulares diferentes dão docHash diferente");

const semRendimento = await construirIncomeStatement({
  documento: { ...documento, status: "sem_rendimento" },
  rubricas,
  subject: "D",
  appVersion: "2.83.0",
});
assert(semRendimento === null, "não produz recurso para um mês sem rendimento");

const reciboVerde = await construirIncomeStatement({
  documento: { ...documento, tipo: "recibo_verde" },
  rubricas,
  subject: "D",
  appVersion: "2.83.0",
});
assert(reciboVerde === null, "não produz IncomeStatement para recibos verdes (Categoria B)");
