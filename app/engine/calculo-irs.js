// engine/calculo-irs.js
// Motor de simulação do IRS (Portugal continental, residentes), com a
// estrutura da Demonstração de Liquidação da AT como referência de
// apresentação. É uma SIMULAÇÃO orientativa com âmbito limitado (ver
// exclusões na UI/README): não é uma réplica exata da liquidação
// oficial nem substitui a declaração no Portal das Finanças.

import { obterTabelaFiscal } from "../data/legislacao-2026.js";
import { round2, sum } from "./numero.js";
import { idadeNoAno } from "./idade.js";
import { calcularDeducaoSaude } from "./deducoes/saude.js";
import { calcularDeducaoEducacao } from "./deducoes/educacao.js";
import { calcularDeducaoPPR } from "./deducoes/ppr.js";
import { calcularDeducaoHabitacao } from "./deducoes/habitacao.js";
import { calcularExigenciaFatura } from "./deducoes/exigencia-fatura.js";
import { calcularDespesasGerais } from "./deducoes/despesas-gerais.js";
import { valorDeducaoPorDependente, calcularDeducaoDependentes } from "./deducoes/dependentes.js";
import { valorDeducaoAscendente, calcularDeducaoAscendentes } from "./deducoes/ascendentes.js";
import { calcularDeducaoDeficiencia } from "./deducoes/deficiencia.js";
import { valorDeducaoLares, calcularDeducaoLares } from "./deducoes/lares.js";
import { calcularDonativos } from "./deducoes/donativos.js";
import { calcularTrabalhoDomestico } from "./deducoes/trabalho-domestico.js";
import { calcularLimiteAgregadoDeducoes } from "./deducoes/limite-agregado.js";
import { calcularPensoesAlimentos } from "./deducoes/pensoes-alimentos.js";
import { avaliarDependentes, avaliarAscendentes } from "./deducoes/elegibilidade.js";
import { tetoPprPorIdade } from "./deducoes/ppr.js";

// `valorDeducaoPorDependente`/`valorDeducaoAscendente`/`valorDeducaoLares`
// vivem agora em engine/deducoes/ (split de 13/10/2026, ver comentário
// junto a calcularDeducoesAColeta abaixo) — reexportadas aqui com o MESMO
// nome para não quebrar ui/ventana-perfil.js, que as importa diretamente
// deste ficheiro.
export { valorDeducaoPorDependente, valorDeducaoAscendente, valorDeducaoLares };

/**
 * 1. Rendimento Global
 * Soma de todos os rendimentos das categorias A, B, E/G das pessoas
 * incluídas nesta declaração.
 */
function calcularRendimentoGlobal(rubricasPorPessoa) {
  let categoriaA = 0;
  let categoriaB = 0;
  let categoriaEG = 0;

  for (const rubricas of rubricasPorPessoa) {
    for (const r of rubricas) {
      if (r.tipo !== "abono") continue; // só rendimentos, não descontos
      if (r.categoria === "A") categoriaA += r.valorComRedu ?? r.valorSemRedu ?? 0;
      else if (r.categoria === "B") categoriaB += r.valorComRedu ?? r.valorSemRedu ?? 0;
      else if (r.categoria === "E" || r.categoria === "G") categoriaEG += r.valorComRedu ?? r.valorSemRedu ?? 0;
    }
  }

  return {
    linhaOficial: 1,
    referenciaLegal: "art.º 1º e 22º CIRS",
    categoriaA: round2(categoriaA),
    categoriaB: round2(categoriaB),
    categoriaEG: round2(categoriaEG),
    total: round2(categoriaA + categoriaB + categoriaEG),
  };
}

/**
 * 2. Deduções Específicas
 * Categoria A: dedução legal fixa por sujeito passivo com rendimento A > 0
 * (art.º 25º/1 CIRS). A quotização sindical (quota paga a sindicato) NÃO
 * substitui esse valor fixo — é uma dedução adicional, própria, igual ao
 * dobro (majoração de 100%) do valor efetivamente pago, com o limite de 1%
 * do rendimento bruto de Categoria A do próprio sujeito passivo (art.º 25º/4
 * CIRS). Ver tabela.majoracaoQuotizacaoSindical — confirmado via Jornal de
 * Negócios (majoração 50%→100%) e aspe.pt (exemplo: 100€ pagos → 200€
 * dedutíveis, limite 1% do rendimento de Categoria A).
 * Categoria B (regime simplificado): coeficiente por tipo de atividade,
 * com mínimo garantido de 15% do rendimento bruto se superior.
 */
// Mapa "atividade escolhida em Perfil" → chave em tabela.coeficientesSimplificadoB.
// "vendaMercadorias" no Perfil cobre também restauração/alojamento (ver
// i18n.js) — usa-se sempre o coeficiente de vendaMercadorias (0,15), que é
// igual ao de hoteleiraELocalAlojamento nesta tabela.
const CHAVE_COEFICIENTE_POR_ATIVIDADE = {
  servicosGeral: "prestacaoServicosGeral",
  tabelaAnexa151: "prestacaoServicosTabelaAnexa",
  vendaMercadorias: "vendaMercadorias",
  propriedadeIntelectual: "outrosRendimentosCapitaisEPrediais",
  subsidiosNaoExploracao: "subsidiosNaoDestinadosExploracao",
  subsidiosExploracaoOutros: "subsidiosExploracaoEOutros",
  alojamentoLocalContencao: "alojamentoLocalZonaContencao",
  servicosEntidadeRelacionada: "servicosEntidadeRelacionada",
};

