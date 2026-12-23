// engine/projecao.js
// Sistema Real/Projetado.
//
// Para cada pessoa e cada um dos 12 meses do ano fiscal, decide se o mês
// tem dados REAIS (documento carregado) ou se precisa de ser PROJETADO, e
// aplica a lógica de projeção por componente (nunca um multiplicador
// global). Um ajuste manual do utilizador substitui a projeção por defeito
// até que um documento real chegue para esse mês — nesse momento o ajuste
// é descartado automaticamente.

import { eur, inteiroEntre, LIMITE_EUR, round2 } from "./numero.js";

const MESES_SUBSIDIO = { ferias: 8, natal: 12 }; // meses legais de pagamento, ajustável por empresa/uso

function media(valores) {
  if (!valores.length) return 0;
  return valores.reduce((a, b) => a + b, 0) / valores.length;
}

// Valor de uma rubrica real, saneado: correções negativas são admitidas,
// tipos errados/NaN/Infinity contam 0 com aviso registado uma vez.
function valorReal(r, avisos) {
  return eur(r?.valorComRedu ?? r?.valorSemRedu, { min: -LIMITE_EUR, avisos, campo: "rubrica.valor" });
}

/**
 * @param {Object} params
 * @param {Array<{mes:number, rubricas:Array}>} params.documentosReais - por mês, já ordenado
 * @param {Array<Object>} params.ajustesManuais - registos de storage/db.js
 * @param {number} params.anoFiscal
 * @param {string} [params.atividadeCategoriaB] - chave escolhida em Perfil (ver data/i18n.js
 *   atividadeCategoriaBOpcoes) — usada só para projetar a retenção na fonte estimada dos
 *   meses de Categoria B ainda sem documento real (ver bloco "Categoria B" abaixo).
 * @param {Object} [params.taxasRetencaoCategoriaB] - tabela.taxasRetencaoCategoriaB do ano
 *   fiscal em causa (data/legislacao-2026.js) — omitido = nenhuma retenção projetada
 *   (omitido = comportamento legado).
 * @returns {{mesAMes: Array, percentagemMesesReais: number, rubricasProjetadasTotais: Array}}
 */
