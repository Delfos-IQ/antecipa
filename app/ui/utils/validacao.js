// ui/utils/validacao.js
// Utilitários partilhados de UX (v2.80): validação de valores em formato
// pt-PT, NIF, datas reais, mensagens de erro junto ao campo, indicador de
// gravação automática, avisos temporários (com «Desfazer») e diálogo de
// confirmação acessível. Sem dependências de storage/motor — só DOM.
import { escapeHtml } from "./escape-html.js";

export { escapeHtml };

// Escapa um valor para uso dentro de um seletor CSS (IDs vindos de dados
// guardados/importados nunca são de confiança).
export function cssEscape(valor) {
  const texto = String(valor ?? "");
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(texto);
  return texto.replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);
}

// Limites prudentes para valores monetários introduzidos à mão. Acima do
// limite «extremo» pede-se confirmação; acima do máximo rejeita-se.
export const LIMITE_EXTREMO = 250000;
export const LIMITE_MAXIMO = 10000000;

// Aceita formatos pt-PT e variantes comuns: "1.234,56", "1234,56",
// "1234.56", "1 234,56", "1.234" (milhares), com € opcional.
// Devolve { ok, valor, vazio, erro } — nunca transforma inválido em 0.
export function parseValorPt(texto, { min = null, max = LIMITE_MAXIMO, permitirNegativo = false } = {}) {
  // classe inclui NBSP (U+00A0) e espaço fino insecável (U+202F), usados
  // como separador de milhares em alguns documentos pt-PT, além de \s.
  // eslint-disable-next-line no-irregular-whitespace -- intencional, ver comentário acima
  const bruto = String(texto ?? "").trim().replace(/[€\s  ]/g, "");
  if (bruto === "" || bruto === "-" || bruto === "+") {
    return { ok: true, valor: null, vazio: true, erro: null };
  }
  let normalizado = bruto;
  const temVirgula = normalizado.includes(",");
  const temPonto = normalizado.includes(".");
  if (temVirgula && temPonto) {
    // O último separador é o decimal; o outro é de milhares.
    if (normalizado.lastIndexOf(",") > normalizado.lastIndexOf(".")) {
      normalizado = normalizado.replace(/\./g, "").replace(",", ".");
    } else {
      normalizado = normalizado.replace(/,/g, "");
    }
  } else if (temVirgula) {
    normalizado = normalizado.replace(",", ".");
  } else if (temPonto) {
    const partes = normalizado.split(".");
    // "1.234" ou "1.234.567": pontos de milhares (grupos de 3 dígitos).
    if (partes.length > 1 && partes.slice(1).every((p) => p.length === 3)) {
      normalizado = partes.join("");
    }
  }
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(normalizado)) {
    return { ok: false, valor: null, vazio: false, erro: "Valor inválido. Use por exemplo 1.234,56." };
  }
  const valor = Number(normalizado);
  if (!Number.isFinite(valor)) {
    return { ok: false, valor: null, vazio: false, erro: "Valor inválido ou demasiado grande." };
  }
  if (!permitirNegativo && valor < 0) {
    return { ok: false, valor, vazio: false, erro: "Este valor não pode ser negativo." };
  }
  if (min !== null && valor < min) {
    return { ok: false, valor, vazio: false, erro: `Valor abaixo do mínimo (${min}).` };
  }
  if (max !== null && valor > max) {
    return { ok: false, valor, vazio: false, erro: "Valor demasiado grande. Verifique se não há um dígito a mais." };
  }
  return { ok: true, valor: Math.round(valor * 100) / 100, vazio: false, erro: null };
}

// Formata um número para mostrar num campo editável em pt-PT (sem €).
export function formatarValorInput(valor) {
  if (valor === null || valor === undefined || valor === "" || !Number.isFinite(Number(valor))) return "";
  return new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(valor));
}

export function formatarMoedaPt(valor) {
  const n = Number.isFinite(Number(valor)) ? Number(valor) : 0;
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
}

// NIF português: 9 dígitos + dígito de controlo (módulo 11).
export function validarNif(nif) {
  const digitos = String(nif ?? "").replace(/\s/g, "");
  if (digitos === "") return { ok: true, vazio: true, erro: null };
  if (!/^\d{9}$/.test(digitos)) return { ok: false, vazio: false, erro: "O NIF tem 9 dígitos." };
  let soma = 0;
  for (let i = 0; i < 8; i++) soma += Number(digitos[i]) * (9 - i);
  let controlo = 11 - (soma % 11);
  if (controlo >= 10) controlo = 0;
  if (controlo !== Number(digitos[8])) {
    return { ok: false, vazio: false, erro: "NIF inválido: o dígito de controlo não confere." };
  }
  return { ok: true, vazio: false, erro: null };
}