function calcularDeducoesEspecificas({
  rendimentoGlobal,
  rubricasPorPessoa,
  tabela,
  coeficienteB,
  atividadesCategoriaB = [],
  quotizacoesOrdemProfissional = [],
  pessoas = [],
}) {
  let deducaoA = 0;
  const detalhePorPessoa = rubricasPorPessoa.map(() => ({
    brutoA: 0, brutoB: 0, brutoTotal: 0, deducaoA: 0, deducaoB: 0, coeficienteB: null,
  }));
  rubricasPorPessoa.forEach((rubricas, i) => {
    for (const r of rubricas) {
      if (r.tipo !== "abono") continue;
      const v = r.valorComRedu ?? r.valorSemRedu ?? 0;
      detalhePorPessoa[i].brutoTotal += v;
      if (r.categoria === "A") detalhePorPessoa[i].brutoA += v;
      if (r.categoria === "B") detalhePorPessoa[i].brutoB += v;
    }
  });
  const majoracao = tabela.majoracaoQuotizacaoSindical ?? { percentagem: 1, limitePercentagemRendimentoBruto: 0.01 };
  rubricasPorPessoa.forEach((rubricas, indicePessoa) => {
    const rendimentoBrutoCategoriaAPessoa = rubricas
      .filter((r) => r.tipo === "abono" && r.categoria === "A")
      .reduce((s, r) => s + (r.valorComRedu ?? r.valorSemRedu ?? 0), 0);
    if (rendimentoBrutoCategoriaAPessoa <= 0) return;

    const quotaSindicalPaga = rubricas
      .filter((r) => r.tipo === "desconto" && r.categoriaSindicato)
      .reduce((s, r) => s + (r.valorComRedu ?? 0), 0);

    // CORRIGIDO 04/09/2026: o limite de 1% aplica-se à quota ANTES da
    // majoração, não ao valor já duplicado — confirmado pelo texto oficial
    // do art.º 25º/1, alínea c) CIRS ("quotizações sindicais... desde que
    // não excedam, em relação a cada sujeito passivo, 1% do rendimento
    // bruto desta categoria, sendo acrescidas de 100%"): primeiro aplica-se
    // o teto de 1% à quota paga, só depois se duplica o que sobra do teto.
    // A versão anterior fazia o inverso (duplicava primeiro, testava o
    // teto depois), o que cortava a dedução sempre que a quota paga já
    // excedia sozinha metade do teto — mesmo quando a quota em si (sem
    // duplicar) estava bem dentro do limite de 1%. Confirmado com uma
    // documento de referência anonimizado (2025): só a ordem correta (teto
    // antes de duplicar) reproduz o valor real de "Deduções Específicas"
    // reportado pela AT.
    const quotaSindicalDentroDoLimite = Math.min(quotaSindicalPaga, rendimentoBrutoCategoriaAPessoa * majoracao.limitePercentagemRendimentoBruto);
    const deducaoSindical = quotaSindicalDentroDoLimite * (1 + majoracao.percentagem);

    // Base da dedução específica (art.º 25º/1, alíneas a) e b), CIRS):
    // 8,54×IAS (valorFixo) por omissão, MAS se as contribuições
    // obrigatórias para regimes de proteção social (Segurança Social) e
    // subsistemas legais de saúde (ADSE, etc.) excederem esse valor fixo,
    // a dedução passa a ser o TOTAL dessas contribuições em vez do valor
    // fixo — não são somadas às duas, é sempre a maior das duas.
    // CORRIGIDO 04/09/2026: até aqui usava-se sempre o valor fixo, nunca
    // esta comparação — confirmado via texto oficial (irs25.aspx: "Se,
    // porém, as contribuições obrigatórias para regimes de proteção
    // social e para subsistemas legais de saúde excederem o limite
    // fixado na alínea a) do número anterior, aquela dedução é pelo
    // montante total dessas contribuições") e via uma Demonstração de
    // Liquidação real (2025): "Deduções Específicas" ali reportada só
    // reconcilia se se usarem as contribuições reais de SS de cada
    // sujeito passivo (ambas acima do valor fixo da tabela desse ano),
    // não o valor fixo.
    // CORRIGIDO 22/09/2026 (2ª volta, com os talões de referência anonimizados): `categoriaADSE` (a linha "Adse (inc.S.Férias e S.Natal) (3,5%)"
    // de cada talão) ENTRA aqui, somada à SS — não fica de fora como uma
    // versão anterior deste comentário concluiu. Prova: somei os 12 talões
    // reais mês a mês — SS e ADSE somadas correspondem à coluna
    // "Contribuições"
    // do quadro 4A da declaração de referência anonimizada. Ou seja, essa coluna oficial
    // já é SS+ADSE combinadas — não é só SS. A tentativa anterior (excluir
    // o ADSE) só "batia certo" porque o script de auditoria dessa sessão
    // usava o valor da coluna "Contribuições" diretamente do documento
    // (já com o ADSE lá dentro) e testava separadamente SOMAR o valor da
    // Ordem profissional (um valor bem mais pequeno, de outra
    // origem) — daí a confusão entre os dois. Ver quotizacoesOrdemProfissional
    // abaixo para a quotização de ordem profissional a sério.
    const contribuicoesObrigatoriasPessoa = rubricas
      .filter((r) => r.tipo === "desconto" && (r.categoriaSS || r.categoriaADSE || r.categoriaSubsistemaSaude))
      .reduce((s, r) => s + (r.valorComRedu ?? 0), 0);
    const baseSemOrdemPessoa = Math.max(tabela.deducaoEspecificaCategoriaA.valorFixo, contribuicoesObrigatoriasPessoa);

    // Quotização para ordem profissional (art.º 25º/4 CIRS) — mecanismo
    // DISTINTO do anterior, e com uma origem de dados DIFERENTE: os valores do quadro 4C (código 422) de uma declaração de referência
    // não aparecem em NENHUM dos 12 talões mensais de 2025 (confirmado
    // linha a linha) — é um valor pago à parte (não por retenção em folha),
    // por isso não pode vir do parser de talões como `categoriaADSE` (essa
    // categoria é a ADSE a sério, ver acima). A pedido do utilizador (22/09/2026:
    // "la ordem profesional... tendrian que estar en el perfil. No todas
    // las personas la tienen"), este valor passa a ser um campo manual por
    // pessoa em Perfil (`pessoas[i].quotizacaoOrdemProfissionalAnual`, €/
    // ano), não algo derivado de rubricas. Eleva o teto da dedução de base
    // até um máximo de 75% de 12×IAS (9×IAS), e só quando esse teto ainda
    // não foi atingido por outra via (ex.: SS+ADSE já acima dele sozinhas,
    // como acontece no caso sintético e da segundo titular — a quotização da Ordem
    // não muda nada no resultado deles, o que bate com a Demonstração de
    // Liquidação real).
    const quotizacaoOrdemProfissionalPessoa = quotizacoesOrdemProfissional[indicePessoa] || 0;
    const tetoElevadoOrdensProfissionais =
      tabela.deducaoEspecificaCategoriaA.tetoElevadoOrdensProfissionais ?? tabela.deducaoEspecificaCategoriaA.valorFixo;
    const baseDeducaoA =
      baseSemOrdemPessoa >= tetoElevadoOrdensProfissionais
        ? baseSemOrdemPessoa
        : Math.min(baseSemOrdemPessoa + quotizacaoOrdemProfissionalPessoa, tetoElevadoOrdensProfissionais);

    const dedAPessoa = baseDeducaoA + Math.max(0, deducaoSindical);
    deducaoA += dedAPessoa;
    detalhePorPessoa[indicePessoa].deducaoA = round2(dedAPessoa);
  });

  // Categoria B: coeficiente aplicado PESSOA A PESSOA (04/09/2026, a pedido
  // do utilizador) — antes desta alteração usava-se um único coeficiente (por
  // omissão, prestacaoServicosGeral=0,35) para o total combinado de
  // Categoria B do agregado, o que estava errado para quem exerce uma
  // atividade da tabela do art.º 151º (coeficiente 0,75). `coeficienteB`
  // continua a existir como override explícito (usado nos testes e por
  // quem quiser forçar um valor) e, quando presente, tem sempre prioridade
  // sobre a atividade escolhida em Perfil — aplicado a TODAS as pessoas por
  // igual, tal como antes.
  let deducaoB = 0;
  let coeficienteBAplicadoResumo = coeficienteB ?? null;
  let acrescimoDespesasB = 0;
  rubricasPorPessoa.forEach((rubricas, i) => {
    const categoriaBPessoa = detalhePorPessoa[i].brutoB;
    if (categoriaBPessoa <= 0) return;
    const chaveAtividade = CHAVE_COEFICIENTE_POR_ATIVIDADE[atividadesCategoriaB[i]];
    const coefPessoa =
      coeficienteB ?? (chaveAtividade && tabela.coeficientesSimplificadoB[chaveAtividade] != null
        ? tabela.coeficientesSimplificadoB[chaveAtividade]
        : tabela.coeficientesSimplificadoB.prestacaoServicosGeral);
    if (coeficienteBAplicadoResumo == null) coeficienteBAplicadoResumo = coefPessoa;
    detalhePorPessoa[i].coeficienteB = coefPessoa;
    // Coletável = coeficiente × bruto (0,95 → 95%, sem dedução mínima
    // garantida). Para 0,75/0,35: se as despesas comprovadas ligadas à
    // atividade forem inferiores a 15% do bruto de serviços, a
    // diferença ACRESCE ao coletável; contribuições obrigatórias para
    // a Segurança Social só deduzem na parte que excede 10% do bruto.
    let coletavelB = categoriaBPessoa * coefPessoa;
    if (coefPessoa === 0.75 || coefPessoa === 0.35) {
      const despesasComprovadas = Number(pessoas[i]?.despesasComprovadasCategoriaBAnual) || 0;
      const exigido = categoriaBPessoa * (tabela.coeficientesSimplificadoB.despesasComprovadasPercentagem ?? 0.15);
      const acrescimo = Math.max(0, exigido - despesasComprovadas);
      acrescimoDespesasB += acrescimo;
      coletavelB += acrescimo;
      const ssB = Number(pessoas[i]?.contribuicoesSegurancaSocialCategoriaBAnual) || 0;
      coletavelB -= Math.max(0, ssB - categoriaBPessoa * 0.1);
    }
    coletavelB = Math.max(0, coletavelB);
    const dedBPessoa = categoriaBPessoa - coletavelB;
    deducaoB += dedBPessoa;
    detalhePorPessoa[i].deducaoB = round2(dedBPessoa);
  });


  return {
    linhaOficial: 2,
    referenciaLegal: "art.º 25º CIRS (Cat. A) / art.º 31º CIRS (Cat. B, regime simplificado)",
    categoriaA: round2(deducaoA),
    categoriaB: round2(deducaoB),
    acrescimoDespesasCategoriaB: round2(acrescimoDespesasB),
    detalhePorPessoa,
    coeficienteBAplicado: coeficienteBAplicadoResumo ?? tabela.coeficientesSimplificadoB.prestacaoServicosGeral,
    total: round2(deducaoA + deducaoB),
  };
}

/**
 * 3. Rendimento Coletável
 * Global − (Deduções Específicas + Perdas a recuperar + Abatimentos)
 */
function calcularRendimentoColetavel({ rendimentoGlobal, deducoesEspecificas, perdasARecuperar = 0, abatimentos = 0 }) {
  const coletavel = rendimentoGlobal.total - deducoesEspecificas.total - perdasARecuperar - abatimentos;
  return {
    linhaOficial: 3,
    referenciaLegal: "art.º 22º CIRS",
    perdasARecuperar: round2(perdasARecuperar),
    abatimentos: round2(abatimentos),
    total: round2(Math.max(coletavel, 0)),
  };
}

/**
 * 4. Ajuste por rendimentos de anos anteriores pagos/colocados à disposição
 * no ano (art.º 74º CIRS — englobamento por "quociente" de anos, para
 * suavizar a progressividade quando o valor se reporta a mais do que um
 * ano). Caso raro (sem campo próprio na UI ainda — só chega aqui se um
 * chamador o passar diretamente), mas modelado com precisão porque uma
 * documento de referência anonimizado (2025) o mostrou em ação e permitiu
 * confirmar as DUAS componentes separadas que o art.º 74º exige:
 *
 * - "quociente" (linha 7 da Demonstração real, "Quociente rendimentos anos
 *   anteriores") — SUBTRAÍDO ao rendimento coletável antes de determinar a
 *   taxa (linha 9: "TOTAL DO RENDIMENTO PARA DETERMINAÇÃO DA TAXA (6+8-7)"),
 *   para não empurrar artificialmente o contribuinte para um escalão mais
 *   alto por causa de um rendimento que na prática se reparte por vários
 *   anos.
 * - "imposto" (linha 13, "Imposto correspondente a rendimentos anos
 *   anteriores") — SOMADO diretamente à Coleta Total (linha 18), depois de
 *   já ter sido calculado à taxa correta (fora do âmbito deste motor: quem
 *   fornece este valor já fez essa conta separadamente, por ano).
 *
 * Aceita tanto um número (legado — tratado como só a componente "quociente",
 * sem "imposto", para não quebrar chamadas antigas) como um objeto
 * `{ quociente, imposto }`.
 */
function calcularAjusteRendimentosAnosAnteriores(input = 0) {
  const { quociente = 0, imposto = 0 } = typeof input === "number" ? { quociente: input, imposto: 0 } : input || {};
  return {
    linhaOficial: 4,
    referenciaLegal: "art.º 74º CIRS",
    quociente: round2(quociente),
    imposto: round2(imposto),
    total: round2(quociente),
  };
}

/**
 * 5. Quociente Familiar (art.º 69.º CIRS, auditoria P0)
 * Conjunta: 2 + 0,3N; separada: 1 + 0,15N por declaração;
 * monoparental/outro titular único: 1 + 0,3N. N = dependentes e
 * ascendentes elegíveis (excluído dependente com pensão de alimentos
 * deduzida). A redução de coleta atribuível a N tem tetos legais,
 * aplicados em calcularImportanciaApurada.
 */