export function projetarAno({ documentosReais: documentosBrutos, ajustesManuais: ajustesBrutos, anoFiscal, atividadeCategoriaB, taxasRetencaoCategoriaB } = {}) {
  const avisos = [];
  const documentosReais = (Array.isArray(documentosBrutos) ? documentosBrutos : [])
    .filter((d) => d && inteiroEntre(d.mes, 1, 12) !== null)
    .map((d) => ({ ...d, rubricas: Array.isArray(d.rubricas) ? d.rubricas : [] }));
  const ajustesManuais = (Array.isArray(ajustesBrutos) ? ajustesBrutos : [])
    .filter((a) => a && inteiroEntre(a.mes, 1, 12) !== null && typeof a.componente === "string")
    .map((a) => ({ ...a, valorAjustado: eur(a.valorAjustado, { avisos, campo: "ajusteManual.valorAjustado" }) }));
  const mesesComReal = new Set(documentosReais.map((d) => d.mes));
  const mesAMes = [];

  // Extrai série de remuneração base A por mês real, para repetir o último valor.
  //
  // O bruto do talão grava-se com a descrição "Vencimento bruto"
  // (rubricasFinaisDoResumo); "Remuneração base" mantém-se como
  // alternativa de leitura. Sem reconhecer ambas, a base projetada
  // ficaria a 0€ nos meses sem documento.
  const baseA = [];
  const variaveis = { trabalhoNoturno: [], trabalhoSuplementar: [], finsDeSemana: [] };
  const categoriaB = [];
  // Bruto e descontos reais de Categoria A, para a taxa efetiva média
  // (desconto ÷ bruto) por tipo de desconto — ver bloco abaixo.
  let brutoCategoriaAReal = 0;
  const descontosCategoriaAReais = { irs: 0, ss: 0, sindicato: 0, adse: 0 };

  for (const doc of documentosReais) {
    const brutoDoDoc = doc.rubricas
      .filter((r) => r.tipo === "abono" && r.categoria === "A")
      .reduce((s, r) => s + valorReal(r, avisos), 0);
    brutoCategoriaAReal += brutoDoDoc;
    for (const r of doc.rubricas) {
      if (r.categoria === "A" && r.tipo === "desconto") {
        if (r.categoriaIRS) descontosCategoriaAReais.irs += valorReal(r, avisos);
        else if (r.categoriaSS) descontosCategoriaAReais.ss += valorReal(r, avisos);
        else if (r.categoriaSindicato) descontosCategoriaAReais.sindicato += valorReal(r, avisos);
        else if (r.categoriaADSE) descontosCategoriaAReais.adse += valorReal(r, avisos);
      }
      if (r.tipo !== "abono") continue;
      if (r.categoria === "A" && /vencimento\s*bruto|remunera[cç][aã]o base/i.test(typeof r.descricao === "string" ? r.descricao : "")) baseA.push({ mes: doc.mes, valor: valorReal(r, avisos) });
      if (r.categoria === "A" && /noturno/i.test(typeof r.descricao === "string" ? r.descricao : "")) variaveis.trabalhoNoturno.push(valorReal(r, avisos));
      if (r.categoria === "A" && /suplementar|extra/i.test(typeof r.descricao === "string" ? r.descricao : "")) variaveis.trabalhoSuplementar.push(valorReal(r, avisos));
      if (r.categoria === "A" && /fim.?de.?semana/i.test(typeof r.descricao === "string" ? r.descricao : "")) variaveis.finsDeSemana.push(valorReal(r, avisos));
      if (r.categoria === "B") categoriaB.push(valorReal(r, avisos));
    }
  }

  const ultimaBase = baseA.length ? Math.max(0, baseA[baseA.length - 1].valor) : 0;
  const medias = {
    trabalhoNoturno: Math.max(0, media(variaveis.trabalhoNoturno)),
    trabalhoSuplementar: Math.max(0, media(variaveis.trabalhoSuplementar)),
    finsDeSemana: Math.max(0, media(variaveis.finsDeSemana)),
  };
  const catBStats = categoriaB.length
    ? { min: Math.min(...categoriaB), media: media(categoriaB), max: Math.max(...categoriaB) }
    : { min: 0, media: 0, max: 0 };

  // Taxa efetiva média de cada desconto de Categoria A sobre o bruto real
  // (ex.: se em 9 meses reais o IRS retido somou 14% do bruto total, cada
  // mês projetado aplica 14% ao SEU bruto projetado). É a mesma lógica de
  // "repetir o padrão já conhecido" usada no resto deste ficheiro — não
  // tenta replicar as tabelas de retenção oficiais (essas variam por
  // escalão/situação familiar e não estão modeladas para Categoria A), mas
  // é claramente melhor do que 0€, que era o comportamento anterior e
  // subestimava sistematicamente as retenções acumuladas (linha 10) e a
  // base de Segurança Social usada nas deduções específicas (art.º 25º
  // CIRS) para qualquer mês ainda sem documento.
  const taxasEfetivasCategoriaA =
    brutoCategoriaAReal > 0
      ? {
          irs: descontosCategoriaAReais.irs / brutoCategoriaAReal,
          ss: descontosCategoriaAReais.ss / brutoCategoriaAReal,
          sindicato: descontosCategoriaAReais.sindicato / brutoCategoriaAReal,
          adse: descontosCategoriaAReais.adse / brutoCategoriaAReal,
        }
      : { irs: 0, ss: 0, sindicato: 0, adse: 0 };

  // Retenção na fonte estimada para meses de Categoria B ainda sem
  // documento real: sem isto, a projeção subestimaria as retenções
  // acumuladas. Documentos carregados usam sempre a retenção do documento.
  //
  // Estimativa aproximada (não é uma exigência de rigor absoluto, é uma
  // projeção): total anual de Categoria B ≈ soma dos meses reais + média
  // desses meses × meses projetados. Comparado com o limite de isenção do
  // art.º 101º-B (15.000€/ano) para decidir se há retenção a projetar.
  const totalCategoriaBReal = categoriaB.reduce((a, b) => a + b, 0);
  const mesesProjetadosCount = 12 - mesesComReal.size;
  const estimativaAnualCategoriaB = totalCategoriaBReal + catBStats.media * mesesProjetadosCount;
  const taxaRetencaoAplicavel = taxasRetencaoCategoriaB
    ? taxasRetencaoCategoriaB[atividadeCategoriaB] ?? taxasRetencaoCategoriaB.servicosGeral
    : null;
  const isentoPorLimiteAnual = !!taxasRetencaoCategoriaB && estimativaAnualCategoriaB < taxasRetencaoCategoriaB.limiteIsencaoAnual;

  for (let mes = 1; mes <= 12; mes++) {
    if (mesesComReal.has(mes)) {
      // Vários documentos no mesmo mês (ex.: talão + recibo verde):
      // juntam-se as rubricas de todos, nunca só o primeiro.
      const rubricasDoMes = documentosReais.filter((d) => d.mes === mes).flatMap((d) => d.rubricas);
      mesAMes.push({ mes, origem: "real", rubricas: rubricasDoMes });
      continue;
    }

    const ajuste = ajustesManuais.filter((a) => a.mes === mes && a.anoFiscal === anoFiscal);
    const ajustePorComponente = new Map(ajuste.map((a) => [a.componente, a]));

    const rubricasProjetadas = [];

    // Vencimento bruto — repete o último valor real conhecido (bruto
    // agregado do mês, como nos meses reais). O nome do componente
    // (`remuneracao_base`) mantém-se por estabilidade de dados.
    const compBase = "remuneracao_base";
    const temAjusteBase = ajustePorComponente.has(compBase);
    const valorBase = temAjusteBase ? ajustePorComponente.get(compBase).valorAjustado : ultimaBase;
    // Um ajuste manual explícito (mesmo 0€) aparece sempre, para o campo
    // editável não desaparecer; o valor automático só aparece se > 0.
    if (valorBase > 0 || temAjusteBase) {
      rubricasProjetadas.push({
        categoria: "A",
        tipo: "abono",
        descricao: "Vencimento bruto (projetado)",
        valorComRedu: valorBase,
        origem: temAjusteBase ? "projetado_ajustado" : "projetado",
        origemDetalhe: `Repete o último valor conhecido: ${ultimaBase.toFixed(2)} €`,
      });
    }

    // Componentes variáveis — média dos meses já carregados.
    for (const [chave, label, descricao] of [
      ["trabalhoNoturno", "trabalho_noturno", "Trabalho noturno"],
      ["trabalhoSuplementar", "trabalho_suplementar", "Trabalho suplementar"],
      ["finsDeSemana", "fins_de_semana", "Fins de semana"],
    ]) {
      const valorDefeito = medias[chave];
      if (valorDefeito <= 0 && !ajustePorComponente.has(label)) continue;
      const valor = ajustePorComponente.has(label) ? ajustePorComponente.get(label).valorAjustado : valorDefeito;
      rubricasProjetadas.push({
        categoria: "A",
        tipo: "abono",
        descricao: `${descricao} (projetado)`,
        valorComRedu: valor,
        origem: ajustePorComponente.has(label) ? "projetado_ajustado" : "projetado",
        origemDetalhe: `Média dos meses já carregados: ${valorDefeito.toFixed(2)} €`,
      });
    }

    // Subsídios de férias/Natal — da base conhecida, só nos meses legais,
    // editáveis (saída da empresa, ou pagamento por duodécimos já incluído
    // no vencimento mensal, caso em que o valor certo aqui é 0€).
    // Ajuste explícito (mesmo 0€) aparece sempre.
    if (mes === MESES_SUBSIDIO.ferias || mes === MESES_SUBSIDIO.natal) {
      const label = mes === MESES_SUBSIDIO.ferias ? "subsidio_ferias" : "subsidio_natal";
      const temAjusteSubsidio = ajustePorComponente.has(label);
      const valor = temAjusteSubsidio ? ajustePorComponente.get(label).valorAjustado : ultimaBase;
      if (valor > 0 || temAjusteSubsidio) {
        rubricasProjetadas.push({
          categoria: "A",
          tipo: "abono",
          descricao: `${mes === MESES_SUBSIDIO.ferias ? "Subsídio de férias" : "Subsídio de Natal"} (projetado)`,
          valorComRedu: valor,
          origem: temAjusteSubsidio ? "projetado_ajustado" : "projetado",
          origemDetalhe: temAjusteSubsidio
            ? "Editado manualmente (ex.: subsídio pago por duodécimos, já incluído no vencimento mensal, ou saída da empresa antes do pagamento)."
            : `Igual ao vencimento bruto conhecido: ${ultimaBase.toFixed(2)} €`,
        });
      }
    }

    // Descontos de Categoria A (IRS retido, Segurança Social, Sindicato,
    // ADSE) — aplicados à taxa efetiva média (ver acima) sobre o bruto
    // projetado deste mês (base + variáveis + subsídio, se aplicável).
    // Sem isto, um mês projetado só tinha o valor ILÍQUIDO, nunca nenhum
    // desconto — o que inflacionava artificialmente tanto o Rendimento
    // Global (ainda que corretamente bruto) como, mais grave, subestimava
    // as Retenções na Fonte acumuladas (linha 10): na realidade a entidade
    // patronal continua a reter IRS/SS todos os meses, incluindo os ainda
    // sem talão carregado — só não sabíamos ainda o valor exato.
    const brutoProjetadoMesA = rubricasProjetadas
      .filter((r) => r.categoria === "A" && r.tipo === "abono")
      .reduce((s, r) => s + r.valorComRedu, 0);
    if (brutoProjetadoMesA > 0) {
      for (const [chave, descricao, flag] of [
        ["irs", "IRS retido (projetado)", "categoriaIRS"],
        ["ss", "Segurança Social (projetado)", "categoriaSS"],
        ["sindicato", "Sindicato (projetado)", "categoriaSindicato"],
        ["adse", "ADSE (projetado)", "categoriaADSE"],
      ]) {
        const taxa = taxasEfetivasCategoriaA[chave];
        if (taxa <= 0) continue;
        rubricasProjetadas.push({
          categoria: "A",
          tipo: "desconto",
          [flag]: true,
          descricao,
          valorComRedu: round2(brutoProjetadoMesA * taxa),
          origem: "projetado",
          origemDetalhe: `Taxa efetiva média observada nos meses reais: ${(taxa * 100).toFixed(1)}% do bruto`,
        });
      }
    }

    // Categoria B — mostrado como intervalo, usa a média como valor de cálculo.
    if (catBStats.media > 0) {
      const label = "categoria_b";
      const valor = ajustePorComponente.has(label) ? ajustePorComponente.get(label).valorAjustado : catBStats.media;
      rubricasProjetadas.push({
        categoria: "B",
        tipo: "abono",
        descricao: "Recibo verde (projetado — média)",
        valorComRedu: valor,
        origem: ajustePorComponente.has(label) ? "projetado_ajustado" : "projetado",
        origemDetalhe: `Intervalo observado: ${catBStats.min.toFixed(2)}–${catBStats.max.toFixed(2)} € (média ${catBStats.media.toFixed(2)} €)`,
        intervalo: catBStats,
      });

      // Retenção na fonte estimada sobre este valor projetado (ver nota
      // acima) — só se houver uma tabela de taxas para o ano fiscal, o
      // limite de isenção anual não for atingido, e a retenção calculada
      // não ficar abaixo do limite de dispensa por retenção (25€, art.º
      // 101º-B).
      if (taxaRetencaoAplicavel != null && !isentoPorLimiteAnual) {
        const retencaoEstimada = round2(valor * taxaRetencaoAplicavel);
        if (retencaoEstimada >= taxasRetencaoCategoriaB.limiteIsencaoPorRetencao) {
          rubricasProjetadas.push({
            categoria: "B",
            tipo: "desconto",
            categoriaIRS: true,
            descricao: "Retenção na fonte estimada (projetado)",
            valorComRedu: retencaoEstimada,
            origem: "projetado",
            origemDetalhe:
              `${(taxaRetencaoAplicavel * 100).toFixed(1)}% sobre ${valor.toFixed(2)} € — estimativa anual de ` +
              `Categoria B: ${estimativaAnualCategoriaB.toFixed(2)} € (acima do limite de isenção de ` +
              `${taxasRetencaoCategoriaB.limiteIsencaoAnual}€, art.º 101º-B CIRS)`,
          });
        }
      }
    }

    mesAMes.push({ mes, origem: "projetado", rubricas: rubricasProjetadas });
  }

  const percentagemMesesReais = round1(mesesComReal.size / 12);

  return { mesAMes, percentagemMesesReais, catBStats, medias, ultimaBase, avisos: [...new Set(avisos)] };
}

function round1(n) {
  return Math.round(n * 1000) / 1000;
}

/** Achata mesAMes num único array de rubricas, para alimentar o motor de cálculo. */
export function achatarRubricasDoAno(mesAMes) {
  return (Array.isArray(mesAMes) ? mesAMes : []).flatMap((m) => (Array.isArray(m?.rubricas) ? m.rubricas : []));
}
