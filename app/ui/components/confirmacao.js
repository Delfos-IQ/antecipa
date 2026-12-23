// ui/components/confirmacao.js
// Confirmação editável obrigatória após qualquer leitura de documento ou
// introdução manual. Mostra o contexto (pessoa/mês/ano de destino e
// metadados lidos), avisos de discrepância/duplicado/totais, valida os
// valores em formato pt-PT e só grava depois de confirmação explícita.
// Diálogo acessível: foco contido, Escape cancela, foco devolvido.

import { chaveDescricao } from "../../parsers/parser-talao.js";
import * as pdfTexto from "../../parsers/pdf-text.js";
import {
  escapeHtml, cssEscape, parseValorPt, formatarValorInput, formatarMoedaPt,
  mostrarErroCampo, limparErroCampo, prenderFoco, dialogoConfirmacao,
  LIMITE_EXTREMO,
} from "../utils/validacao.js";

const ROTULOS_CATEGORIA = {
  irs: "IRS",
  ss: "Segurança Social",
  sindicato: "Sindicato",
  adse: "ADSE",
  outros: "Outros",
};
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const MAX_PIXEIS_CANVAS = 4_000_000;
const MAX_DIMENSAO_CANVAS = 3000;

let contadorDialogo = 0;

function campoResumo({ campo, rotulo, valor, prefixo }) {
  const id = `${prefixo}-${campo}`;
  return `
    <div class="field">
      <label for="${escapeHtml(id)}">${escapeHtml(rotulo)} (€)</label>
      <input type="text" inputmode="decimal" autocomplete="off" id="${escapeHtml(id)}"
        data-campo-resumo="${escapeHtml(campo)}" value="${escapeHtml(formatarValorInput(valor))}" placeholder="0,00" />
    </div>`;
}

function renderTalao(resultadoParsing, resumo, linhas, prefixo) {
  const r = resumo ?? {};
  return `
    <p class="muted">
      ${resultadoParsing.confianca === "baixa"
        ? "Não conseguimos ler este documento com confiança — reveja os valores com atenção ou preencha-os manualmente."
        : "Confira estes valores com o documento ao lado. Pode corrigir qualquer um deles."}
    </p>
    <div class="stack">
      ${campoResumo({ campo: "bruto", rotulo: "Vencimento bruto", valor: r.bruto, prefixo })}
      ${campoResumo({ campo: "irsRetido", rotulo: "IRS retido", valor: r.irsRetido, prefixo })}
      ${campoResumo({ campo: "segurancaSocial", rotulo: "Segurança Social", valor: r.segurancaSocial, prefixo })}
      ${campoResumo({ campo: "sindicato", rotulo: "Sindicato", valor: r.sindicato, prefixo })}
      ${campoResumo({ campo: "adse", rotulo: "ADSE", valor: r.adse, prefixo })}
      ${campoResumo({ campo: "liquido", rotulo: "Líquido", valor: r.liquido, prefixo })}
    </div>
    <p class="field-hint" data-resumo-coerencia role="status" aria-live="polite"></p>
    ${linhas.length ? `
    <details class="linhas-classificadas" style="margin-top:var(--space-4)">
      <summary class="muted">Como classificámos cada desconto (toque para corrigir)</summary>
      <div class="stack" style="margin-top:var(--space-2)">
        ${linhas.map((l, i) => `
          <div class="row" style="gap:var(--space-2);align-items:center;justify-content:space-between">
            <span style="flex:1;min-width:0" title="${escapeHtml(l.descricao)}">${escapeHtml(l.descricao)} — ${escapeHtml(formatarMoedaPt(l.valorComRedu))}</span>
            <label class="sr-only" for="${escapeHtml(prefixo)}-linha-${escapeHtml(i)}">Categoria de ${escapeHtml(l.descricao)}</label>
            <select id="${escapeHtml(prefixo)}-linha-${escapeHtml(i)}" data-linha-categoria="${escapeHtml(i)}" style="flex-shrink:0;width:auto;min-height:44px;padding:6px 8px">
              ${Object.entries(ROTULOS_CATEGORIA).map(([v, rotulo]) =>
                `<option value="${escapeHtml(v)}" ${l.categoriaClassificada === v ? "selected" : ""}>${escapeHtml(rotulo)}</option>`).join("")}
            </select>
          </div>`).join("")}
      </div>
    </details>
    <label class="row" style="gap:var(--space-2);align-items:flex-start;margin-top:var(--space-3);min-height:44px">
      <input type="checkbox" data-action="lembrar" style="margin-top:3px" />
      <span class="muted">Se corrigir alguma classificação acima, lembrar para a próxima vez que carregar um talão desta entidade. (Desmarcado por omissão; pode gerir/apagar modelos aprendidos em Perfil.)</span>
    </label>` : ""}
  `;
}

