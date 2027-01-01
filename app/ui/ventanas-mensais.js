// ui/ventanas-mensais.js
// Meses 1–12: acordeão mensal por titular. Três vias por mês — carregar
// PDF, introduzir manualmente ou marcar «sem rendimento». Deteção de
// duplicados, avisos de discrepância documento↔destino, edição de valores
// já gravados e remoção com desfazer.

import { pt } from "../data/i18n.js";
import * as armazenamento from "../storage/db.js";
import * as pdfTexto from "../parsers/pdf-text.js";
import { parsearTalao } from "../parsers/parser-talao.js";
import { parsearReciboVerde } from "../parsers/parser-recibo-verde.js";
import { abrirConfirmacao } from "./components/confirmacao.js";
import {
  escapeHtml, cssEscape, formatarMoedaPt, mostrarToast, dialogoConfirmacao,
  dialogoAviso, prenderFoco,
} from "./utils/validacao.js";
import { enviarReciboSeAtivo } from "../integracoes/atlascore.js";
import { VERSAO_ATUAL } from "../data/versao.js";

const {
  getPessoas, getDocumentosDoMes, saveDocumento, saveRubricas,
  getRubricasDoDocumento, getModeloEntidade, guardarCorrecoesEntidade,
  removeDocumento, reatribuirDocumento, getHousehold,
} = armazenamento;

// Conector AtlasCore: corre em segundo plano depois de o documento já
// estar gravado localmente, nunca bloqueia nem pode fazer falhar o
// fluxo de gravação — ver integracoes/atlascore.js.
function sincronizarComAtlasCore(documento, rubricas) {
  getHousehold()
    .then((household) => enviarReciboSeAtivo({ household, documento, rubricas, appVersion: VERSAO_ATUAL }))
    .catch((erro) => console.warn("[AtlasCore] Sincronização em segundo plano falhou:", erro));
}

