// ui/ventana-13.js
// Ventana "Dashboard" (era "Acumulado", secção 8.3) — repartição de
// descontos (IRS/SS/Sindicato/ADSE/Outros), rendimento líquido mês a mês,
// IRS retido acumulado, e o uso dos tetos de dedução (saúde, educação,
// exigência de fatura, despesas gerais) face aos valores já preenchidos
// ("transformar acumulado em dashboard... colocar gráficos de evolução").

import { pt } from "../data/i18n.js";
import { getTodasRubricas, getDeducoesColeta, getHousehold, getPessoas } from "../storage/db.js";
import { escapeHtml } from "./utils/validacao.js";
import { obterTabelaFiscal } from "../data/legislacao-2026.js";
import { calcularDeducaoSaude } from "../engine/deducoes/saude.js";
import { calcularDeducaoEducacao } from "../engine/deducoes/educacao.js";
import { calcularExigenciaFatura } from "../engine/deducoes/exigencia-fatura.js";
import { calcularDespesasGerais } from "../engine/deducoes/despesas-gerais.js";

function formatarMoeda(v) {
  // ver nota em ui/ventana-14.js: substitui o nbsp antes do € por um
  // espaço reduzido (.moeda), para não parecer desalinhado em fonte mono.
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" })
    .format(v ?? 0)
    .replace(" €", '<span class="moeda">€</span>');
}

// Versão em texto simples (sem o <span class="moeda">) de formatarMoeda,
// para usar em atributos (data-valor, lido por CSS via content:attr() no
// aprovados pelo utilizador) onde HTML dentro do valor não é interpretado.
function formatarMoedaTexto(v) {
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(v ?? 0);
}

// Progresso de cada teto de dedução face ao que já foi preenchido em
// de duplicar a aritmética de percentagem+teto à mão (ficava sempre um
// passo atrás de engine/deducoes/ sempre que esses ficheiros mudavam — foi
// o caso quando saúde/educação/despesas gerais/exigência de fatura
// passaram a somar também os mapas *PorPessoa) e passa a chamar
// diretamente os mesmos submódulos que a Simulação usa — a mesma conta,
// sem duplicação.
function calcularTetos(deducoesColeta, tabela, regime) {
  const limites = tabela.limitesDeducoes;

  const saude = calcularDeducaoSaude({ deducoesColeta, limites });
  const educacao = calcularDeducaoEducacao({ deducoesColeta, limites });
  const exigenciaFatura = calcularExigenciaFatura({ deducoesColeta, limites });
  const despesasGerais = calcularDespesasGerais({ deducoesColeta, limites, regime });

  return [
    { label: pt.ventana13.tetoSaude, usado: saude.valor, teto: saude.teto },
    { label: pt.ventana13.tetoEducacao, usado: educacao.valor, teto: educacao.teto },
    { label: pt.ventana13.tetoExigenciaFatura, usado: exigenciaFatura.valor, teto: exigenciaFatura.teto },
    { label: pt.ventana13.tetoDespesasGerais, usado: despesasGerais.valor, teto: despesasGerais.teto },
  ];
}

// Relógio "vidro" no cabeçalho do Dashboard — pedido explícito do
// como en apple mac... en modo cristal". Formato de 24h e data curta
// pt-PT; a hora é a informação mais lida à distância por isso tem
// destaque tipográfico maior do que a data.
function formatarRelogio(agora) {
  const hora = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit" }).format(agora);
  const data = new Intl.DateTimeFormat("pt-PT", { weekday: "short", day: "2-digit", month: "short" }).format(agora);
  return { hora, data };
}

function renderGlassClock() {
  const { hora, data } = formatarRelogio(new Date());
  return `
    <div class="glass-clock" id="glass-clock" aria-hidden="true">
      <span class="glass-clock__hora" id="glass-clock-hora">${hora}</span>
      <span class="glass-clock__data" id="glass-clock-data">${data}</span>
    </div>`;
}

// Sem lifecycle de "destroy" explícito no router (app.js só faz
// main.innerHTML = "" ao navegar) — o próprio tick verifica se o widget
// ainda está ligado ao documento antes de se reagendar, e se não estiver
// (o utilizador saiu do Dashboard) simplesmente para, sem deixar
// temporizadores a acumular em navegações repetidas.
function iniciarRelogioVivo(container) {
  const tick = () => {
    const elClock = container.querySelector("#glass-clock");
    if (!elClock || !elClock.isConnected) return;
    const { hora, data } = formatarRelogio(new Date());
    const elHora = container.querySelector("#glass-clock-hora");
    const elData = container.querySelector("#glass-clock-data");
    if (elHora) elHora.textContent = hora;
    if (elData) elData.textContent = data;
    setTimeout(tick, 15000);
  };
  setTimeout(tick, 15000);
}