function calcularQuocienteFamiliar({ regime, monoparental = false, numMembros = 0, tabela }) {
  const cfg = tabela.quociente;
  const tipo = regime === "conjunta" ? "conjunta" : regime === "separada" ? "separada" : monoparental ? "monoparental" : "individual";
  const base = tipo === "conjunta" ? cfg.base.conjunta : cfg.base.individual;
  const acrescimo = (cfg.acrescimoPorMembro?.[tipo] ?? 0) * numMembros;
  const tetos = cfg.tetosReducao?.[tipo] ?? [Infinity, Infinity, Infinity];
  const tetoReducao = numMembros === 0 ? 0 : tetos[Math.min(numMembros, 3) - 1];
  return {
    linhaOficial: 5,
    referenciaLegal: "art.º 69.º CIRS",
    tipo,
    base,
    dependentesConsiderados: numMembros,
    somaDependentes: round2(acrescimo),
    tetoReducaoColeta: tetoReducao,
    monoparental: !!monoparental,
    total: round2(base + acrescimo),
  };
}

/**
 * 5-bis. Isenção IRS Jovem (art.º 12º-B CIRS) — ver data/legislacao-2026.js
 * para o texto legal completo (n.os 1, 3, 4, 5, 9) citado a partir do
 * Portal das Finanças. NOVO (24/09/2026, pedido do utilizador).
 *
 * Calculada por TITULAR, não do agregado — idade e "ano do regime" são
 * factos individuais (o teto de 55×IAS é por sujeito passivo). `pessoas`/
 * `rubricasPorPessoa` já vêm alinhados por índice (mesmo padrão de
 * calcularDeducoesEspecificas), por isso funciona automaticamente para
 * cada declaração separada em compararRegimes (só o titular incluído
 * nessa declaração entra na conta), sem precisar de nenhuma divisão.
 *
 * "Ano do regime" (v1, simplificado — ver comentário em
 * data/legislacao-2026.js sobre a pausa do n.º 3-b não modelada):
 * anoFiscal − pessoa.irsJovemAnoInicio + 1. Uma pessoa sem
 * `irsJovemAnoInicio` definido não participa (campo em branco por
 * omissão — nem todos os titulares usam o regime).
 *
 * O valor isento é calculado sobre o rendimento BRUTO de categorias A+B
 * (antes da dedução específica) — o teto de 55×IAS aplica-se ao VALOR
 * ISENTO já calculado (percentagem × rendimento), não ao rendimento
 * elegível em si (n.º 5: "a isenção... com o limite de 55 vezes o valor
 * do IAS").
 */
function calcularIsencaoIrsJovem({ pessoas = [], rubricasPorPessoa = [], tabela, anoFiscal }) {
  const config = tabela.irsJovem;
  const detalhePorPessoa = {};
  let total = 0;
  if (!config) {
    return { referenciaLegal: "art.º 12º-B CIRS", detalhePorPessoa, total: 0 };
  }

  pessoas.forEach((pessoa, indice) => {
    if (!pessoa?.id || !pessoa.irsJovemAnoInicio) return;
    const idade = idadeNoAno(pessoa.dataNascimento, anoFiscal);
    const anoDoRegime = anoFiscal - pessoa.irsJovemAnoInicio + 1;
    const elegivel =
      idade !== null && idade <= config.idadeMaxima && anoDoRegime >= 1 && anoDoRegime <= config.anosRegime;
    if (!elegivel) {
      detalhePorPessoa[pessoa.id] = { elegivel: false, anoDoRegime, idade, percentagem: 0, rendimentoBrutoElegivel: 0, parteIsenta: 0 };
      return;
    }
    const tier = config.tiers.find((t) => anoDoRegime >= t.desde && anoDoRegime <= t.ate);
    const percentagem = tier?.percentagem ?? 0;
    const rubricas = rubricasPorPessoa[indice] ?? [];
    const rendimentoBrutoElegivel = sum(rubricas, (r) =>
      r.tipo === "abono" && config.categoriasElegiveis.includes(r.categoria) ? r.valorComRedu ?? r.valorSemRedu ?? 0 : 0
    );
    const parteIsenta = round2(Math.min(percentagem * rendimentoBrutoElegivel, config.tetoAnual));
    detalhePorPessoa[pessoa.id] = {
      elegivel: true,
      anoDoRegime,
      idade,
      percentagem,
      rendimentoBrutoElegivel: round2(rendimentoBrutoElegivel),
      parteIsenta,
    };
    total = round2(total + parteIsenta);
  });

  return { referenciaLegal: "art.º 12º-B CIRS", detalhePorPessoa, total };
}

/**
 * 6. Importância Apurada
 * (Rendimento Coletável ÷ Quociente) × Taxa marginal − Parcela a Abater,
 * depois × Quociente.
 *
 * IRS Jovem (`isencaoIrsJovem`, 24/09/2026 — ver calcularIsencaoIrsJovem e
 * o texto legal citado em data/legislacao-2026.js): "isenção com
 * progressividade" (art.º 12º-B n.º 4 + art.º 22º n.º 4 CIRS). O
 * rendimento isento NÃO se tira do cálculo do escalão/taxa — o escalão
 * continua a ser encontrado com o rendimento TOTAL (isenção incluída), só
 * a parte não isenta é efetivamente tributada, à taxa MÉDIA (não
 * marginal) que resulta desse rendimento total. Por isso `taxaMedia`
 * abaixo usa sempre `importanciaApuradaSemIsencao`/`rendimentoParaTaxa`
 * (o efeito de todas as parcelas a abater dos escalões anteriores já vem
 * embutido nessa razão) — nunca se recalcula um novo escalão só para a
 * parte tributável, isso subestimaria a taxa de quem tem mais rendimento
 * a somar-se para além da parte isenta.
 */
function coletaComDivisor(rendimentoParaTaxa, divisor, tabela, isencaoIrsJovem) {
  const porDivisor = divisor > 0 ? rendimentoParaTaxa / divisor : 0;
  const escalao = tabela.escaloes.find((e) => porDivisor <= e.limite) ?? tabela.escaloes[tabela.escaloes.length - 1];
  const coleta = Math.max(porDivisor * escalao.taxaMarginal - escalao.parcelaAbater, 0) * divisor;
  if (isencaoIrsJovem > 0 && rendimentoParaTaxa > 0) {
    return { coleta: (coleta / rendimentoParaTaxa) * Math.max(0, rendimentoParaTaxa - isencaoIrsJovem), escalao, porDivisor };
  }
  return { coleta, escalao, porDivisor };
}

function calcularImportanciaApurada({ rendimentoParaTaxa, quociente, tabela, isencaoIrsJovem = 0 }) {
  const comQuociente = coletaComDivisor(rendimentoParaTaxa, quociente.total, tabela, isencaoIrsJovem);
  const rendimentoPorQuociente = comQuociente.porDivisor;
  const escalao = comQuociente.escalao;
  const coletaPorQuociente = quociente.total > 0 ? comQuociente.coleta / quociente.total : 0;
  // Teto legal à redução de coleta atribuível a dependentes/ascendentes.
  let importanciaApurada = comQuociente.coleta;
  let reducaoQuociente = 0;
  if (quociente.total > quociente.base) {
    const semMembros = coletaComDivisor(rendimentoParaTaxa, quociente.base, tabela, isencaoIrsJovem).coleta;
    reducaoQuociente = Math.max(0, semMembros - comQuociente.coleta);
    if (reducaoQuociente > quociente.tetoReducaoColeta) {
      importanciaApurada = semMembros - quociente.tetoReducaoColeta;
    }
  }
  importanciaApurada = round2(Math.max(0, importanciaApurada));

  return {
    linhaOficial: 6,
    referenciaLegal: "art.º 68º CIRS" + (isencaoIrsJovem > 0 ? " + art.º 12º-B CIRS (isenção IRS Jovem, com progressividade)" : ""),
    rendimentoPorQuociente: round2(rendimentoPorQuociente),
    escalaoAplicado: {
      limite: escalao.limite,
      taxaMarginal: escalao.taxaMarginal,
      parcelaAbater: escalao.parcelaAbater,
    },
    coletaPorQuociente: round2(coletaPorQuociente),
    reducaoQuocienteFamiliar: round2(reducaoQuociente),
    tetoReducaoQuociente: quociente.tetoReducaoColeta,
    isencaoIrsJovem: round2(isencaoIrsJovem),
    total: importanciaApurada,
  };
}

/**
 * 6-bis. Taxa adicional de solidariedade (art.º 68º-A CIRS).
 *
 * CORRIGIDO (04/09/2026, auditoria com uma Demonstração de Liquidação
 * real, ano fiscal 2025): em tributação conjunta, o art.º 68º-A/3 CIRS diz
 * expressamente: "No caso de tributação conjunta, o procedimento referido
 * nos números anteriores aplica-se a metade do rendimento coletável, sendo
 * a coleta obtida pela multiplicação do resultado dessa operação por
 * dois." — ou seja, os limiares (80.000€/250.000€) aplicam-se a METADE do
 * rendimento coletável (mesmo mecanismo de "dividir por 2, aplicar taxas,
 * multiplicar de novo por 2" da coleta geral do art.º 68º, embora o art.º
 * 68º-A não remeta para o art.º 69º — é uma regra própria).
 *
 * O código anterior aplicava os escalões ao rendimento coletável TOTAL do
 * casal sem qualquer divisão, o que inflacionava artificialmente a taxa
 * adicional em qualquer declaração conjunta com rendimento coletável entre
 * 80.000€ e 160.000€ (que fica abaixo do limiar depois de dividido por 2,
 * mas ficava acima antes da correção). Bug confirmado com um caso real: um
 * casal com rendimento coletável conjunto abaixo de 160.000€ (portanto
 * abaixo de 80.000€ por sujeito passivo) tinha, na Demonstração de
 * Liquidação real, "Taxa adicional (0,00 x 0,0% + 0,00 x 0%) x 2,00" =
 * 0,00€ — enquanto o motor, antes desta correção, calculava um valor
 * positivo e indevido de taxa adicional para o mesmo caso.
 */