function formatarMoeda(valor) {
  return formatarMoedaPt(valor).replace(" €", '<span class="moeda">€</span>');
}
function formatarDataHora(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  } catch { return ""; }
}
function normalizarNome(nome) {
  return String(nome ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export async function renderVentanasMensais({ container, anoFiscal, mesParaAbrir, abrirUpload = false, abrirManual = false, onIrSimulacao = null }) {
  const pessoas = await getPessoas();
  const duasPessoas = pessoas.length > 1;
  container.innerHTML = `
    <h2>Meses · ${escapeHtml(anoFiscal)}</h2>
    <p class="field-hint">Carregue o PDF de cada mês, introduza os valores manualmente ou marque os meses sem rendimento. Depois de gravar, veja logo a simulação.</p>
    ${pessoas.length === 0 ? `<div class="empty-state-card"><h3>Ainda não há titulares</h3><p>Adicione pelo menos um titular em Perfil para começar.</p><button type="button" class="btn btn-primary" data-action="ir-perfil">Ir para Perfil</button></div>` : ""}
    <div class="mes-accordion"></div>`;
  container.querySelector('[data-action="ir-perfil"]')?.addEventListener("click", () =>
    document.querySelector('[data-rota="perfil"]')?.click());
  const acordeao = container.querySelector(".mes-accordion");

  const itens = new Map();
  for (let mes = 1; mes <= 12; mes++) {
    const item = await renderMesItem({ mes, anoFiscal, pessoas, duasPessoas, onIrSimulacao, refrescarMes: null });
    itens.set(mes, item);
    acordeao.appendChild(item.elemento);
  }
  // Refrescar cabeçalho+corpo de um mês depois de gravar/remover/editar.
  async function refrescarMes(mes) {
    const antigo = itens.get(mes);
    const novo = await renderMesItem({ mes, anoFiscal, pessoas, duasPessoas, onIrSimulacao, refrescarMes });
    novo.elemento.dataset.open = antigo.elemento.dataset.open;
    novo.elemento.querySelector(".mes-item__header")?.setAttribute("aria-expanded", antigo.elemento.dataset.open);
    antigo.elemento.replaceWith(novo.elemento);
    itens.set(mes, novo);
    if (novo.elemento.dataset.open === "true") await novo.abrir();
    return novo;
  }
  for (const item of itens.values()) item.definirRefrescar(refrescarMes);

  if (mesParaAbrir && pessoas.length) {
    const item = itens.get(mesParaAbrir);
    if (item) {
      await item.abrir();
      item.elemento.scrollIntoView({ block: "start" });
      // CTA do onboarding abre mesmo o seletor / o formulário manual.
      if (abrirUpload) item.elemento.querySelector('[data-action="adicionar-doc"]')?.click();
      else if (abrirManual) item.elemento.querySelector('[data-action="manual-doc"]')?.click();
    }
  }
}

async function renderMesItem({ mes, anoFiscal, pessoas, duasPessoas, onIrSimulacao }) {
  let refrescarMes = null;
  const docsPorPessoa = {};
  for (const p of pessoas) docsPorPessoa[p.id] = await getDocumentosDoMes(mes, anoFiscal, p.id);
  const todosDocs = Object.values(docsPorPessoa).flat();
  let totalAbonos = 0;
  let totalLiquido = 0;
  for (const d of todosDocs) {
    const rubricas = await getRubricasDoDocumento(d.id);
    const abonos = rubricas.filter((r) => r.tipo === "abono").reduce((a, r) => a + (Number(r.valorComRedu) || 0), 0);
    const descontos = rubricas.filter((r) => r.tipo === "desconto").reduce((a, r) => a + (Number(r.valorComRedu) || 0), 0);
    totalAbonos += abonos;
    totalLiquido += abonos - descontos;
  }
  const temAlgum = todosDocs.length > 0;

  const item = document.createElement("div");
  item.className = "mes-item";
  item.dataset.mes = String(mes);
  item.dataset.open = "false";
  item.innerHTML = `
    <button type="button" class="mes-item__header" aria-expanded="false" aria-label="${escapeHtml(pt.meses[mes - 1])} de ${escapeHtml(anoFiscal)}${temAlgum ? ", com documentos" : ", sem documentos"}">
      <span class="mes-item__dot" data-filled="${temAlgum}"></span>
      <span class="mes-item__nome">${escapeHtml(pt.meses[mes - 1])}</span>
      ${temAlgum ? `<span class="mes-item__resumo">Bruto ${formatarMoeda(totalAbonos)} · Líquido ${formatarMoeda(totalLiquido)}</span>` : ""}
      <svg class="mes-item__chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <div class="mes-item__body"></div>`;
  const header = item.querySelector(".mes-item__header");
  const body = item.querySelector(".mes-item__body");

  async function abrir() {
    item.dataset.open = "true";
    header.setAttribute("aria-expanded", "true");
    if (!body.dataset.montado) {
      await montarCorpoMes({ body, mes, anoFiscal, pessoas, duasPessoas, docsPorPessoa, onIrSimulacao, refrescarMes: () => refrescarMes?.(mes) });
      body.dataset.montado = "true";
    }
  }
  header.addEventListener("click", async () => {
    if (item.dataset.open === "true") {
      item.dataset.open = "false";
      header.setAttribute("aria-expanded", "false");
    } else {
      await abrir();
    }
  });
  return { elemento: item, abrir, definirRefrescar: (fn) => { refrescarMes = fn; } };
}

async function montarCorpoMes({ body, mes, anoFiscal, pessoas, duasPessoas, docsPorPessoa, onIrSimulacao, refrescarMes }) {
  let pessoaAtiva = pessoas[0]?.id;

  async function render() {
    body.innerHTML = `
      ${duasPessoas ? `<div class="pessoa-tabs" role="group" aria-label="Titular">
        ${pessoas.map((p) => `<button type="button" class="pessoa-tab" aria-pressed="${String(p.id) === String(pessoaAtiva)}" data-pessoa="${escapeHtml(p.id)}">${escapeHtml(p.nome || p.id)}</button>`).join("")}
      </div>` : ""}
      <div class="pessoa-split" data-duas="${duasPessoas}">
        ${pessoas.map((p) => `<div data-painel="${escapeHtml(p.id)}" class="${String(p.id) === String(pessoaAtiva) ? "" : "pessoa-painel--inativo"}"></div>`).join("")}
      </div>`;
    for (const p of pessoas) {
      const painel = body.querySelector(`[data-painel="${cssEscape(p.id)}"]`);
      if (!painel) continue;
      const lista = await Promise.all(
        (docsPorPessoa[p.id] ?? []).map(async (d) => ({ ...d, rubricas: await getRubricasDoDocumento(d.id) }))
      );
      painel.innerHTML = renderPainelPessoa(lista);
      ligarPainel(painel, p);
    }
    body.querySelectorAll(".pessoa-tab").forEach((tab) =>
      tab.addEventListener("click", () => { pessoaAtiva = tab.dataset.pessoa; render(); }));
  }

  function renderPainelPessoa(docs) {
    return `
      ${docs.length ? docs.map((d) => renderDocCard(d)).join("") : `<p class="empty-state">${escapeHtml(pt.mensal.semDocumentos)}</p>`}
      <div class="stack" style="margin-top:var(--space-2)">
        <button type="button" class="btn btn-secondary btn-block" data-action="adicionar-doc">Carregar PDF (talão ou recibo verde)</button>
        <button type="button" class="btn btn-ghost btn-block" data-action="manual-doc">Introduzir manualmente (sem PDF)</button>
        <button type="button" class="btn btn-ghost btn-block" data-action="sem-rendimento">Este mês não tive rendimento</button>
      </div>`;
  }

  function renderDocCard(doc) {
    const abonos = doc.rubricas.filter((r) => r.tipo === "abono").reduce((a, r) => a + (Number(r.valorComRedu) || 0), 0);
    const descontos = doc.rubricas.filter((r) => r.tipo === "desconto").reduce((a, r) => a + (Number(r.valorComRedu) || 0), 0);
    const semRendimento = doc.status === "sem_rendimento";
    const pessoaDoDoc = duasPessoas ? pessoas.find((p) => String(p.id) === String(doc.pessoaId)) : null;
    const rotuloTipo = semRendimento ? "Sem rendimento" : doc.tipo === "recibo_verde" ? pt.mensal.tipoReciboVerde : pt.mensal.tipoTalao;
    return `
      <div class="doc-card">
        <div class="doc-card__row">
          <span class="tag" data-tipo="${escapeHtml(doc.tipo)}">${escapeHtml(rotuloTipo)}</span>
          ${doc.origemManual ? `<span class="tag">Manual</span>` : ""}
          ${pessoaDoDoc?.nome ? `<span class="doc-card__pessoa">${escapeHtml(pessoaDoDoc.nome)}</span>` : ""}
          <span class="doc-card__valor num">Bruto ${formatarMoeda(abonos)}</span>
        </div>
        ${descontos ? `<p class="field-hint">Líquido ${formatarMoeda(abonos - descontos)} (descontos ${formatarMoeda(descontos)})</p>` : ""}
        ${doc.dataUpload ? `<p class="doc-card__data">Registado a ${escapeHtml(formatarDataHora(doc.dataUpload))}</p>` : ""}
        <details>
          <summary>${escapeHtml(doc.rubricas.length)} rubrica${doc.rubricas.length === 1 ? "" : "s"}</summary>
          ${doc.rubricas.map((r) => `<div class="rubrica-linha"><span>${escapeHtml(r.descricao)}</span><span class="num">${r.tipo === "desconto" ? "− " : ""}${formatarMoeda(r.valorComRedu)}</span></div>`).join("")}
        </details>
        <div class="row" style="gap:var(--space-2);align-items:center;margin-top:var(--space-2);flex-wrap:wrap">
          <button type="button" class="btn btn-ghost" data-action="editar-valores" data-doc-id="${escapeHtml(doc.id)}">Editar valores</button>
          <button type="button" class="btn btn-ghost" data-action="editar-documento" data-doc-id="${escapeHtml(doc.id)}" aria-expanded="false">${escapeHtml(pt.mensal.editarDocumento)}</button>
        </div>
        <div data-doc-editar="${escapeHtml(doc.id)}" hidden style="margin-top:var(--space-2);padding-top:var(--space-2);border-top:1px solid var(--hairline)">
          ${duasPessoas ? `<div class="field">
            <label for="reatribuir-${escapeHtml(doc.id)}">${escapeHtml(pt.mensal.reatribuirLabel)}</label>
            <select id="reatribuir-${escapeHtml(doc.id)}" data-action="reatribuir-documento" data-doc-id="${escapeHtml(doc.id)}">
              ${pessoas.map((p) => `<option value="${escapeHtml(p.id)}" ${String(p.id) === String(doc.pessoaId) ? "selected" : ""}>${escapeHtml(p.nome || p.id)}</option>`).join("")}
            </select>
          </div>` : ""}
          <button type="button" class="btn btn-ghost" data-action="remover-documento" data-doc-id="${escapeHtml(doc.id)}" style="color:var(--pagar)">${escapeHtml(pt.mensal.removerDocumento)}</button>
        </div>
      </div>`;
  }

  function ligarPainel(painel, p) {
    painel.querySelector('[data-action="adicionar-doc"]')?.addEventListener("click", () =>
      abrirSeletorFicheiro({ mes, anoFiscal, pessoaId: p.id, pessoas, docsExistentes: docsPorPessoa[p.id] ?? [], onGravado: aposGravar }));
    painel.querySelector('[data-action="manual-doc"]')?.addEventListener("click", async () => {
      const tipo = await escolherTipoDocumento();
      if (!tipo) return;
      abrirManual({ mes, anoFiscal, pessoaId: p.id, pessoas, tipo, docsExistentes: docsPorPessoa[p.id] ?? [], onGravado: aposGravar });
    });
    painel.querySelector('[data-action="sem-rendimento"]')?.addEventListener("click", async () => {
      const existentes = docsPorPessoa[p.id] ?? [];
      if (existentes.some((d) => d.status !== "sem_rendimento")) {
        const ok = await dialogoConfirmacao({
          titulo: "Já há documentos neste mês",
          corpo: "<p>Marcar «sem rendimento» ao lado de documentos com valores pode confundir a simulação. Quer marcar na mesma?</p>",
          confirmarLabel: "Marcar na mesma",
        });
        if (!ok) return;
      }
      try {
        const doc = await saveDocumento({
          pessoaId: p.id, mes, anoFiscal, tipo: "talao",
          dataUpload: new Date().toISOString(), status: "sem_rendimento", origemManual: true,
        });
        await saveRubricas(doc.id, []);
        await aposGravar(p.id, "Mês marcado como sem rendimento.");
      } catch (err) {
        console.error("[Antecipa] Erro ao marcar mês sem rendimento:", err);
        mostrarToast("Não foi possível guardar. Tente outra vez.");
      }
    });
    painel.querySelectorAll('[data-action="editar-documento"]').forEach((el) =>
      el.addEventListener("click", () => {
        const painelEdicao = painel.querySelector(`[data-doc-editar="${cssEscape(el.dataset.docId)}"]`);
        if (painelEdicao) {
          painelEdicao.hidden = !painelEdicao.hidden;
          el.setAttribute("aria-expanded", String(!painelEdicao.hidden));
        }
      }));
    painel.querySelectorAll('[data-action="editar-valores"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const doc = (docsPorPessoa[p.id] ?? []).find((d) => String(d.id) === String(el.dataset.docId));
        if (!doc) return;
        const rubricas = await getRubricasDoDocumento(doc.id);
        const ehTalao = doc.tipo !== "recibo_verde" && doc.status !== "sem_rendimento";
        const resultado = ehTalao
          ? { resumo: resumoDeRubricas(rubricas), linhasDesconto: [], metadados: {}, confianca: "alta" }
          : { rubricas, metadados: {}, confianca: "alta" };
        abrirConfirmacao({
          resultadoParsing: resultado,
          tipo: doc.tipo === "recibo_verde" ? "recibo_verde" : "talao",
          ficheiro: null,
          pessoas,
          pessoaIdInicial: doc.pessoaId,
          contexto: { mes, anoFiscal },
          titulo: "Editar valores gravados",
          onConfirmar: async (novasRubricas, _correcoes, pessoaIdFinal, destino) => {
            await saveRubricas(doc.id, novasRubricas);
            if (String(pessoaIdFinal) !== String(doc.pessoaId) && typeof reatribuirDocumento === "function") {
              await reatribuirDocumento(doc.id, pessoaIdFinal);
            }
            if (destino && (destino.mes !== mes || destino.anoFiscal !== anoFiscal)) {
              // Mover de mês/ano: recria no destino e apaga o original.
              const novo = await saveDocumento({ ...doc, id: undefined, pessoaId: pessoaIdFinal, mes: destino.mes, anoFiscal: destino.anoFiscal });
              await saveRubricas(novo.id, novasRubricas);
              await removeDocumento(doc.id);
            }
            await aposGravar(pessoaIdFinal ?? p.id, "Valores atualizados.");
          },
        });
      }));
    painel.querySelectorAll('[data-action="remover-documento"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const doc = (docsPorPessoa[p.id] ?? []).find((d) => String(d.id) === String(el.dataset.docId));
        if (!doc) return;
        const rubricas = await getRubricasDoDocumento(doc.id);
        const ok = await dialogoConfirmacao({
          titulo: "Remover este documento?",
          corpo: "<p>Pode desfazer logo a seguir, no aviso que aparece.</p>",
          confirmarLabel: "Remover",
          perigo: true,
        });
        if (!ok) return;
        await removeDocumento(doc.id);
        docsPorPessoa[p.id] = await getDocumentosDoMes(mes, anoFiscal, p.id);
        await refrescarMes?.();
        mostrarToast("Documento removido.", {
          acaoLabel: "Desfazer",
          onAcao: async () => {
            const restaurado = await saveDocumento({ ...doc, id: undefined });
            await saveRubricas(restaurado.id, rubricas);
            await refrescarMes?.();
            mostrarToast("Documento restaurado.");
          },
        });
      }));
    painel.querySelectorAll('[data-action="reatribuir-documento"]').forEach((el) =>
      el.addEventListener("change", async () => {
        const docId = el.dataset.docId;
        const novaPessoaId = el.value;
        if (String(novaPessoaId) === String(p.id)) return;
        await reatribuirDocumento(docId, novaPessoaId);
        mostrarToast("Documento reatribuído.");
        await refrescarMes?.();
      }));
  }

  async function aposGravar(pessoaIdFinal, mensagem = "Documento guardado.") {
    void pessoaIdFinal;
    await refrescarMes?.();
    mostrarToast(mensagem, onIrSimulacao ? { acaoLabel: "Ver a minha simulação", onAcao: onIrSimulacao } : {});
  }

  await render();
}