function renderListaRubricas(rubricas, tipo, prefixo) {
  const ajuda = tipo === "recibo_verde"
    ? "Recibo verde (Categoria B): indique o valor bruto recebido e, se houve, a retenção na fonte. O IVA, quando existe, não é rendimento."
    : "Reveja cada linha antes de gravar. Pode editar qualquer valor.";
  return `
    <p class="muted">${escapeHtml(ajuda)}</p>
    <div class="stack">
      ${rubricas.map((r, i) => `
        <div class="doc-card" data-idx="${escapeHtml(i)}">
          <div class="field">
            <label for="${escapeHtml(prefixo)}-desc-${escapeHtml(i)}">Descrição</label>
            <input type="text" id="${escapeHtml(prefixo)}-desc-${escapeHtml(i)}" data-campo="descricao" data-idx="${escapeHtml(i)}" value="${escapeHtml(r.descricao)}" />
          </div>
          <div class="row" style="gap:var(--space-3)">
            <div class="field" style="flex:1">
              <label for="${escapeHtml(prefixo)}-tipo-${escapeHtml(i)}">Tipo</label>
              <select id="${escapeHtml(prefixo)}-tipo-${escapeHtml(i)}" data-campo="tipo" data-idx="${escapeHtml(i)}">
                <option value="abono" ${r.tipo === "abono" ? "selected" : ""}>Abono / rendimento</option>
                <option value="desconto" ${r.tipo === "desconto" ? "selected" : ""}>Desconto / retenção</option>
              </select>
            </div>
            <div class="field" style="flex:1">
              <label for="${escapeHtml(prefixo)}-cat-${escapeHtml(i)}">Categoria</label>
              <select id="${escapeHtml(prefixo)}-cat-${escapeHtml(i)}" data-campo="categoria" data-idx="${escapeHtml(i)}">
                ${["A", "B", "E", "G"].map((c) => `<option value="${c}" ${r.categoria === c ? "selected" : ""}>${c}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="${escapeHtml(prefixo)}-valor-${escapeHtml(i)}">Valor (€)</label>
            <input type="text" inputmode="decimal" autocomplete="off" id="${escapeHtml(prefixo)}-valor-${escapeHtml(i)}"
              data-campo="valorComRedu" data-idx="${escapeHtml(i)}" value="${escapeHtml(formatarValorInput(r.valorComRedu))}" placeholder="0,00" />
          </div>
          <button type="button" class="btn btn-ghost" data-action="remover" data-idx="${escapeHtml(i)}">Remover esta linha</button>
        </div>`).join("")}
    </div>
    <button type="button" class="btn btn-secondary btn-block" data-action="adicionar" style="margin-top:var(--space-3)">+ Adicionar linha manual</button>
  `;
}

// Abertura do PDF para pré-visualização: usa a abertura segura unificada
// de parsers/pdf-text.js quando existir; caso contrário, carrega o pdf.js
// com scripting/XFA/eval desligados e limites de páginas/píxeis aqui.
async function abrirPdfParaPrevia(ficheiro) {
  const buffer = await ficheiro.arrayBuffer();
  const aberturaSegura =
    pdfTexto.abrirDocumentoPdf ?? pdfTexto.abrirPdfSeguro ??
    pdfTexto.abrirDocumentoPdfSeguro ?? pdfTexto.carregarPdfSeguro ?? null;
  if (typeof aberturaSegura === "function") {
    const resultado = await aberturaSegura(buffer, { ficheiro });
    const pdf = resultado?.pdf ?? resultado?.documento ?? resultado;
    if (pdf && typeof pdf.getPage === "function") return pdf;
  }
  const pdfjsLib = await pdfTexto.carregarPdfJs();
  return pdfjsLib.getDocument({
    data: buffer,
    isEvalSupported: false,
    enableScripting: false,
    enableXfa: false,
  }).promise;
}

const ZOOM_NIVEIS = [1, 1.3, 1.6, 2, 2.5, 3];
const ZOOM_INICIAL = 1.6;

async function montarPreviaPdf(container, ficheiro) {
  if (!ficheiro || !container) return;
  try {
    const pdf = await abrirPdfParaPrevia(ficheiro);
    container._pdfDoc = pdf;
    const totalPaginas = Math.min(pdf.numPages ?? 1, 20);
    let paginaAtual = 1;
    let zoomAtual = ZOOM_INICIAL;
    container.innerHTML = `
      <div class="previa-pdf__toolbar" style="display:flex;align-items:center;justify-content:space-between;gap:var(--space-2);margin-bottom:var(--space-2);flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:4px">
          <button type="button" class="btn btn-ghost" data-action="pagina-anterior" aria-label="Página anterior" ${totalPaginas <= 1 ? "disabled" : ""}>‹</button>
          <span class="muted previa-pdf__pagina" role="status">Página 1 / ${escapeHtml(totalPaginas)}</span>
          <button type="button" class="btn btn-ghost" data-action="pagina-seguinte" aria-label="Página seguinte" ${totalPaginas <= 1 ? "disabled" : ""}>›</button>
        </div>
        <div style="display:flex;align-items:center;gap:4px">
          <button type="button" class="btn btn-ghost" data-action="zoom-menos" aria-label="Diminuir zoom" style="padding:4px 12px;min-height:44px">−</button>
          <span class="muted previa-pdf__zoom" style="min-width:44px;text-align:center;font-size:0.8rem"></span>
          <button type="button" class="btn btn-ghost" data-action="zoom-mais" aria-label="Aumentar zoom" style="padding:4px 12px;min-height:44px">+</button>
        </div>
      </div>
      <div class="previa-pdf__canvas-wrap" style="overflow:auto;border-radius:8px;border:1px solid var(--linha, #e2e5ea);max-height:70vh;background:#525659">
        <canvas class="previa-pdf__canvas" style="display:block" role="img" aria-label="Pré-visualização do documento carregado"></canvas>
      </div>
      <p class="field-hint" style="margin-top:var(--space-2)">Deslize dentro da pré-visualização para percorrer a página ampliada.</p>`;
    const canvas = container.querySelector(".previa-pdf__canvas");
    const wrap = container.querySelector(".previa-pdf__canvas-wrap");
    const rotulo = container.querySelector(".previa-pdf__pagina");
    const rotuloZoom = container.querySelector(".previa-pdf__zoom");

    async function desenharPagina(numero) {
      const page = await pdf.getPage(numero);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const larguraBase = wrap.clientWidth || 360;
      const viewportBase = page.getViewport({ scale: 1 });
      let escala = (larguraBase / viewportBase.width) * zoomAtual * dpr;
      // Tope de píxeis/dimensão (função da camada de segurança quando
      // existe; cálculo local equivalente como reserva).
      if (typeof pdfTexto.escalaSeguraCanvas === "function") {
        escala = pdfTexto.escalaSeguraCanvas({
          larguraPagina: viewportBase.width, alturaPagina: viewportBase.height,
          escalaDesejada: escala, limitePixels: MAX_PIXEIS_CANVAS,
        });
      } else {
        const largura = viewportBase.width * escala;
        const altura = viewportBase.height * escala;
        escala *= Math.min(1, MAX_DIMENSAO_CANVAS / Math.max(largura, altura),
          Math.sqrt(MAX_PIXEIS_CANVAS / Math.max(1, largura * altura)));
      }
      const viewport = page.getViewport({ scale: escala });
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      canvas.style.width = `${viewport.width / dpr}px`;
      canvas.style.height = `${viewport.height / dpr}px`;
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      rotulo.textContent = `Página ${numero} / ${totalPaginas}`;
      rotuloZoom.textContent = `${Math.round(zoomAtual * 100)}%`;
    }
    container.querySelector('[data-action="pagina-anterior"]')?.addEventListener("click", () => {
      if (paginaAtual > 1) desenharPagina((paginaAtual -= 1)).catch(() => {});
    });
    container.querySelector('[data-action="pagina-seguinte"]')?.addEventListener("click", () => {
      if (paginaAtual < totalPaginas) desenharPagina((paginaAtual += 1)).catch(() => {});
    });
    container.querySelector('[data-action="zoom-mais"]')?.addEventListener("click", () => {
      const proximo = ZOOM_NIVEIS.find((z) => z > zoomAtual + 0.001);
      if (proximo) { zoomAtual = proximo; desenharPagina(paginaAtual).catch(() => {}); }
    });
    container.querySelector('[data-action="zoom-menos"]')?.addEventListener("click", () => {
      const anteriores = ZOOM_NIVEIS.filter((z) => z < zoomAtual - 0.001);
      if (anteriores.length) { zoomAtual = anteriores[anteriores.length - 1]; desenharPagina(paginaAtual).catch(() => {}); }
    });
    await desenharPagina(paginaAtual);
  } catch (err) {
    console.warn("[Antecipa] Não foi possível desenhar a pré-visualização do PDF:", err);
    container.innerHTML = `<p class="field-hint" role="status">Pré-visualização indisponível para este ficheiro. Confira os valores no documento original antes de gravar.</p>`;
  }
}

function renderContexto({ pessoas, pessoaIdSelecionada, destino, metadados, avisos, prefixo }) {
  const linhasMeta = [];
  if (metadados?.mes || metadados?.ano) {
    linhasMeta.push(`Período lido no documento: ${escapeHtml(MESES[(metadados.mes ?? 1) - 1] ?? "?")} de ${escapeHtml(metadados.ano ?? "?")}`);
  }
  if (metadados?.data) linhasMeta.push(`Data lida no documento: ${escapeHtml(metadados.data)}`);
  if (metadados?.nome) linhasMeta.push(`Nome lido no documento: ${escapeHtml(metadados.nome)}`);
  const nifEntidade = metadados?.nifEntidade ?? metadados?.nifEmpregador ?? metadados?.nifEmitente ?? metadados?.nif ?? null;
  if (nifEntidade) linhasMeta.push(`NIF lido no documento: ${escapeHtml(nifEntidade)}`);
  if (metadados?.entidade) linhasMeta.push(`Entidade: ${escapeHtml(metadados.entidade)}`);
  return `
    <div class="confirmacao-contexto card card--compacto">
      <p class="section-title" style="margin-top:0">Documento para</p>
      ${pessoas?.length > 1 ? `
      <div class="field">
        <label for="${escapeHtml(prefixo)}-pessoa">Titular</label>
        <select id="${escapeHtml(prefixo)}-pessoa" data-action="mudar-pessoa">
          ${pessoas.map((p) => `<option value="${escapeHtml(p.id)}" ${String(p.id) === String(pessoaIdSelecionada) ? "selected" : ""}>${escapeHtml(p.nome || p.id)}</option>`).join("")}
        </select>
      </div>` : pessoas?.length === 1 ? `<p class="field-hint">${escapeHtml(pessoas[0].nome || "Titular")}</p>` : ""}
      <div class="row" style="gap:var(--space-3)">
        <div class="field" style="flex:1">
          <label for="${escapeHtml(prefixo)}-mes">Mês</label>
          <select id="${escapeHtml(prefixo)}-mes" data-action="mudar-mes">
            ${MESES.map((nome, i) => `<option value="${i + 1}" ${destino.mes === i + 1 ? "selected" : ""}>${escapeHtml(nome)}</option>`).join("")}
          </select>
        </div>
        <div class="field" style="flex:1">
          <label for="${escapeHtml(prefixo)}-ano">Ano fiscal</label>
          <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" id="${escapeHtml(prefixo)}-ano" data-action="mudar-ano" value="${escapeHtml(destino.anoFiscal)}" />
        </div>
      </div>
      ${linhasMeta.length ? `<ul class="field-hint confirmacao-metadados">${linhasMeta.map((l) => `<li>${l}</li>`).join("")}</ul>` : ""}
      ${avisos?.length ? `<div class="aviso-confirmacao" role="alert"><strong>Verifique antes de gravar:</strong><ul>${avisos.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul></div>` : ""}
    </div>`;
}

export function abrirConfirmacao({
  resultadoParsing, tipo, ficheiro, pessoas, pessoaIdInicial,
  contexto = {}, avisos = [], titulo = null, onConfirmar, onCancelar,
}) {
  const prefixo = `confirmacao-${++contadorDialogo}`;
  const overlay = document.createElement("div");
  overlay.className = "dialogo-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", `${prefixo}-titulo`);

  const ehTalao = tipo === "talao";
  const resumo = ehTalao ? { ...(resultadoParsing.resumo ?? {}) } : null;
  const linhasDesconto = ehTalao ? (resultadoParsing.linhasDesconto ?? []).map((l) => ({ ...l })) : null;
  const rubricas = !ehTalao ? (resultadoParsing.rubricas ?? []).map((r) => ({ ...r })) : null;
  let pessoaIdSelecionada = pessoaIdInicial ?? pessoas?.[0]?.id ?? null;
  const destino = {
    mes: contexto.mes ?? new Date().getMonth() + 1,
    anoFiscal: contexto.anoFiscal ?? new Date().getFullYear(),
  };
  const todosAvisos = [...avisos, ...(resultadoParsing.avisos ?? [])];

  const painel = document.createElement("div");
  painel.className = "card confirmacao-painel";
  overlay.appendChild(painel);
  document.body.appendChild(overlay);
  const libertarFoco = prenderFoco(overlay);
  let fechado = false;
  function fechar() {
    if (fechado) return;
    fechado = true;
    const pdfDoc = overlay.querySelector(".previa-pdf")?._pdfDoc;
    if (pdfDoc) {
      if (typeof pdfTexto.fecharDocumentoPdf === "function") pdfTexto.fecharDocumentoPdf(pdfDoc);
      else pdfDoc.destroy?.().catch?.(() => {});
    }
    overlay.remove();
    libertarFoco();
    onCancelar?.();
  }
  overlay.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });

  function render({ manterPrevia = false } = {}) {
    const previaAnterior = manterPrevia ? painel.querySelector(".previa-pdf") : null;
    painel.innerHTML = `
      <div class="confirmacao-coluna">
        <h2 id="${escapeHtml(prefixo)}-titulo" tabindex="-1">${escapeHtml(titulo ?? "Confirme os valores")}</h2>
        ${renderContexto({ pessoas, pessoaIdSelecionada, destino, metadados: resultadoParsing.metadados, avisos: todosAvisos, prefixo })}
        ${ehTalao ? renderTalao(resultadoParsing, resumo, linhasDesconto, prefixo) : renderListaRubricas(rubricas, tipo, prefixo)}
        <p class="campo-erro" data-confirmacao-erro role="alert" hidden></p>
        <div class="onboarding__nav confirmacao-acoes">
          <button type="button" class="btn btn-ghost" data-action="cancelar">Cancelar</button>
          <button type="button" class="btn btn-primary" data-action="confirmar">Guardar</button>
        </div>
      </div>
      <div class="previa-pdf"></div>`;
    if (previaAnterior?.childNodes.length) {
      painel.querySelector(".previa-pdf").replaceWith(previaAnterior);
    } else {
      montarPreviaPdf(painel.querySelector(".previa-pdf"), ficheiro);
    }
    ligar();
    atualizarCoerencia();
  }

  function atualizarCoerencia() {
    if (!ehTalao) return;
    const el = painel.querySelector("[data-resumo-coerencia]");
    if (!el) return;
    const bruto = resumo.bruto ?? 0;
    const descontos = (resumo.irsRetido ?? 0) + (resumo.segurancaSocial ?? 0) + (resumo.sindicato ?? 0) + (resumo.adse ?? 0);
    const liquidoEsperado = Math.round((bruto - descontos) * 100) / 100;
    if (resumo.liquido != null && Math.abs(liquidoEsperado - resumo.liquido) > 0.02) {
      el.textContent = `Atenção: bruto − descontos indicados = ${formatarMoedaPt(liquidoEsperado)}, mas o líquido indicado é ${formatarMoedaPt(resumo.liquido)}. A diferença será tratada como «outros descontos».`;
    } else {
      el.textContent = bruto ? `Bruto − descontos indicados = ${formatarMoedaPt(liquidoEsperado)}.` : "";
    }
  }

  function recalcularAPartirDasLinhas() {
    const somas = { irs: 0, ss: 0, sindicato: 0, adse: 0, outros: 0 };
    for (const l of linhasDesconto) {
      if (somas[l.categoriaClassificada] !== undefined) somas[l.categoriaClassificada] += Number(l.valorComRedu) || 0;
    }
    resumo.irsRetido = Math.round(somas.irs * 100) / 100;
    resumo.segurancaSocial = Math.round(somas.ss * 100) / 100;
    resumo.sindicato = Math.round(somas.sindicato * 100) / 100;
    resumo.adse = Math.round(somas.adse * 100) / 100;
  }

  function mostrarErroGeral(mensagem) {
    const el = painel.querySelector("[data-confirmacao-erro]");
    if (el) { el.textContent = mensagem; el.hidden = !mensagem; }
  }

  // Valida todos os campos visíveis; devolve lista de problemas.
  function validar() {
    const problemas = [];
    let extremo = false;
    const verificar = (el, resultado) => {
      if (!resultado.ok) { mostrarErroCampo(el, resultado.erro); problemas.push(resultado.erro); }
      else {
        limparErroCampo(el);
        if (resultado.valor !== null && Math.abs(resultado.valor) > LIMITE_EXTREMO) extremo = true;
      }
      return resultado;
    };
    if (ehTalao) {
      painel.querySelectorAll("[data-campo-resumo]").forEach((el) => {
        const r = verificar(el, parseValorPt(el.value));
        resumo[el.dataset.campoResumo] = r.ok ? r.valor : resumo[el.dataset.campoResumo];
      });
      const temAlgo = [resumo.bruto, resumo.irsRetido, resumo.segurancaSocial, resumo.liquido]
        .some((v) => v !== null && v !== undefined && v !== 0);
      if (!temAlgo) problemas.push("Documento vazio: indique pelo menos o vencimento bruto (ou cancele e marque o mês como sem rendimento).");
      if ((resumo.bruto ?? 0) > 0 && (resumo.liquido ?? 0) > (resumo.bruto ?? 0)) {
        problemas.push("O líquido não pode ser maior do que o bruto.");
      }
    } else {
      painel.querySelectorAll('[data-campo="valorComRedu"]').forEach((el) => {
        const idx = Number(el.dataset.idx);
        const r = verificar(el, parseValorPt(el.value, { permitirNegativo: true }));
        if (r.ok) rubricas[idx].valorComRedu = r.valor ?? 0;
      });
      const validas = rubricas.filter((r) => String(r.descricao ?? "").trim() && Number(r.valorComRedu) !== 0);
      if (!validas.length) problemas.push("Sem linhas com valor: adicione uma linha ou cancele e marque o mês como sem rendimento.");
    }
    const anoEl = painel.querySelector(`#${cssEscape(prefixo)}-ano`);
    const ano = Number(anoEl?.value);
    if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) {
      if (anoEl) mostrarErroCampo(anoEl, "Ano fiscal inválido.");
      problemas.push("Ano fiscal inválido.");
    } else {
      destino.anoFiscal = ano;
    }
    return { problemas, extremo };
  }

  function ligar() {
    painel.querySelector(`#${cssEscape(prefixo)}-pessoa`)?.addEventListener("change", (e) => {
      pessoaIdSelecionada = e.target.value;
    });
    painel.querySelector(`#${cssEscape(prefixo)}-mes`)?.addEventListener("change", (e) => {
      destino.mes = Number(e.target.value);
    });
    painel.querySelector(`#${cssEscape(prefixo)}-ano`)?.addEventListener("change", (e) => {
      destino.anoFiscal = Number(e.target.value);
    });
    if (ehTalao) {
      painel.querySelectorAll("[data-campo-resumo]").forEach((el) => {
        el.addEventListener("input", () => {
          const r = parseValorPt(el.value);
          if (r.ok) { resumo[el.dataset.campoResumo] = r.valor; limparErroCampo(el); }
          atualizarCoerencia();
        });
        el.addEventListener("blur", () => {
          const r = parseValorPt(el.value);
          if (!r.ok) mostrarErroCampo(el, r.erro);
          else el.value = formatarValorInput(r.valor);
        });
      });
      painel.querySelectorAll("[data-linha-categoria]").forEach((el) =>
        el.addEventListener("change", () => {
          const idx = Number(el.dataset.linhaCategoria);
          linhasDesconto[idx].categoriaClassificada = el.value;
          recalcularAPartirDasLinhas();
          const focoId = el.id;
          render({ manterPrevia: true });
          painel.querySelector(`#${cssEscape(focoId)}`)?.focus();
        })
      );
    } else {
      painel.querySelectorAll("[data-campo]").forEach((el) =>
        el.addEventListener("input", () => {
          const idx = Number(el.dataset.idx);
          const campo = el.dataset.campo;
          if (campo === "valorComRedu") {
            const r = parseValorPt(el.value, { permitirNegativo: true });
            if (r.ok) { rubricas[idx][campo] = r.valor ?? 0; limparErroCampo(el); }
          } else {
            rubricas[idx][campo] = el.value;
          }
        })
      );
      painel.querySelectorAll('[data-campo="valorComRedu"]').forEach((el) =>
        el.addEventListener("blur", () => {
          const r = parseValorPt(el.value, { permitirNegativo: true });
          if (!r.ok) mostrarErroCampo(el, r.erro);
          else el.value = formatarValorInput(r.valor);
        })
      );
      painel.querySelectorAll('[data-action="remover"]').forEach((el) =>
        el.addEventListener("click", () => {
          rubricas.splice(Number(el.dataset.idx), 1);
          render({ manterPrevia: true });
          painel.querySelector('[data-action="adicionar"]')?.focus();
        })
      );
      painel.querySelector('[data-action="adicionar"]')?.addEventListener("click", () => {
        rubricas.push({ descricao: "", tipo: "abono", categoria: tipo === "recibo_verde" ? "B" : "A", valorComRedu: 0 });
        render({ manterPrevia: true });
        painel.querySelector(`#${cssEscape(prefixo)}-desc-${rubricas.length - 1}`)?.focus();
      });
    }
    painel.querySelector('[data-action="cancelar"]').addEventListener("click", fechar);
    painel.querySelector('[data-action="confirmar"]').addEventListener("click", async (e) => {
      const botao = e.currentTarget;
      mostrarErroGeral("");
      const { problemas, extremo } = validar();
      if (problemas.length) {
        mostrarErroGeral(problemas[0]);
        painel.querySelector('[aria-invalid="true"]')?.focus();
        return;
      }
      if (extremo) {
        const ok = await dialogoConfirmacao({
          titulo: "Valor muito elevado",
          corpo: `<p>Um dos valores passa de ${escapeHtml(formatarMoedaPt(LIMITE_EXTREMO))}. Tem a certeza de que não há um dígito a mais?</p>`,
          confirmarLabel: "Sim, guardar assim",
          cancelarLabel: "Voltar e corrigir",
        });
        if (!ok) return;
      }
      botao.disabled = true;
      botao.textContent = "A guardar…";
      try {
        if (ehTalao) {
          const lembrar = painel.querySelector('[data-action="lembrar"]')?.checked ?? false;
          const correcoes = lembrar ? detetarCorrecoes() : {};
          await onConfirmar(rubricasFinaisDoResumo(resumo), correcoes, pessoaIdSelecionada, { ...destino });
        } else {
          await onConfirmar(
            rubricas.filter((r) => String(r.descricao ?? "").trim() && Number(r.valorComRedu) !== 0)
              .map((r) => ({ ...r, descricao: String(r.descricao).trim(), valorComRedu: Number(r.valorComRedu) })),
            undefined,
            pessoaIdSelecionada,
            { ...destino }
          );
        }
        fechar();
      } catch (err) {
        console.error("[Antecipa] Erro ao gravar o documento:", err);
        mostrarErroGeral("Não foi possível gravar. Tente novamente — os valores continuam aqui.");
        botao.disabled = false;
        botao.textContent = "Guardar";
      }
    });
  }

  function detetarCorrecoes() {
    const correcoes = {};
    for (const original of resultadoParsing.linhasDesconto ?? []) {
      const atual = linhasDesconto.find((l) => l.descricao === original.descricao && l.valorComRedu === original.valorComRedu);
      if (atual && atual.categoriaClassificada !== original.categoriaClassificada) {
        correcoes[chaveDescricao(original.descricao)] = atual.categoriaClassificada;
      }
    }
    return correcoes;
  }

  render();
  painel.querySelector("h2")?.focus({ preventScroll: true });
}