function calcularTaxaSolidariedade({ rendimentoParaTaxa, regime, tabela }) {
  // Art.º 68.º-A: em conjunta aplica-se a metade do coletável e
  // multiplica-se por dois — nunca o quociente familiar completo.
  const divisor = regime === "conjunta" ? 2 : 1;
  const baseDividida = rendimentoParaTaxa / divisor;
  let valorPorUnidade = 0;
  const detalhe = [];
  for (const escalao of tabela.taxaSolidariedade) {
    const baseTributavel = Math.max(
      0,
      Math.min(baseDividida, escalao.ate) - escalao.desde
    );
    if (baseTributavel > 0) {
      const parcial = baseTributavel * escalao.taxa;
      valorPorUnidade += parcial;
      detalhe.push({ desde: escalao.desde, ate: escalao.ate, taxa: escalao.taxa, baseTributavel: round2(baseTributavel), valor: round2(parcial) });
    }
  }
  const valor = valorPorUnidade * divisor;
  return { linhaOficial: "6-A", referenciaLegal: "art.º 68º-A CIRS", divisor, baseDividida: round2(baseDividida), detalhe, total: round2(valor) };
}

/**
 * 7. Coleta Total
 * Importância apurada + taxa de solidariedade + tributações autónomas
 * (capitais não englobados a taxa fixa, se aplicável) + imposto
 * correspondente a rendimentos de anos anteriores (art.º 74º CIRS — linha
 * 13 da documento de referência anonimizado: soma-se diretamente, já calculado
 * à parte, à taxa própria de cada ano a que o rendimento se reporta).
 */
function calcularColetaTotal({ importanciaApurada, taxaSolidariedade, tributacoesAutonomas = 0, tributacaoCapitalAutonoma = 0, impostoAnosAnteriores = 0 }) {
  const total = importanciaApurada.total + taxaSolidariedade.total + tributacoesAutonomas + tributacaoCapitalAutonoma + impostoAnosAnteriores;
  return {
    linhaOficial: 7,
    referenciaLegal: "art.º 68º + 68º-A + 72º + 74º CIRS",
    tributacoesAutonomas: round2(tributacoesAutonomas),
    tributacaoCapitalAutonoma: round2(tributacaoCapitalAutonoma),
    impostoAnosAnteriores: round2(impostoAnosAnteriores),
    total: round2(Math.max(total, 0)),
  };
}

/**
 * 8. Deduções à Coleta
 * Aplica os limites do art.º 78º por categoria, respeitando tetos.
 */
// NOTA (split de 13/10/2026): esta função chegou a ter ~220 linhas com 12+
// categorias de dedução encadeadas (alta complexidade ciclomática) — foi
// dividida em submódulos por categoria sob engine/deducoes/ (saude.js,
// educacao.js, ppr.js, habitacao.js, exigencia-fatura.js,
// despesas-gerais.js, dependentes.js, ascendentes.js, deficiencia.js,
// lares.js, donativos.js, trabalho-domestico.js, limite-agregado.js), cada
// um exportando uma função pura focada numa única categoria + a sua
// referência legal. `calcularDeducoesAColeta` passa a ser só o orquestrador
// que os chama e agrega os resultados — refatoração pura, o cálculo e a
// forma do objeto devolvido são EXATAMENTE os mesmos de antes do split
// (verificado byte a byte contra app/tests/test-engine.mjs).
//
// Exportada (22/09/2026, pedido do utilizador: "podemos replicar as barras de
// progresso do Portal das Finanças?") para poder ser chamada com um
// contexto parcial a partir de ui/ventana-deducoes.js — uma pré-visualização
// em tempo real de "dedução correspondente" por categoria, enquanto o
// utilizador ainda está a preencher os valores, sem esperar pela
// declaração completa (que só existe depois de haver rendimento
// carregado). Os parâmetros de contexto que dependem do rendimento total
// (escalaoAplicado, rendimentoPorQuociente, coletaTotal) têm todos
// omissões seguras — ver comentário junto a cada um abaixo — por isso
// esta função corre com deducoesColeta sozinho, já dando os valores
// corretos para as categorias com teto fixo (saúde, educação, exigência
// de fatura, trabalho doméstico) e para despesasGerais/PPR quando se
// sabe pelo menos o regime (household.regime). Habitação, donativos e o
// limite agregado só ficam definitivos quando chamada com o contexto
// completo (ui/ventana-14.js, a partir de calcularDeclaracao) — por isso
// o ecrã de Deduções mostra esses três com uma nota "confirmado na
// Simulação" em vez de uma barra.
export function calcularDeducoesAColeta({
  deducoesColeta = {},
  dependentes = [],
  pessoas = [],
  ascendentes = [],
  tabela,
  regime,
  monoparental = false,
  anoFiscal,
  rendimentoPorQuociente,
  coletaTotal,
}) {
  const limites = tabela.limitesDeducoes;
  const pessoaPropriaId = pessoas[0]?.id;
  const ctx = { deducoesColeta, limites, regime, pessoaPropriaId };
  const avisos = [];

  const saudeR = calcularDeducaoSaude(ctx);
  const educacaoR = calcularDeducaoEducacao(ctx);
  const habitacaoR = calcularDeducaoHabitacao({ deducoesColeta, limites, tabela, rendimentoPorDivisor: rendimentoPorQuociente, regime });
  const pensoesR = calcularPensoesAlimentos({ deducoesColeta, limites, regime });
  if ((deducoesColeta.pensoesAlimentos || 0) > 0) {
    avisos.push("Pensões de alimentos: só dedutíveis com sentença/acordo homologado e se o beneficiário não integrar o agregado nem gerar outras deduções (art.º 83.º-A CIRS).");
  }
  const exigenciaR = calcularExigenciaFatura(ctx);
  const laresR = calcularDeducaoLares({ pessoas, dependentes, ascendentes, deducoesColeta, limites, regime });
  if (laresR.baseEncargos > 0) {
    avisos.push("Lares: confirme o requisito de rendimento do beneficiário (art.º 84.º CIRS); o teto de 403,75 € é por agregado.");
  }
  const pprR = calcularDeducaoPPR({ deducoesColeta, pessoas, limites, anoFiscal });
  avisos.push(...(pprR.avisos ?? []));
  const donativosR = calcularDonativos({ deducoesColeta, limites, coletaTotal, regime });
  const trabalhoR = calcularTrabalhoDomestico({ deducoesColeta, limites, regime });
  const despesasGeraisR = calcularDespesasGerais({ ...ctx, monoparental });

  const porDependentes = calcularDeducaoDependentes({ dependentes, anoFiscal, limites }).total;
  const porAscendentes = calcularDeducaoAscendentes({ ascendentes, limites }).total;
  const deficiencia = calcularDeducaoDeficiencia({ pessoas, dependentes, limites }).total;
  const duplaTributacao = round2(deducoesColeta.duplaTributacao || 0);

  // Categorias sujeitas ao limite global (art.º 78.º n.º 7), na ordem
  // legal de aplicação quando o limite morde — sem prorrateio.
  const sujeitas = [
    ["saude", saudeR.valor],
    ["educacao", educacaoR.valor],
    ["habitacao", habitacaoR.valor],
    ["pensoesAlimentos", pensoesR.valor],
    ["exigenciaFatura", exigenciaR.valor],
    ["lares", laresR.total],
    ["ppr", pprR.total],
    ["donativos", donativosR.valor],
    ["trabalhoDomestico", trabalhoR.valor],
  ];
  const antesLimiteGlobal = Object.fromEntries(sujeitas.map(([k, v]) => [k, round2(v)]));
  const subtotalSujeitoALimite = round2(sujeitas.reduce((a, [, v]) => a + v, 0));
  const limiteAgregado = calcularLimiteAgregadoDeducoes({
    rendimentoPorQuociente,
    numDependentes: dependentes.length,
    tabela,
    regime,
  });
  const aplicadas = { ...antesLimiteGlobal };
  let restante = limiteAgregado === null || limiteAgregado === Infinity ? Infinity : limiteAgregado;
  for (const [chave] of sujeitas) {
    const aplicado = Math.min(aplicadas[chave], Math.max(restante, 0));
    aplicadas[chave] = round2(aplicado);
    restante = restante === Infinity ? Infinity : round2(restante - aplicado);
  }
  const subtotalAposLimite = round2(Object.values(aplicadas).reduce((a, v) => a + v, 0));
  const limiteAgregadoAplicado = limiteAgregado !== null && limiteAgregado !== Infinity && subtotalSujeitoALimite > limiteAgregado;
  if (regime === "separada" && limiteAgregadoAplicado) {
    avisos.push("Limite global em tributação separada: assumida metade do limite do agregado por declaração (pressuposto sem confirmação oficial expressa).");
  }

  const total = round2(
    subtotalAposLimite + despesasGeraisR.valor + porDependentes + porAscendentes + deficiencia + duplaTributacao
  );

  return {
    linhaOficial: 8,
    referenciaLegal: "art.º 78.º CIRS + art.º 83.º-A (pensões) + art.º 84.º (lares) + art.º 87.º (deficiência) + EBF (PPR/donativos)",
    saude: aplicadas.saude,
    educacao: aplicadas.educacao,
    habitacao: aplicadas.habitacao,
    habitacaoComponente: habitacaoR.componente,
    pensoesAlimentos: aplicadas.pensoesAlimentos,
    exigenciaFatura: aplicadas.exigenciaFatura,
    lares: aplicadas.lares,
    laresSujeitosPassivos: laresR.laresSujeitosPassivos,
    laresAscendentes: laresR.laresAscendentes,
    ppr: aplicadas.ppr,
    pprDetalhePorPessoa: pprR.pprDetalhePorPessoa,
    donativos: aplicadas.donativos,
    trabalhoDomestico: aplicadas.trabalhoDomestico,
    despesasGerais: despesasGeraisR.valor,
    porDependentes: round2(porDependentes),
    porAscendentes,
    deficiencia,
    duplaTributacao,
    antesLimiteGlobal,
    subtotalSujeitoALimite,
    limiteAgregado: limiteAgregado === Infinity || limiteAgregado === null ? null : limiteAgregado,
    limiteAgregadoAplicado,
    avisos,
    total,
    limites: {
      saude: saudeR.teto,
      educacao: educacaoR.teto,
      ppr: pprR.teto,
      habitacao: habitacaoR.teto,
      exigenciaFatura: exigenciaR.teto,
      despesasGerais: despesasGeraisR.teto,
      trabalhoDomestico: trabalhoR.teto,
      donativos: donativosR.teto,
      lares: laresR.teto,
    },
  };
}