// Data real (rejeita 31/02), não futura quando pedido, idade plausível.
// tipo: "titular" (16–110), "dependente" (0–40), "geral" (0–120).
export function validarDataNascimento(dia, mes, ano, { tipo = "geral", anoReferencia = null } = {}) {
  const d = String(dia ?? "").trim();
  const m = String(mes ?? "").trim();
  const a = String(ano ?? "").trim();
  if (!d && !m && !a) return { ok: true, vazio: true, iso: "", idade: null, erro: null };
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(a)) {
    return { ok: false, vazio: false, iso: "", idade: null, erro: "Preencha dia, mês e ano (DD/MM/AAAA) ou deixe tudo em branco." };
  }
  const dd = Number(d);
  const mm = Number(m);
  const aa = Number(a);
  const data = new Date(Date.UTC(aa, mm - 1, dd));
  if (data.getUTCFullYear() !== aa || data.getUTCMonth() !== mm - 1 || data.getUTCDate() !== dd) {
    return { ok: false, vazio: false, iso: "", idade: null, erro: "Esta data não existe no calendário." };
  }
  const hoje = new Date();
  if (data.getTime() > Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) {
    return { ok: false, vazio: false, iso: "", idade: null, erro: "A data de nascimento não pode estar no futuro." };
  }
  const ref = anoReferencia ?? hoje.getFullYear();
  let idade = ref - aa;
  if (mm > 12 || (mm === 12 && dd > 31)) idade -= 1;
  const limites = { titular: [14, 110], dependente: [0, 45], geral: [0, 120] }[tipo] ?? [0, 120];
  if (idade < limites[0] || idade > limites[1]) {
    return { ok: false, vazio: false, iso: "", idade, erro: `Idade implausível (${idade} anos). Verifique a data.` };
  }
  const iso = `${String(aa).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  return { ok: true, vazio: false, iso, idade, erro: null };
}

export function validarDataIso(iso, opcoes = {}) {
  const [a = "", m = "", d = ""] = String(iso ?? "").split("-");
  return validarDataNascimento(d, m, a, opcoes);
}

// Mostra/limpa um erro junto ao campo, ligado por aria-describedby e
// anunciado a leitores de ecrã (role="alert" no elemento de erro).
let contadorErro = 0;
export function mostrarErroCampo(campo, mensagem) {
  if (!campo) return;
  limparErroCampo(campo);
  if (!mensagem) return;
  const erro = document.createElement("p");
  erro.className = "campo-erro";
  erro.setAttribute("role", "alert");
  erro.id = campo.id ? `${campo.id}-erro` : `campo-erro-${++contadorErro}`;
  erro.textContent = mensagem;
  campo.setAttribute("aria-invalid", "true");
  const descritos = (campo.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
  if (!descritos.includes(erro.id)) campo.setAttribute("aria-describedby", [...descritos, erro.id].join(" "));
  campo.insertAdjacentElement("afterend", erro);
}

export function limparErroCampo(campo) {
  if (!campo) return;
  campo.removeAttribute("aria-invalid");
  const ids = (campo.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
  const restantes = [];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el?.classList.contains("campo-erro")) el.remove();
    else restantes.push(id);
  }
  if (restantes.length) campo.setAttribute("aria-describedby", restantes.join(" "));
  else campo.removeAttribute("aria-describedby");
}

// Indicador discreto de gravação automática («A guardar… / Guardado»).
export function criarIndicadorGuardado(container) {
  const el = document.createElement("p");
  el.className = "autosave-estado";
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  container?.prepend(el);
  let temporizador = null;
  return {
    elemento: el,
    aGuardar() {
      el.textContent = "A guardar…";
      el.dataset.estado = "a-guardar";
    },
    guardado() {
      const hora = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit" }).format(new Date());
      el.textContent = `Guardado às ${hora}`;
      el.dataset.estado = "guardado";
      clearTimeout(temporizador);
      temporizador = setTimeout(() => { el.textContent = "Guardado"; }, 4000);
    },
    erro(mensagem = "Erro ao guardar — tente outra vez.") {
      el.textContent = mensagem;
      el.dataset.estado = "erro";
    },
  };
}

// Envolve uma gravação assíncrona com o indicador e devolve sucesso/erro
// sem deixar rejeições por tratar.
export async function gravarComIndicador(indicador, fn) {
  indicador?.aGuardar();
  try {
    const resultado = await fn();
    indicador?.guardado();
    return { ok: true, resultado };
  } catch (err) {
    console.error("[Antecipa] Erro ao guardar:", err);
    indicador?.erro();
    return { ok: false, erro: err };
  }
}

// Aviso temporário acessível, opcionalmente com ação (ex.: Desfazer /
// Ver simulação). Só um de cada vez.
let toastAtual = null;
export function mostrarToast(mensagem, { acaoLabel = null, onAcao = null, duracaoMs = 8000 } = {}) {
  toastAtual?.remove();
  const toast = document.createElement("div");
  toast.className = "toast-aviso";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  const texto = document.createElement("span");
  texto.textContent = mensagem;
  toast.appendChild(texto);
  let temporizador = setTimeout(() => toast.remove(), duracaoMs);
  if (acaoLabel && onAcao) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btn btn-ghost toast-aviso__acao";
    botao.textContent = acaoLabel;
    botao.addEventListener("click", async () => {
      clearTimeout(temporizador);
      toast.remove();
      try { await onAcao(); } catch (err) { console.error("[Antecipa] Erro na ação do aviso:", err); }
    });
    toast.appendChild(botao);
  }
  const fechar = document.createElement("button");
  fechar.type = "button";
  fechar.className = "btn btn-ghost toast-aviso__fechar";
  fechar.setAttribute("aria-label", "Fechar aviso");
  fechar.textContent = "×";
  fechar.addEventListener("click", () => { clearTimeout(temporizador); toast.remove(); });
  toast.appendChild(fechar);
  document.body.appendChild(toast);
  toastAtual = toast;
  return toast;
}

// Contém o foco dentro de um diálogo e devolve-o ao elemento anterior ao
// fechar. Devolve função de limpeza.
export function prenderFoco(dialogo) {
  const anterior = document.activeElement;
  const seletor = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function aoTeclar(e) {
    if (e.key !== "Tab") return;
    const focaveis = [...dialogo.querySelectorAll(seletor)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focaveis.length) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  }
  dialogo.addEventListener("keydown", aoTeclar);
  return () => {
    dialogo.removeEventListener("keydown", aoTeclar);
    if (anterior && typeof anterior.focus === "function" && anterior.isConnected) anterior.focus();
  };
}

// Diálogo de confirmação próprio (substitui confirm()/alert() nativos):
// foco contido, Escape cancela, foco devolvido. Resolve true/false.
export function dialogoConfirmacao({ titulo, corpo = "", confirmarLabel = "Confirmar", cancelarLabel = "Cancelar", perigo = false }) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "dialogo-overlay";
    overlay.innerHTML = `
      <div class="card dialogo-confirmacao" role="alertdialog" aria-modal="true" aria-labelledby="dialogo-confirmacao-titulo" aria-describedby="dialogo-confirmacao-corpo">
        <h2 id="dialogo-confirmacao-titulo" tabindex="-1">${escapeHtml(titulo)}</h2>
        ${corpo ? `<div id="dialogo-confirmacao-corpo" class="dialogo-confirmacao__corpo">${corpo}</div>` : ""}
        <div class="onboarding__nav">
          <button type="button" class="btn btn-ghost" data-dialogo="cancelar">${escapeHtml(cancelarLabel)}</button>
          <button type="button" class="btn ${perigo ? "btn-perigo" : "btn-primary"}" data-dialogo="confirmar">${escapeHtml(confirmarLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const libertarFoco = prenderFoco(overlay);
    let resolvido = false;
    function fechar(valor) {
      if (resolvido) return;
      resolvido = true;
      overlay.remove();
      libertarFoco();
      resolve(valor);
    }
    overlay.querySelector('[data-dialogo="confirmar"]').addEventListener("click", () => fechar(true));
    overlay.querySelector('[data-dialogo="cancelar"]').addEventListener("click", () => fechar(false));
    overlay.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(false); });
    overlay.addEventListener("click", (e) => { if (e.target === overlay) fechar(false); });
    // Foco inicial no botão seguro (cancelar) em ações destrutivas.
    (perigo ? overlay.querySelector('[data-dialogo="cancelar"]') : overlay.querySelector('[data-dialogo="confirmar"]')).focus();
  });
}

export function dialogoAviso({ titulo, corpo = "", okLabel = "Entendido" }) {
  return dialogoConfirmacao({ titulo, corpo, confirmarLabel: okLabel, cancelarLabel: "Fechar" });
}