function rubricasFinaisDoResumo(resumo) {
  const bruto = resumo.bruto ?? 0;
  const irsRetido = resumo.irsRetido ?? 0;
  const segurancaSocial = resumo.segurancaSocial ?? 0;
  const sindicato = resumo.sindicato ?? 0;
  const adse = resumo.adse ?? 0;
  const liquido = resumo.liquido ?? bruto - irsRetido - segurancaSocial - sindicato - adse;
  const outrosDescontos = Math.max(
    Math.round((bruto - irsRetido - segurancaSocial - sindicato - adse - liquido) * 100) / 100,
    0
  );
  const rubricas = [{ descricao: "Vencimento bruto", categoria: "A", tipo: "abono", valorComRedu: bruto }];
  if (irsRetido) rubricas.push({ descricao: "IRS retido", categoria: "A", tipo: "desconto", valorComRedu: irsRetido, categoriaIRS: true });
  if (segurancaSocial) rubricas.push({ descricao: "Segurança Social", categoria: "A", tipo: "desconto", valorComRedu: segurancaSocial, categoriaSS: true });
  if (sindicato) rubricas.push({ descricao: "Sindicato", categoria: "A", tipo: "desconto", valorComRedu: sindicato, categoriaSindicato: true });
  if (adse) rubricas.push({ descricao: "ADSE", categoria: "A", tipo: "desconto", valorComRedu: adse, categoriaADSE: true });
  if (outrosDescontos) rubricas.push({ descricao: "Outros descontos", categoria: "A", tipo: "desconto", valorComRedu: outrosDescontos });
  return rubricas;
}