function renderTetos(tetos, temAlgumaDeducao) {
  return `
    <h3 class="section-title" style="margin-top:var(--space-6)">${pt.ventana13.tetosTitulo}</h3>
    <p class="field-hint" style="margin-bottom:var(--space-3)">${pt.ventana13.tetosCorpo}</p>
    ${
      temAlgumaDeducao
        ? `<div class="stack stack--cols">
      ${tetos
        .map((p) => {
          const percent = p.teto > 0 ? Math.min(100, Math.round((p.usado / p.teto) * 100)) : 0;
          return `
        <div>
          <div class="row-between" style="font-size:0.85rem;margin-bottom:4px">
            <span>${escapeHtml(p.label)}</span>
            <span class="num muted">${formatarMoeda(p.usado)} / ${formatarMoeda(p.teto)}</span>
          </div>
          <div class="teto-track"><div class="teto-fill" data-cheio="${percent >= 100}" style="width:${percent}%"></div></div>
        </div>`;
        })
        .join("")}
    </div>`
        : `<p class="empty-state">${pt.ventana13.tetosVazio}</p>`
    }
  `;
}

export async function renderVentana13({ container, anoFiscal, onNavegar = null }) {
  const { documentos, rubricas } = await getTodasRubricas(anoFiscal);
  const household = await getHousehold();
  const deducoesColeta = await getDeducoesColeta(anoFiscal, "household");
  const pessoas = await getPessoas().catch(() => []);
  // Rendimento manual anual também conta aqui — antes o Resumo dizia
  // «sem dados» a quem só usa introdução manual anual.
  const manualPorPessoa = deducoesColeta.rendimentoManualPorPessoa || {};
  const manualBruto = Object.values(manualPorPessoa).reduce((a, m) => a + (Number(m?.categoriaA) || 0) + (Number(m?.categoriaB) || 0), 0);
  const manualRetencoes = Object.values(manualPorPessoa).reduce((a, m) => a + (Number(m?.retencoes) || 0), 0);
  const temManual = manualBruto > 0 || manualRetencoes > 0;
  const tabela = obterTabelaFiscal(anoFiscal);
  const tetos = calcularTetos(deducoesColeta, tabela, household?.regimeTributacao === "comparar_ambos" ? "conjunta" : household?.regimeTributacao);
  const temAlgumaDeducao = tetos.some((p) => p.usado > 0);

  let irsRetido = 0;
  let segurancaSocial = 0;
  let sindicato = 0;
  let adse = 0;
  let outrosDescontos = 0;
  let ilíquido = 0;
  let liquidoAcumulado = 0;

  for (const r of rubricas) {
    const valor = r.valorComRedu ?? 0;
    if (r.tipo === "abono") ilíquido += valor;
    if (r.tipo === "desconto") {
      if (r.categoriaIRS) irsRetido += valor;
      else if (r.categoriaSS) segurancaSocial += valor;
      else if (r.categoriaSindicato) sindicato += valor;
      else if (r.categoriaADSE) adse += valor;
      else outrosDescontos += valor;
    }
  }

  if (temManual) { ilíquido += manualBruto; irsRetido += manualRetencoes; }
  const totalDescontos = irsRetido + segurancaSocial + sindicato + adse + outrosDescontos;
  liquidoAcumulado = ilíquido - totalDescontos;
  const taxaEfetiva = ilíquido > 0 ? (irsRetido / ilíquido) * 100 : 0;
  const mesesComDados = new Set(documentos.map((d) => d.mes));

  const mesesEmFalta = 12 - mesesComDados.size;
  const proximaAcao = documentos.length === 0 && !temManual
    ? { texto: "Próximo passo: carregue o primeiro documento ou introduza um mês manualmente.", rota: "mensal", label: "Ir para Meses" }
    : mesesEmFalta > 0
      ? { texto: `Próximo passo: faltam ${mesesEmFalta} ${mesesEmFalta === 1 ? "mês" : "meses"} com documento real. Quanto mais meses reais, mais apertada fica a estimativa.`, rota: "mensal", label: "Completar meses" }
      : { texto: "Ano completo com documentos reais. Reveja as deduções e a simulação.", rota: "simulacao", label: "Ver simulação" };
  const cartaoProximaAcao = `
    <div class="card proxima-acao">
      <p class="section-title" style="margin-top:0">Próxima ação · ${escapeHtml(anoFiscal)}</p>
      <p>${escapeHtml(proximaAcao.texto)}</p>
      ${temManual ? `<p class="field-hint">Inclui rendimento anual manual de ${formatarMoeda(manualBruto)} (retenções ${formatarMoeda(manualRetencoes)}). Se também carregar documentos dos mesmos rendimentos, apague o manual em Deduções para não duplicar.</p>` : ""}
      <button type="button" class="btn btn-primary" data-acao-rota="${escapeHtml(proximaAcao.rota)}">${escapeHtml(proximaAcao.label)}</button>
      <button type="button" class="btn btn-ghost" data-acao-rota="simulacao">Ver simulação ${escapeHtml(anoFiscal)}</button>
    </div>`;
  const ligarProximaAcao = () => container.querySelectorAll("[data-acao-rota]").forEach((b) =>
    b.addEventListener("click", () => onNavegar ? onNavegar(b.dataset.acaoRota) : document.querySelector(`[data-rota="${b.dataset.acaoRota}"]`)?.click()));

  if (documentos.length === 0 && !temManual) {
    container.innerHTML = `
      <div class="ventana13-header">
        <h2>Resumo · ${escapeHtml(anoFiscal)}</h2>
        ${renderGlassClock()}
      </div>
      ${cartaoProximaAcao}
      <p class="empty-state">${pt.ventana13.semDados}</p>
      ${renderTetos(tetos, temAlgumaDeducao)}
    `;
    ligarProximaAcao();
    iniciarRelogioVivo(container);
    return;
  }

  // Rendimento líquido por mês, para o mini-gráfico de barras — soma todos
  // os documentos (todas as pessoas) desse mês.
  const liquidoPorMes = Array.from({ length: 12 }, () => 0);
  const irsRetidoPorMes = Array.from({ length: 12 }, () => 0);
  for (const d of documentos) {
    const docRubricas = rubricas.filter((r) => r.documentoId === d.id);
    const abonos = docRubricas.filter((r) => r.tipo === "abono").reduce((s, r) => s + (r.valorComRedu ?? 0), 0);
    const descontos = docRubricas.filter((r) => r.tipo === "desconto").reduce((s, r) => s + (r.valorComRedu ?? 0), 0);
    liquidoPorMes[d.mes - 1] += abonos - descontos;
    irsRetidoPorMes[d.mes - 1] += docRubricas
      .filter((r) => r.tipo === "desconto" && r.categoriaIRS)
      .reduce((s, r) => s + (r.valorComRedu ?? 0), 0);
  }
  const maxMensal = Math.max(1, ...liquidoPorMes);

  // IRS retido ACUMULADO mês a mês (soma corrida) — a curva de evolução
  // pedida pelo utilizador, distinta do gráfico de rendimento líquido por
  // mês (que é um valor pontual por mês, não uma soma corrida).
  let corrida = 0;
  const irsAcumuladoPorMes = irsRetidoPorMes.map((v) => (corrida += v));
  const maxIrsAcumulado = Math.max(1, ...irsAcumuladoPorMes);

  const repartição = [
    { label: pt.ventana13.irsRetido, valor: irsRetido, cor: "var(--pagar)" },
    { label: pt.ventana13.segurancaSocial, valor: segurancaSocial, cor: "var(--navy-mid)" },
    { label: pt.ventana13.sindicato, valor: sindicato, cor: "var(--brass-light)" },
    { label: pt.ventana13.adse, valor: adse, cor: "#2f9b8f" },
    { label: "Outros", valor: outrosDescontos, cor: "var(--muted)" },
  ].filter((c) => c.valor > 0);

  container.innerHTML = `
    <div class="ventana13-header">
      <h2>Resumo · ${escapeHtml(anoFiscal)}</h2>
      ${renderGlassClock()}
    </div>
    ${cartaoProximaAcao}
    <div class="metrics-grid">
      <div class="metric-tile" data-cor="devolver">
        <div class="metric-tile__label">${pt.ventana13.liquidoAcumulado}</div>
        <div class="metric-tile__valor num">${formatarMoeda(liquidoAcumulado)}</div>
      </div>
      <div class="metric-tile" data-cor="pagar">
        <div class="metric-tile__label">${pt.ventana13.irsRetido}</div>
        <div class="metric-tile__valor num">${formatarMoeda(irsRetido)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-tile__label">${pt.ventana13.segurancaSocial}</div>
        <div class="metric-tile__valor num">${formatarMoeda(segurancaSocial)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-tile__label">${pt.ventana13.taxaEfetiva}</div>
        <div class="metric-tile__valor num">${taxaEfetiva.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</div>
      </div>
      <div class="metric-tile">
        <div class="metric-tile__label">${pt.ventana13.rendimentoIliquido}</div>
        <div class="metric-tile__valor num">${formatarMoeda(ilíquido)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-tile__label">${pt.ventana13.sindicato}</div>
        <div class="metric-tile__valor num">${formatarMoeda(sindicato)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-tile__label">${pt.ventana13.adse}</div>
        <div class="metric-tile__valor num">${formatarMoeda(adse)}</div>
      </div>
      <div class="metric-tile">
        <div class="metric-tile__label">${pt.ventana13.coberturaLabel}</div>
        <div class="metric-tile__valor num">${mesesComDados.size} ${pt.ventana13.de12}</div>
      </div>
    </div>

    ${
      repartição.length
        ? `
    <h3 class="section-title" style="margin-top:var(--space-6)">${pt.ventana13.descontosTitulo}</h3>
    <div class="descontos-barra" role="img" aria-label="Repartição dos descontos">
      ${repartição
        .map((c) => `<span style="flex:${Math.max(c.valor, 0.01)};background:${c.cor}" title="${escapeHtml(c.label)}: ${escapeHtml(formatarMoedaTexto(c.valor))}"></span>`)
        .join("")}
    </div>
    <div class="descontos-legenda">
      ${repartição
        .map(
          (c) => `
        <div class="descontos-legenda__item">
          <i style="background:${c.cor}"></i>
          <span>${escapeHtml(c.label)}</span>
          <strong class="num">${formatarMoeda(c.valor)}</strong>
        </div>`
        )
        .join("")}
    </div>`
        : ""
    }

    <h3 class="section-title" style="margin-top:var(--space-6)">${pt.ventana13.porMesTitulo}</h3>
    <div class="mes-barras">
      ${pt.meses
        .map((nome, i) => {
          const v = liquidoPorMes[i];
          const alturaPercent = v > 0 ? Math.max(6, Math.round((v / maxMensal) * 100)) : 0;
          return `
          <div class="mes-barras__col" title="${escapeHtml(nome)}: ${escapeHtml(formatarMoedaTexto(v))}" data-valor="${escapeHtml(nome)}: ${escapeHtml(formatarMoedaTexto(v))}">
            <div class="mes-barras__track"><div class="mes-barras__fill" data-cor="devolver" data-real="${mesesComDados.has(i + 1)}" style="height:${alturaPercent}%"></div></div>
            <span class="mes-barras__label">${escapeHtml(nome.slice(0, 3))}</span>
          </div>`;
        })
        .join("")}
    </div>

    <div class="timeline" role="img" aria-label="Progresso de meses com dados reais">
      ${pt.meses
        .map((nome, i) => `<i data-real="${mesesComDados.has(i + 1)}" title="${escapeHtml(nome)}">${escapeHtml(nome.slice(0, 3))}</i>`)
        .join("")}
    </div>

    <h3 class="section-title" style="margin-top:var(--space-6)">${pt.ventana13.evolucaoIrsTitulo}</h3>
    <div class="mes-barras">
      ${pt.meses
        .map((nome, i) => {
          const v = irsAcumuladoPorMes[i];
          const alturaPercent = v > 0 ? Math.max(6, Math.round((v / maxIrsAcumulado) * 100)) : 0;
          return `
          <div class="mes-barras__col" title="${escapeHtml(nome)}: ${escapeHtml(formatarMoedaTexto(v))} acumulado" data-valor="${escapeHtml(nome)}: ${escapeHtml(formatarMoedaTexto(v))} acumulado">
            <div class="mes-barras__track"><div class="mes-barras__fill" data-cor="pagar" data-real="${mesesComDados.has(i + 1)}" style="height:${alturaPercent}%"></div></div>
            <span class="mes-barras__label">${escapeHtml(nome.slice(0, 3))}</span>
          </div>`;
        })
        .join("")}
    </div>

    <table class="sr-only">
      <caption>Rendimento líquido e IRS retido acumulado por mês em ${escapeHtml(anoFiscal)}</caption>
      <thead><tr><th>Mês</th><th>Líquido</th><th>IRS acumulado</th></tr></thead>
      <tbody>${pt.meses.map((nome, i) => `<tr><th>${escapeHtml(nome)}</th><td>${escapeHtml(formatarMoedaTexto(liquidoPorMes[i]))}</td><td>${escapeHtml(formatarMoedaTexto(irsAcumuladoPorMes[i]))}</td></tr>`).join("")}</tbody>
    </table>
    ${renderTetos(tetos, temAlgumaDeducao)}
  `;
  ligarProximaAcao();
  iniciarRelogioVivo(container);
}