/**
 * 9. Coleta Líquida
 * Coleta Total − Deduções à Coleta − Benefício Municipal.
 */
/**
 * Mínimo de existência (art.º 70.º CIRS, auditoria P0): abatimento ao
 * rendimento coletável, por titular, ANTES de escalões e deduções —
 * substitui o antigo piso final aproximado.
 * Por titular elegível (rendimento predominantemente de categorias
 * A/B abrangidas), com bruto RB e deduções específicas elegíveis DE:
 *   L = V − 250/(taxa1×3,60) + limite1/3,60  (V = valor de referência)
 *   RB ≤ V:      abatimento = V − (DE + 250/taxa1)
 *   V < RB ≤ L:  abatimento = [V − 2,60(RB−V)] − (DE + 250/taxa1)
 *   RB > L:      abatimento = [L − limite1 − 1,35(RB−L)] − DE
 *   limitado a [0, RB−DE].
 * Exclusões: bruto total dos titulares > 2,2×14×IAS×n.º titulares, ou
 * rendimento não englobado a taxas liberatórias > 14×IAS×n.º
 * titulares (campo `rendimentoLiberatorioNaoEnglobado`).
 * PRESSUPOSTOS: o bruto por titular é o das rubricas registadas
 * (categorias A/B/E/G); rendimentos isentos/excluídos não registados
 * não entram; DE elegível = dedução específica A + dedução B de
 * coeficientes 0,75/0,35/0,15.
 */
function calcularMinimoExistencia({ deducoesEspecificas, tabela, rendimentoLiberatorioNaoEnglobado = 0 }) {
  const cfg = tabela.minimoExistencia;
  const detalhe = deducoesEspecificas.detalhePorPessoa ?? [];
  const nTitulares = Math.max(detalhe.length, 1);
  const avisos = [];
  if (!cfg?.valorAnual) return { total: 0, detalhePorPessoa: [], avisos };
  const brutoTotal = detalhe.reduce((a, d) => a + d.brutoTotal, 0);
  if (brutoTotal > 2.2 * 14 * cfg.ias * nTitulares) {
    return { total: 0, detalhePorPessoa: [], avisos, excluido: "bruto_total" };
  }
  if ((rendimentoLiberatorioNaoEnglobado || 0) > 14 * cfg.ias * nTitulares) {
    return { total: 0, detalhePorPessoa: [], avisos, excluido: "liberatorio" };
  }
  const V = cfg.valorAnual;
  const limite1 = tabela.escaloes[0].limite;
  const taxa1 = tabela.escaloes[0].taxaMarginal;
  const despGeraisRef = cfg.limiteDespesasGeraisReferencia ?? 250;
  const L = V - despGeraisRef / (taxa1 * 3.6) + limite1 / 3.6;
  let total = 0;
  const detalhePorPessoa = detalhe.map((d) => {
    const brutoBElegivel = [0.75, 0.35, 0.15].includes(d.coeficienteB) ? d.brutoB : 0;
    const predominante = d.brutoTotal > 0 && (d.brutoA + brutoBElegivel) / d.brutoTotal > 0.5;
    if (!predominante) return { abatimento: 0, elegivel: false };
    const RB = d.brutoTotal;
    const DE = d.deducaoA + (brutoBElegivel > 0 ? d.deducaoB : 0);
    let abatimento;
    if (RB <= V) abatimento = V - (DE + despGeraisRef / taxa1);
    else if (RB <= L) abatimento = V - 2.6 * (RB - V) - (DE + despGeraisRef / taxa1);
    else abatimento = L - limite1 - 1.35 * (RB - L) - DE;
    abatimento = Math.max(0, Math.min(abatimento, RB - DE));
    total += abatimento;
    return { abatimento: round2(abatimento), elegivel: true, rendimentoBruto: round2(RB), deducoesElegiveis: round2(DE) };
  });
  return { total: round2(total), limiarL: round2(L), detalhePorPessoa, avisos };
}

// CORRIGIDO (04/09/2026, auditoria com uma Demonstração de Liquidação
// real, ano fiscal 2025): a "participação variável no IRS" (Lei das
// Finanças Locais, art.º 26º) incide sobre a coleta JÁ NET das deduções à
// coleta, não sobre a coleta total bruta — confirma-se pela própria ordem
// da fórmula oficial "COLETA LÍQUIDA (18 - 19 - 20 (>=0) + 21)": a linha
// 20 (Benefício Municipal) é aplicada depois da 19 (Deduções à Coleta) já
// ter saído do valor, não antes. Testado com o caso real: o valor de
// benefício municipal reportado pela AT só reconcilia (dentro de
// cêntimos, considerando a taxa exata do município variar ligeiramente
// à volta da etiqueta arredondada "0,30%") se a percentagem incidir sobre
// (coleta total − deduções à coleta), não sobre a coleta total sozinha —
// que era a base usada antes desta correção, e que inflacionava o
// benefício em cerca de 15% neste caso.
function calcularColetaLiquida({ coletaTotal, deducoesAColeta, tabela, participacaoMunicipal }) {
  // Benefício municipal = (5% − participação retida pelo município) ×
  // coleta após deduções do art.º 78.º n.º 1. Sem participação
  // indicada assume-se 5% (sem benefício) — nunca se inventa desconto.
  // Só com declaração entregue no prazo; domicílio fiscal do 1.º
  // titular. As deduções não geram reembolso por si: piso 0.
  const base = Math.max(coletaTotal.total - deducoesAColeta.total, 0);
  const participacao = participacaoMunicipal == null
    ? tabela.beneficioMunicipalMaximo
    : Math.min(Math.max(participacaoMunicipal, 0), tabela.beneficioMunicipalMaximo);
  const beneficioMunicipal = round2(base * (tabela.beneficioMunicipalMaximo - participacao));
  const total = Math.max(base - beneficioMunicipal, 0);
  return {
    linhaOficial: 9,
    referenciaLegal: "art.º 78.º CIRS + Lei das Finanças Locais (benefício municipal)",
    beneficioMunicipal,
    participacaoMunicipal: participacao,
    total: round2(total),
  };
}

/**
 * 10. Retenções na Fonte acumuladas
 * Soma das rubricas de desconto com incidência de IRS de todos os
 * documentos carregados (Real) + a projeção dos meses em falta.
 */
function calcularRetencoesAcumuladas(rubricasPorPessoa) {
  let total = 0;
  for (const rubricas of rubricasPorPessoa) {
    for (const r of rubricas) {
      if (r.tipo === "desconto" && (r.categoriaIRS || r.codigoTipo === "irs")) {
        total += r.valorComRedu ?? r.valorSemRedu ?? 0;
      }
    }
  }
  return {
    linhaOficial: 10,
    referenciaLegal: "art.º 98º a 101º CIRS (retenção na fonte)",
    total: round2(total),
  };
}

/**
 * 11. Resultado final.
 * IMPOSTOS APURADOS = Coleta Líquida − (Pagamentos por Conta + Retenções
 * na Fonte) — fórmula confirmada linha a linha contra uma Demonstração de
 * Liquidação real (linha 25: "22 - (23 + 24)"). `pagamentosPorConta`
 * (linha 23) é um campo que faltava por completo até esta auditoria
 * (03/09/2026) — relevante sobretudo para quem tem rendimentos de
 * Categoria B (recibos verdes) e faz adiantamentos trimestrais de IRS ao
 * longo do ano; até aqui só as retenções na fonte (linha 24, tipicamente
 * Categoria A) eram subtraídas.
 */
function calcularResultado({ coletaLiquida, retencoesAcumuladas, pagamentosPorConta = 0 }) {
  const diferenca = round2(coletaLiquida.total - pagamentosPorConta - retencoesAcumuladas.total);
  // Art.º 95.º CIRS: sem cobrança se o valor a pagar for < 25 €; sem
  // reembolso se o valor a devolver for < 10 €.
  let tipo;
  let valor;
  let explicacao = null;
  if (diferenca > 0 && diferenca < 25) {
    tipo = "sem_cobranca_minimo";
    valor = 0;
    explicacao = `Valor apurado de ${diferenca.toFixed(2)} € a pagar: sem cobrança por ser inferior a 25 € (art.º 95.º CIRS).`;
  } else if (diferenca < 0 && Math.abs(diferenca) < 10) {
    tipo = "sem_reembolso_minimo";
    valor = 0;
    explicacao = `Valor apurado de ${Math.abs(diferenca).toFixed(2)} € a devolver: sem reembolso por ser inferior a 10 € (art.º 95.º CIRS).`;
  } else if (diferenca === 0) {
    tipo = "sem_valor";
    valor = 0;
  } else {
    tipo = diferenca < 0 ? "a_devolver" : "a_pagar";
    valor = Math.abs(diferenca);
  }
  return {
    linhaOficial: 11,
    referenciaLegal: "art.º 95.º CIRS (mínimos de cobrança/reembolso)",
    pagamentosPorConta: round2(pagamentosPorConta),
    diferencaApurada: diferenca,
    explicacao,
    tipo,
    valor,
  };
}