function resumoDeRubricas(rubricas) {
  const soma = (filtro) => rubricas.filter(filtro).reduce((a, r) => a + (Number(r.valorComRedu) || 0), 0);
  const bruto = soma((r) => r.tipo === "abono");
  const irsRetido = soma((r) => r.tipo === "desconto" && r.categoriaIRS);
  const segurancaSocial = soma((r) => r.tipo === "desconto" && r.categoriaSS);
  const sindicato = soma((r) => r.tipo === "desconto" && r.categoriaSindicato);
  const adse = soma((r) => r.tipo === "desconto" && r.categoriaADSE);
  const descontos = soma((r) => r.tipo === "desconto");
  return { bruto, irsRetido, segurancaSocial, sindicato, adse, liquido: Math.round((bruto - descontos) * 100) / 100 };
}

// Escolha explícita do tipo (dois botões), nunca confirm() com «Cancelar».
function escolherTipoDocumento() {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "dialogo-overlay";
    overlay.innerHTML = `
      <div class="card dialogo-confirmacao" role="dialog" aria-modal="true" aria-labelledby="tipo-doc-titulo">
        <h2 id="tipo-doc-titulo" tabindex="-1">Que documento é?</h2>
        <div class="stack">
          <button type="button" class="btn btn-primary btn-block" data-tipo="talao">Talão de vencimento (Categoria A)</button>
          <button type="button" class="btn btn-secondary btn-block" data-tipo="recibo_verde">Recibo verde (Categoria B)</button>
          <button type="button" class="btn btn-ghost btn-block" data-tipo="">Cancelar</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const libertar = prenderFoco(overlay);
    const fechar = (valor) => { overlay.remove(); libertar(); resolve(valor); };
    overlay.querySelectorAll("[data-tipo]").forEach((b) =>
      b.addEventListener("click", () => fechar(b.dataset.tipo || null)));
    overlay.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(null); });
    overlay.querySelector("h2")?.focus();
  });
}

async function hashFicheiro(buffer) {
  try {
    if (!crypto?.subtle) return null;
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch { return null; }
}

function avisosDiscrepancia(resultado, { mes, anoFiscal, pessoaId, pessoas }) {
  const avisos = [];
  const meta = resultado.metadados ?? {};
  if (meta.mes && meta.mes !== mes) {
    avisos.push(`O documento parece ser de ${pt.meses[meta.mes - 1]}, mas está a gravá-lo em ${pt.meses[mes - 1]}. Corrija o mês de destino acima se for engano.`);
  }
  if (meta.ano && meta.ano !== anoFiscal) {
    avisos.push(`O documento parece ser do ano ${meta.ano}, mas o ano fiscal de destino é ${anoFiscal}.`);
  }
  if (meta.data) {
    const m = String(meta.data).match(/(\d{2})[/-](\d{2})[/-](\d{4})/);
    if (m && (Number(m[2]) !== mes || Number(m[3]) !== anoFiscal)) {
      avisos.push(`A data lida no documento (${meta.data}) não coincide com ${pt.meses[mes - 1]} de ${anoFiscal}.`);
    }
  }
  const pessoa = pessoas?.find((p) => String(p.id) === String(pessoaId));
  if (meta.nome && pessoa?.nome) {
    const lido = normalizarNome(meta.nome);
    const esperado = normalizarNome(pessoa.nome);
    if (lido && esperado && !lido.includes(esperado) && !esperado.includes(lido)) {
      avisos.push(`O nome lido no documento («${meta.nome}») não coincide com o titular escolhido («${pessoa.nome}»). Confirme de quem é o documento.`);
    }
  }
  for (const lista of [resultado.avisos, resultado.discrepancias, resultado.avisosTotais]) {
    if (Array.isArray(lista)) for (const a of lista) avisos.push(typeof a === "string" ? a : a?.mensagem ?? String(a));
  }
  if (resultado.totais && resultado.resumo) {
    const t = resultado.totais;
    if (t.iliquido != null && resultado.resumo.bruto != null && Math.abs(t.iliquido - resultado.resumo.bruto) > 0.02) {
      avisos.push(`O total ilíquido impresso (${formatarMoedaPt(t.iliquido)}) difere da soma das linhas (${formatarMoedaPt(resultado.resumo.bruto)}).`);
    }
    if (t.liquido != null && resultado.resumo.liquido != null && Math.abs(t.liquido - resultado.resumo.liquido) > 0.02) {
      avisos.push(`O total líquido impresso (${formatarMoedaPt(t.liquido)}) difere do calculado (${formatarMoedaPt(resultado.resumo.liquido)}).`);
    }
  }
  return avisos;
}

function abrirManual({ mes, anoFiscal, pessoaId, pessoas, tipo, docsExistentes, onGravado }) {
  const resultado = tipo === "talao"
    ? { resumo: {}, linhasDesconto: [], metadados: {}, confianca: "baixa" }
    : { rubricas: [{ descricao: "Serviço prestado", tipo: "abono", categoria: "B", valorComRedu: 0 }], metadados: {}, confianca: "baixa" };
  const avisos = docsExistentes.some((d) => d.tipo === tipo && d.status !== "sem_rendimento")
    ? [`Já existe um ${tipo === "talao" ? "talão" : "recibo verde"} neste mês para este titular. Se introduzir os mesmos valores outra vez, o rendimento fica duplicado.`]
    : [];
  abrirConfirmacao({
    resultadoParsing: resultado,
    tipo,
    ficheiro: null,
    pessoas,
    pessoaIdInicial: pessoaId,
    contexto: { mes, anoFiscal },
    avisos,
    titulo: "Introduzir mês manualmente",
    onConfirmar: async (rubricas, _correcoes, pessoaIdFinal, destino) => {
      const documento = await saveDocumento({
        pessoaId: pessoaIdFinal ?? pessoaId,
        mes: destino?.mes ?? mes,
        anoFiscal: destino?.anoFiscal ?? anoFiscal,
        tipo,
        dataUpload: new Date().toISOString(),
        status: "manual",
        origemManual: true,
      });
      await saveRubricas(documento.id, rubricas);
      sincronizarComAtlasCore(documento, rubricas);
      onGravado(pessoaIdFinal ?? pessoaId);
    },
  });
}

async function abrirSeletorFicheiro({ mes, anoFiscal, pessoaId, pessoas, docsExistentes, onGravado }) {
  const tipoEscolhido = await escolherTipoDocumento();
  if (!tipoEscolhido) return;
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/pdf";
  input.setAttribute("aria-label", "Escolher ficheiro PDF");
  input.style.display = "none";
  document.body.appendChild(input);

  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    mostrarToast("A ler o PDF neste dispositivo…");
    let hash = null;
    let substituirId = null;
    try {
      // Limites/abertura segura da camada de segurança quando existirem.
      const buffer = typeof pdfTexto.ficheiroParaArrayBuffer === "function"
        ? await pdfTexto.ficheiroParaArrayBuffer(file)
        : await file.arrayBuffer();
      if (typeof pdfTexto.validarTamanhoPdf === "function") pdfTexto.validarTamanhoPdf(buffer);
      else if (file.size > 10 * 1024 * 1024) throw new Error("Ficheiro demasiado grande (máximo 10 MB).");
      hash = await hashFicheiro(buffer.slice(0));
      const duplicadoExato = hash ? docsExistentes.find((d) => d.hashFicheiro && d.hashFicheiro === hash) : null;
      if (duplicadoExato) {
        const substituir = await dialogoConfirmacao({
          titulo: "Este ficheiro já foi carregado",
          corpo: "<p>É exatamente o mesmo PDF já guardado neste mês para este titular. Substituir o documento existente ou guardar como adicional (duplica valores)?</p>",
          confirmarLabel: "Substituir existente",
          cancelarLabel: "Guardar como adicional",
        });
        if (substituir) substituirId = duplicadoExato.id;
      }
      let texto;
      let avisosExtracao = [];
      if (typeof pdfTexto.extrairTextoPdfComDetalhes === "function") {
        const detalhes = await pdfTexto.extrairTextoPdfComDetalhes(buffer.slice(0));
        texto = detalhes.texto;
        avisosExtracao = detalhes.avisos ?? [];
      } else {
        texto = await pdfTexto.extrairTextoPdf(buffer.slice(0));
      }
      let resultado = tipoEscolhido === "recibo_verde" ? parsearReciboVerde(texto) : parsearTalao(texto);
      const nifEntidade = resultado.metadados?.nifEntidade ?? resultado.metadados?.nifEmpregador ?? resultado.metadados?.nif ?? null;
      if (tipoEscolhido === "talao" && nifEntidade && typeof getModeloEntidade === "function") {
        const modelo = await getModeloEntidade(nifEntidade);
        if (modelo?.correcoes && Object.keys(modelo.correcoes).length) {
          resultado = parsearTalao(texto, modelo.correcoes);
        }
      }
      const avisos = [...avisosExtracao, ...avisosDiscrepancia(resultado, { mes, anoFiscal, pessoaId, pessoas })];
      const mesmoTipo = docsExistentes.filter((d) => d.tipo === tipoEscolhido && d.status !== "sem_rendimento" && d.id !== substituirId);
      if (mesmoTipo.length && !duplicadoExato) {
        avisos.push(`Já existe ${mesmoTipo.length === 1 ? "um documento" : `${mesmoTipo.length} documentos`} deste tipo neste mês para este titular. Confirme que não é um duplicado.`);
      }
      abrirConfirmacao({
        resultadoParsing: resultado,
        tipo: tipoEscolhido,
        ficheiro: file,
        pessoas,
        pessoaIdInicial: pessoaId,
        contexto: { mes, anoFiscal },
        avisos,
        onConfirmar: async (rubricasConfirmadas, correcoesAprendidas, pessoaIdConfirmado, destino) => {
          const documento = await saveDocumento({
            pessoaId: pessoaIdConfirmado ?? pessoaId,
            mes: destino?.mes ?? mes,
            anoFiscal: destino?.anoFiscal ?? anoFiscal,
            tipo: tipoEscolhido,
            dataUpload: new Date().toISOString(),
            status: "processado",
            ...(hash ? { hashFicheiro: hash } : {}),
          });
          await saveRubricas(documento.id, rubricasConfirmadas);
          if (substituirId) await removeDocumento(substituirId);
          if (nifEntidade && correcoesAprendidas && Object.keys(correcoesAprendidas).length && typeof guardarCorrecoesEntidade === "function") {
            await guardarCorrecoesEntidade(nifEntidade, correcoesAprendidas);
          }
          sincronizarComAtlasCore(documento, rubricasConfirmadas);
          onGravado(pessoaIdConfirmado ?? pessoaId);
        },
      });
    } catch (err) {
      console.error("[Antecipa] Erro ao processar documento:", err);
      const mensagem = /grande|tamanho|limite|páginas/i.test(err?.message ?? "")
        ? err.message
        : "Não foi possível ler este PDF automaticamente (pode estar protegido, digitalizado como imagem ou danificado). Pode preencher os valores manualmente no ecrã seguinte.";
      await dialogoAviso({ titulo: "Leitura automática falhou", corpo: `<p>${escapeHtml(mensagem)}</p>` });
      abrirManual({ mes, anoFiscal, pessoaId, pessoas, tipo: tipoEscolhido, docsExistentes, onGravado });
    }
  });
  input.click();
}