// Sinal económico do resultado: + reembolso, − pagamento, 0 mínimos.
function sinalResultado(r) {
  if (r.tipo === "a_devolver") return r.valor;
  if (r.tipo === "a_pagar") return -r.valor;
  return 0;
}

/**
 * Corre a cadeia completa 1→11 para UMA declaração (individual, conjunta,
 * ou separada de uma das pessoas).
 *
 * @param {Object} input
 * @param {number} input.anoFiscal
 * @param {string} input.regime - "individual" | "conjunta" | "separada"
 * @param {Array<Array<Object>>} input.rubricasPorPessoa - rubricas de cada pessoa incluída
 * @param {Array<Object>} input.dependentes - dependentes atribuídos a esta declaração
 * @param {Object} input.deducoesColeta - { saude, educacao, ppr, habitacao, exigenciaFaturaRestauracao,
 *   exigenciaFaturaReparacaoAutomovel, exigenciaFaturaPassesMensais, exigenciaFaturaOutras, despesasGerais,
 *   duplaTributacao, maisValias }
 * @param {number} [input.coeficienteB] - override do coeficiente simplificado B
 * @param {number} [input.percentagemMesesReais] - 0..1, fiabilidade da projeção
 * @param {string} [input.dataReferencia]
 */
export function calcularDeclaracao(input) {
  const {
    anoFiscal,
    regime,
    rubricasPorPessoa,
    dependentes = [],
    // pessoas/ascendentes (04/09/2026): só quem está incluído NESTA
    // declaração (1 sujeito passivo em regime separada, 2 em conjunta) —
    // usados apenas para a dedução de deficiência do(s) sujeito(s)
    // passivo(s) e de ascendentes a cargo (ver calcularDeducoesAColeta).
    // Omissos por omissão para não quebrar chamadas existentes que ainda
    // não passam isto.
    pessoas = [],
    ascendentes = [],
    deducoesColeta = {},
    coeficienteB,
    perdasARecuperar = 0,
    abatimentos = 0,
    ajusteRendimentosAnosAnteriores = 0,
    tributacoesAutonomas = 0,
    pagamentosPorConta = 0,
    participacaoMunicipal,
    situacaoAgregado,
    monoparental: monoparentalExplicito,
    percentagemMesesReais = 0,
    dataReferencia,
  } = input;

  const tabela = obterTabelaFiscal(anoFiscal, dataReferencia);

  const rendimentoGlobal = calcularRendimentoGlobal(rubricasPorPessoa);
  // `pessoas` está alinhado por índice com `rubricasPorPessoa` em todos os
  // chamadores atuais (ver ui/ventana-14.js e compararRegimes) — usado aqui
  // só para ler `atividadeCategoriaB` de cada pessoa, índice a índice.
  const atividadesCategoriaB = pessoas.map((p) => p?.atividadeCategoriaB);
  // Quotização anual à ordem profissional (art.º 25º/4 CIRS) — campo manual
  // por pessoa em Perfil, não derivado de rubricas (ver comentário completo
  // em calcularDeducoesEspecificas): não todas as pessoas pertencem a uma
  // ordem profissional, por isso fica em branco/0 por omissão.
  const quotizacoesOrdemProfissional = pessoas.map((p) => p?.quotizacaoOrdemProfissionalAnual ?? 0);
  const deducoesEspecificas = calcularDeducoesEspecificas({
    rendimentoGlobal,
    rubricasPorPessoa,
    tabela,
    coeficienteB,
    atividadesCategoriaB,
    quotizacoesOrdemProfissional,
    pessoas,
  });

  // Elegibilidade (auditoria P0): só dependentes/ascendentes elegíveis
  // contam para dedução fixa e quociente; dependente com pensão de
  // alimentos deduzida fica fora de ambos (art.º 83.º-A).
  const avalDep = avaliarDependentes(dependentes, anoFiscal, tabela);
  const avalAsc = avaliarAscendentes(ascendentes);
  const dependentesElegiveis = avalDep.elegiveis.filter((d) => !d.pensaoAlimentosDeduzida);
  const ascendentesElegiveis = avalAsc.elegiveis;
  const avisos = [...avalDep.avisos, ...avalAsc.avisos];
  if (avalDep.elegiveis.some((d) => d.pensaoAlimentosDeduzida)) {
    avisos.push("Dependente com pensão de alimentos deduzida: excluído da dedução fixa e do quociente familiar.");
  }

  // Monoparental: titular único (não casado/união de facto em separada
  // nem conjunta) com pelo menos um dependente elegível.
  const monoparental =
    regime !== "conjunta" &&
    regime !== "separada" &&
    situacaoAgregado !== "casal" &&
    dependentesElegiveis.length >= 1 &&
    (monoparentalExplicito === true || situacaoAgregado === "divorciado_dependentes" || situacaoAgregado === "solteiro" || situacaoAgregado === undefined);

  const minimoExistencia = calcularMinimoExistencia({
    deducoesEspecificas,
    tabela,
    rendimentoLiberatorioNaoEnglobado: deducoesColeta.rendimentoLiberatorioNaoEnglobado || 0,
  });
  const rendimentoColetavelResult = calcularRendimentoColetavel({
    rendimentoGlobal,
    deducoesEspecificas,
    perdasARecuperar,
    abatimentos: abatimentos + minimoExistencia.total,
  });
  rendimentoColetavelResult.minimoExistencia = minimoExistencia;
  const ajusteAnosAnteriores = calcularAjusteRendimentosAnosAnteriores(ajusteRendimentosAnosAnteriores);
  const quociente = calcularQuocienteFamiliar({
    regime,
    monoparental,
    numMembros: dependentesElegiveis.length + ascendentesElegiveis.length,
    tabela,
  });
  // Linha 9 da Demonstração real: "TOTAL DO RENDIMENTO PARA DETERMINAÇÃO DA
  // TAXA (6+8-7)" — o rendimento coletável, ajustado pelo "quociente" de
  // rendimentos de anos anteriores (ver calcularAjusteRendimentosAnosAnteriores),
  // é a base usada para determinar a taxa marginal (linha 6) E a taxa
  // adicional de solidariedade (linha 6-A) — nunca o rendimento coletável
  // "cru". Rendimentos isentos englobados para determinação da taxa
  // (linha 8 da Demonstração) ainda não têm campo próprio no motor (caso
  // raro, sem UI) — tratados como 0.
  const rendimentoParaTaxa = Math.max(0, rendimentoColetavelResult.total - ajusteAnosAnteriores.quociente);
  const isencaoIrsJovem = calcularIsencaoIrsJovem({ pessoas, rubricasPorPessoa, tabela, anoFiscal });
  const importanciaApurada = calcularImportanciaApurada({
    rendimentoParaTaxa,
    quociente,
    tabela,
    isencaoIrsJovem: isencaoIrsJovem.total,
  });
  const taxaSolidariedade = calcularTaxaSolidariedade({ rendimentoParaTaxa, regime, tabela });
  // Mais-valias e rendimentos de capitais não englobados (art.º 72º/1
  // CIRS) — tributados autonomamente à taxa fixa da tabela (28% em 2026,
  // confirmado por fonte primária, ver legislacao-2026.js), fora do
  // englobamento progressivo. Introduzido como campo próprio e desacoplado
  // do fluxo de rubricas de categoria E/G (que continua a englobar-se
  // normalmente via rendimentoGlobal.categoriaEG, para quem optar por essa
  // via manual no ecrã de confirmação).
  const tributacaoCapitalAutonoma = round2((deducoesColeta.maisValias || 0) * (tabela.taxaAutonomaMaisValias ?? 0.28));
  const coletaTotal = calcularColetaTotal({
    importanciaApurada,
    taxaSolidariedade,
    tributacoesAutonomas,
    tributacaoCapitalAutonoma,
    impostoAnosAnteriores: ajusteAnosAnteriores.imposto,
  });
  // RC* para limite global/habitação: coletável por divisor base
  // (2 em conjunta, 1 nos restantes), não pelo quociente familiar.
  const rendimentoPorDivisorBase = rendimentoParaTaxa / (regime === "conjunta" ? 2 : 1);
  const deducoesAColeta = calcularDeducoesAColeta({
    deducoesColeta,
    dependentes: dependentesElegiveis,
    pessoas,
    ascendentes: ascendentesElegiveis,
    tabela,
    regime,
    monoparental,
    anoFiscal,
    rendimentoPorQuociente: rendimentoPorDivisorBase,
    coletaTotal: coletaTotal.total,
  });
  avisos.push(...(deducoesAColeta.avisos ?? []));
  const coletaLiquida = calcularColetaLiquida({
    coletaTotal,
    deducoesAColeta,
    tabela,
    participacaoMunicipal,
  });
  const retencoesAcumuladas = calcularRetencoesAcumuladas(rubricasPorPessoa);
  const resultado = calcularResultado({ coletaLiquida, retencoesAcumuladas, pagamentosPorConta });

  return {
    anoFiscal,
    regime,
    tabelaUsada: { anoFiscal: tabela.anoFiscal, vigenciaDesde: tabela.vigenciaDesde, confirmado: tabela.confirmado },
    percentagemMesesReais,
    monoparental,
    avisos: [...new Set(avisos)],
    linhas: {
      1: rendimentoGlobal,
      2: deducoesEspecificas,
      3: rendimentoColetavelResult,
      4: ajusteAnosAnteriores,
      5: quociente,
      "5B": isencaoIrsJovem,
      6: importanciaApurada,
      "6A": taxaSolidariedade,
      7: coletaTotal,
      8: deducoesAColeta,
      9: coletaLiquida,
      10: retencoesAcumuladas,
      11: resultado,
    },
    resultado,
  };
}

// CORRIGIDO 21/09/2026 (pergunta do utilizador: "Por qué sale mejor hacer las
// declaraciones por separado en vez de juntos?"): `inputBase.deducoesColeta`
// é um único formulário "household" (saúde, educação, PPR, habitação,
// exigência de fatura, trabalho doméstico, donativos, dupla tributação) —
// não temos, na app, o NIF de quem pagou cada despesa, por isso não
// sabemos "de quem" é cada valor. Até esta correção, `compararRegimes`
// passava esse MESMO objeto, com os MESMOS valores completos, às três
// chamadas (conjunta, separadaA, separadaB) — o que significava que, em
// modo separada, CADA titular via reconhecida a totalidade das despesas
// do casal, como se cada um as tivesse pago duas vezes. Confirmado com um
// caso sintético: saúde, educação e exigência de fatura
// (250€) apareciam INTEGRALMENTE tanto na declaração A como na B — o
// dobro do que o casal realmente gastou — e ainda por cima cada metade
// ficava sujeita ao teto do art.º 78º n.º 7/8 calculado sobre o
// rendimento INDIVIDUAL de cada titular (mais baixo que o rendimento por
// quociente da conjunta), o que ampliava ainda mais a vantagem artificial
// da separada. A dedução por dependentes/ascendentes já não sofre disto
// (é atribuída via `dependentesAtribuidos`/`ascendentesAtribuidos`, não
// via `deducoesColeta`), nem despesasGerais (o teto already soma
// "casal" = 2× "solteiro", por isso dividir por dois dá o mesmo total
// capado). Para as restantes rubricas partilhadas, a divisão 50/50 abaixo
// é a aproximação mais razoável sem sabermos o NIF de cada fatura — dá a
// cada declaração separada metade do que o casal declarou, em vez do
// total duplicado.
// ATUALIZADO (20/10/2026, pedido do utilizador: ecrã de Deduções por pessoa —
// "yo tengo mi e-factura y segundo titular el suyo"): agora que saúde/educação/
// despesas gerais/exigência de fatura sabem de QUEM é cada valor
// (`*PorPessoa`, ver engine/deducoes/ e engine/numero.js:somaMapa), a
// declaração separada de cada titular já não precisa de adivinhar por
// "metade" — filtra-se o mapa dessa pessoa pelos SEUS próprios ids (o
// titular + os dependentes atribuídos a ELE nesse cenário, via
// `dependentesAtribuidos`), o que é estritamente mais exato do que a
// aproximação 50/50 antiga. Os campos antigos (ainda não migrados) são a
// ÚNICA coisa que continua a dividir por metade — é a aproximação mais
// razoável sem saber de quem é cada um (ver histórico abaixo); assim que
// o utilizador abre o novo ecrã de Deduções, migram para os mapas e
// deixam de passar por aqui.
function deducoesColetaParaSeparada(deducoesColeta = {}, pessoa, dependentesAtribuidos = []) {
  // O motor, em regime separada, já aplica metade dos tetos do
  // agregado e pondera bases (próprias 100%, dependentes 50%, campos
  // legados do agregado a metade). Aqui só se filtram os mapas por
  // pessoa para esta declaração e se reparte o que é do agregado sem
  // dono conhecido (mais-valias não englobadas).
  const idsPermitidos = new Set(
    [pessoa ? `p:${pessoa.id}` : null, ...dependentesAtribuidos.map((d) => `d:${d.id}`)].filter(Boolean)
  );
  const filtrarMapa = (mapa) => Object.fromEntries(Object.entries(mapa || {}).filter(([chave]) => idsPermitidos.has(chave)));
  const mapas = [
    "saudePorPessoa", "educacaoPorPessoa", "despesasGeraisPorPessoa",
    "exigenciaFaturaRestauracaoPorPessoa", "exigenciaFaturaReparacaoAutomovelPorPessoa",
    "exigenciaFaturaPassesMensaisPorPessoa", "exigenciaFaturaOutrasPorPessoa",
    "exigenciaFaturaImprensaPorPessoa", "exigenciaFaturaMedicamentosVeterinariosPorPessoa",
    "exigenciaFaturaDesportoPorPessoa", "exigenciaFaturaCulturaPorPessoa",
  ];
  const resultado = { ...deducoesColeta, maisValias: (deducoesColeta.maisValias || 0) / 2 };
  for (const mapa of mapas) resultado[mapa] = filtrarMapa(deducoesColeta[mapa]);
  return resultado;
}

/**
 * Modo comparação automática: corre a cadeia duas vezes com os mesmos
 * dados de base — conjunta vs. separada A + separada B — e devolve os
 * dois resultados lado a lado, com o mais vantajoso assinalado.
 *
 * @param {Object} inputBase - tudo o que calcularDeclaracao precisa, EXCETO regime/rubricasPorPessoa/dependentes
 * @param {Object} pessoaA - { rubricas, dependentesAtribuidos }
 * @param {Object} pessoaB - { rubricas, dependentesAtribuidos }
 * @param {Array<Object>} todosDependentes - lista completa para o cenário conjunto
 */
// pessoaA/pessoaB podem trazer também `.pessoa` (o registo da própria
// pessoa, para a dedução de deficiência do sujeito passivo — art.º 87º
// CIRS) e `.ascendentesAtribuidos` (mesmo padrão de dependentesAtribuidos,
// para a dedução de ascendentes a cargo — art.º 78º-A). `todosAscendentes`
// (04/09/2026, novo 5º parâmetro) segue o mesmo padrão de todosDependentes
// para o cenário conjunto. Tudo opcional, para não quebrar chamadas
// existentes que ainda não passam isto.
export function compararRegimes(inputBase, pessoaA, pessoaB, todosDependentes, todosAscendentes = []) {
  const conjunta = calcularDeclaracao({
    ...inputBase,
    regime: "conjunta",
    rubricasPorPessoa: [pessoaA.rubricas, pessoaB.rubricas],
    dependentes: todosDependentes,
    pessoas: [pessoaA.pessoa, pessoaB.pessoa].filter(Boolean),
    ascendentes: todosAscendentes,
  });

  const separadaA = calcularDeclaracao({
    ...inputBase,
    pagamentosPorConta: (inputBase.pagamentosPorConta || 0) / 2,
    deducoesColeta: deducoesColetaParaSeparada(inputBase.deducoesColeta, pessoaA.pessoa, pessoaA.dependentesAtribuidos ?? []),
    regime: "separada",
    rubricasPorPessoa: [pessoaA.rubricas],
    dependentes: pessoaA.dependentesAtribuidos ?? [],
    pessoas: [pessoaA.pessoa].filter(Boolean),
    ascendentes: pessoaA.ascendentesAtribuidos ?? [],
  });

  const separadaB = calcularDeclaracao({
    ...inputBase,
    pagamentosPorConta: (inputBase.pagamentosPorConta || 0) / 2,
    deducoesColeta: deducoesColetaParaSeparada(inputBase.deducoesColeta, pessoaB.pessoa, pessoaB.dependentesAtribuidos ?? []),
    regime: "separada",
    rubricasPorPessoa: [pessoaB.rubricas],
    dependentes: pessoaB.dependentesAtribuidos ?? [],
    pessoas: [pessoaB.pessoa].filter(Boolean),
    ascendentes: pessoaB.ascendentesAtribuidos ?? [],
  });

  const totalSeparado = sinalResultado(separadaA.resultado) + sinalResultado(separadaB.resultado);
  const totalConjunto = sinalResultado(conjunta.resultado);

  const maisVantajoso = totalConjunto >= totalSeparado ? "conjunta" : "separada";
  const diferenca = Math.abs(round2(totalConjunto - totalSeparado));

  return {
    conjunta,
    separada: { A: separadaA, B: separadaB, total: round2(totalSeparado) },
    maisVantajoso,
    diferenca,
  };
}

/**
 * Oportunidades de poupança fiscal — v1: só PPR (Plano Poupança-Reforma,
 * art.º 78º CIRS). Pedido do utilizador (02/09/2026): detetar quando um
 * sujeito passivo ainda não esgotou um benefício fiscal disponível e
 * mostrar quanto poderia poupar.
 *
 * Em vez de duplicar as regras de dedução/mínimo de existência/teto de
 * coleta aqui, reutiliza-se o próprio motor: corre-se `calcularDeclaracao`
 * outra vez com o mesmo input, só trocando `deducoesColeta.ppr` pelo valor
 * que atinge o teto legal, e compara-se a linha 11 (Resultado) das duas
 * simulações. Isto garante que a poupança estimada respeita tudo o que já
 * está implementado (mínimo de existência, teto de coleta líquida a 0,
 * etc.) sem risco de o número mostrado aqui divergir do motor real.
 *
 * NÃO é aconselhamento financeiro — é uma simulação "e se" com os mesmos
 * dados já introduzidos pelo utilizador, para que ele decida por si.
 *
 * @param {Object} input - o mesmo objeto passado a calcularDeclaracao.
 * @param {Object} [resultadoAtual] - se já tiver sido calculado, evita
 *   recalcular a declaração atual (poupa 1 das 2 chamadas ao motor).
 * @returns {null|{tipo:"ppr", entregaNecessaria:number, poupancaEstimada:number, tetoAnual:number}}
 */
export function detectarOportunidadePPR(input, resultadoAtual) {
  const { anoFiscal, deducoesColeta = {}, pessoas = [], dataReferencia } = input;
  const tabela = obterTabelaFiscal(anoFiscal, dataReferencia);
  const limitesPpr = tabela.limitesDeducoes.ppr;
  if (!limitesPpr) return null;

  // Teto real por idade do titular (31/12) — auditoria P0.

  // CORRIGIDO (24/09/2026, mesma correção de calcularDeducoesAColeta): o
  // teto é por titular, não do agregado — por isso, em vez de um único
  // "quanto falta entregar" para um plafond combinado, sugere-se a
  // entrega ao 1º titular que ainda não esgotou o SEU próprio teto (v1 —
  // não distribui a sugestão entre os dois, só aponta a próxima entrega
  // que ainda traz poupança). Se ambos já estiverem no limite, não há
  // nada a sugerir.
  const pprPorPessoaMapa = deducoesColeta.pprPorPessoa || {};
  const usaValorLegadoPpr = Object.keys(pprPorPessoaMapa).length === 0 && (deducoesColeta.ppr || 0) > 0;
  const titulares = pessoas.length ? pessoas : [{ id: "household" }];
  const titularComEspaco = titulares.find((titular, indice) => {
    const contributo = usaValorLegadoPpr && indice === 0 ? deducoesColeta.ppr || 0 : pprPorPessoaMapa[titular.id] || 0;
    return contributo * limitesPpr.percentagem < tetoPprPorIdade(titular, anoFiscal, tabela.limitesDeducoes).teto;
  });
  if (!titularComEspaco) return null; // todos os titulares já no seu limite
  const tetoPorTitular = tetoPprPorIdade(titularComEspaco, anoFiscal, tabela.limitesDeducoes).teto;

  const pprAtualTitular =
    usaValorLegadoPpr && titulares[0]?.id === titularComEspaco.id
      ? deducoesColeta.ppr || 0
      : pprPorPessoaMapa[titularComEspaco.id] || 0;
  const entregaNecessaria = round2(tetoPorTitular / limitesPpr.percentagem - pprAtualTitular);

  const declaracaoAtual = resultadoAtual ?? calcularDeclaracao(input);
  // Margem do limite global: não sugerir entrega cuja dedução seria
  // cortada pelo art.º 78.º n.º 7.
  const linha8 = declaracaoAtual.linhas?.[8];
  let entregaSugerida = entregaNecessaria;
  if (linha8?.limiteAgregado != null) {
    const margem = Math.max(0, linha8.limiteAgregado - (linha8.subtotalSujeitoALimite ?? 0));
    entregaSugerida = round2(Math.min(entregaNecessaria, margem / limitesPpr.percentagem));
    if (entregaSugerida <= 0) return null;
  }
  const declaracaoComPPR = calcularDeclaracao({
    ...input,
    deducoesColeta: {
      ...deducoesColeta,
      pprPorPessoa: { ...pprPorPessoaMapa, [titularComEspaco.id]: pprAtualTitular + entregaSugerida },
    },
  });

  const poupancaEstimada = round2(sinalResultado(declaracaoComPPR.resultado) - sinalResultado(declaracaoAtual.resultado));
  if (poupancaEstimada <= 0) return null; // sem coleta suficiente para beneficiar

  return {
    tipo: "ppr",
    entregaNecessaria: entregaSugerida,
    poupancaEstimada,
    tetoAnual: tetoPorTitular,
    pprAtual: pprAtualTitular,
    titularNome: titulares.length > 1 ? titularComEspaco.nome : null,
  };
}

/**
 * Oportunidades de poupança fiscal — fase 2: mais-valias/rendimentos de
 * capitais (art.º 72º CIRS). Quem tem `deducoesColeta.maisValias` > 0 está
 * a ser tributado à taxa autónoma fixa (28%). A lei permite, em alternativa,
 * OPTAR pelo englobamento — somar esse valor ao rendimento global e ser
 * tributado à taxa progressiva normal (com o benefício do quociente
 * familiar). Para quem tem rendimento baixo/médio, isso pode sair mais
 * barato do que os 28% fixos.
 *
 * Tal como o PPR, reutiliza-se o motor em vez de duplicar regras: simula-se
 * o englobamento através do MESMO mecanismo que a Ventana Deduções já
 * expõe para quem quiser fazer isto manualmente (uma rubrica sintética de
 * Categoria G somada a rubricasPorPessoa, com `deducoesColeta.maisValias`
 * a zero para não haver dupla tributação) e compara-se o resultado final.
 *
 * SIMPLIFICAÇÃO v1, documentada: não modela o englobamento OBRIGATÓRIO
 * (que a lei impõe acima de certos limiares de rendimento, nem a exclusão
 * parcial de 50% para mais-valias imobiliárias de habitação própria e
 * permanente reinvestida) — compara só as duas hipóteses simples
 * (tudo autónomo vs. tudo englobado) para o valor introduzido pelo
 * utilizador. Isto é suficiente para dar uma direção (vale a pena
 * perguntar ao contabilista?), não para preencher a declaração sem
 * verificar o enquadramento exato do caso.
 *
 * @param {Object} input - o mesmo objeto passado a calcularDeclaracao.
 * @param {Object} [resultadoAtual] - se já tiver sido calculado, evita
 *   recalcular a declaração atual.
 * @returns {null|{tipo:"maisValias", valorMaisValias:number, poupancaEstimada:number}}
 */
export function detectarOportunidadeMaisValias(input, resultadoAtual) {
  const { deducoesColeta = {}, rubricasPorPessoa } = input;
  const valorMaisValias = deducoesColeta.maisValias || 0;
  if (valorMaisValias <= 0) return null;

  const declaracaoAtual = resultadoAtual ?? calcularDeclaracao(input);

  const rubricasEnglobadas = rubricasPorPessoa.map((rubricas) => [...rubricas]);
  if (rubricasEnglobadas.length === 0) rubricasEnglobadas.push([]);
  rubricasEnglobadas[0] = [
    ...rubricasEnglobadas[0],
    { categoria: "G", tipo: "abono", descricao: "Mais-valias (englobadas — simulação)", valorComRedu: valorMaisValias },
  ];
  const declaracaoEnglobada = calcularDeclaracao({
    ...input,
    rubricasPorPessoa: rubricasEnglobadas,
    deducoesColeta: { ...deducoesColeta, maisValias: 0 },
  });

  const poupancaEstimada = round2(sinalResultado(declaracaoEnglobada.resultado) - sinalResultado(declaracaoAtual.resultado));
  if (poupancaEstimada <= 0) return null; // taxa autónoma já é a melhor opção

  return { tipo: "maisValias", valorMaisValias, poupancaEstimada };
}

/**
 * Sugestões para reduzir o valor a pagar — pedido do utilizador
 * (03/09/2026): "en el simulador, podriamos colocar estrategias para
 * quien le toca pagar [...] me gustaria tener alguna sugerencia de lo que
 * podria hacer para pagar menos". Ativa-se só quando o resultado final é
 * "a pagar" — não faz sentido mostrar isto quando já há reembolso.
 *
 * V1 deliberadamente simples: ao contrário de detectarOportunidadePPR e
 * detectarOportunidadeMaisValias, a maioria destas sugestões NÃO recalcula
 * o motor — são pistas gerais (algumas condicionadas ao que já se sabe do
 * agregado) em vez de simulações "e se" com um valor de poupança exato,
 * porque nem todas têm uma alavanca modelável dentro da app (ex: pedir
 * mais retenção ao empregador não é algo que a app calcule, é um pedido
 * fora da app). A exceção seria uma futura v2 com poupança estimada por
 * sugestão, à semelhança do PPR — fica por fazer aqui de propósito, para
 * não prometer precisão que a sugestão não tem.
 *
 * NÃO é aconselhamento fiscal certificado — ver disclaimer geral da app;
 * cada sugestão devolvida deve ser sempre confirmada com um contabilista.
 *
 * @param {Object} declaracao - resultado de calcularDeclaracao (só precisa
 *   de .resultado.tipo e .resultado.valor).
 * @param {Object} contexto - { household, deducoesColeta, mesesRestantes }
 *   mesesRestantes (04/09/2026, pedido do utilizador ao ver as tabelas oficiais
 *   de retenção na fonte — ver conversa): quantos meses do ano fiscal
 *   ainda NÃO têm documento real carregado (ui/ventana-14.js já calcula
 *   isto via percentagemMediaReal, de engine/projecao.js). Não replicamos
 *   as tabelas de retenção oficiais (11 tabelas, dezenas de escalões cada
 *   — risco de transcrição alto para o benefício, decidido em conversa com
 *   o utilizador); em vez disso quantificamos a sugestão "pedir retenção
 *   superior" com o motor que já temos verificado: valor a pagar dividido
 *   pelos meses que ainda restam para agir. Se mesesRestantes === 0 (ano
 *   fechado, ex.: simulação retrospetiva de um ano fiscal passado com
 *   todos os documentos já carregados), a sugestão não faz sentido — já
 *   não há meses restantes onde pedir mais retenção mude alguma coisa — e
 *   é omitida. Se mesesRestantes não for passado (omisso), mantém-se o
 *   comportamento antigo (sugestão genérica, sem valor calculado), para
 *   não quebrar chamadas existentes.
 * @returns {Array<{tipo:string}>} lista ordenada por impacto/facilidade de
 *   ação — retenção e comparação de regimes primeiro (o utilizador pode
 *   agir já), explicações estruturais por último.
 */
export function detectarSugestoesPagamento(declaracao, { household, deducoesColeta = {}, mesesRestantes } = {}) {
  if (!declaracao || declaracao.resultado?.tipo !== "a_pagar") return [];

  const temTrabalhoDependente = (household?.fontesRendimento || []).includes("trabalhoDependente");
  const eCasal = household?.situacao === "casal";
  const sugestoes = [];

  if (temTrabalhoDependente && mesesRestantes !== 0) {
    const valorMensalSugerido =
      typeof mesesRestantes === "number" && mesesRestantes > 0
        ? round2(declaracao.resultado.valor / mesesRestantes)
        : undefined;
    sugestoes.push({ tipo: "retencaoSuperior", valorMensalSugerido });
  }
  if (eCasal && household?.regimeTributacao !== "comparar_ambos") {
    sugestoes.push({ tipo: "compararRegimes" });
  }
  if (!(deducoesColeta.donativos > 0)) {
    sugestoes.push({ tipo: "donativos" });
  }
  if (eCasal && temTrabalhoDependente) {
    sugestoes.push({ tipo: "duplaRenda" });
  }
  if (temTrabalhoDependente) {
    sugestoes.push({ tipo: "horasExtra" });
  }

  return sugestoes;
}
