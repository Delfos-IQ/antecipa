// app.js
// Bootstrap + router entre onboarding e os ecrãs principais.
// v2.80: arranque robusto — ecrã de carga, rede global de erros, timeout
// visível se a base de dados local não responder e saída guiada quando o
// ano fiscal ativo ainda não tem tabela. Nunca um ecrã em branco silencioso.

import { criarOnboarding, precisaOnboarding } from "./ui/onboarding.js";
import { renderVentanasMensais } from "./ui/ventanas-mensais.js";
import { renderVentana13 } from "./ui/ventana-13.js";
import { renderVentana14 } from "./ui/ventana-14.js";
import { renderVentanaDeducoes } from "./ui/ventana-deducoes.js";
import { renderVentanaPerfil } from "./ui/ventana-perfil.js";
import * as armazenamento from "./storage/db.js";
import { legislacaoFiscal } from "./data/legislacao-2026.js";
import { pt } from "./data/i18n.js";
import { escapeHtml, mostrarToast } from "./ui/utils/validacao.js";

const main = document.getElementById("main-view");
const bottomNav = document.getElementById("bottom-nav");
const legalBanner = document.querySelector(".legal-banner");
const bannerLegalTexto = document.getElementById("legal-banner-texto");
if (bannerLegalTexto) bannerLegalTexto.textContent = pt.bannerLegal.texto;
if (bottomNav) bottomNav.setAttribute("aria-label", "Navegação principal");
// main inteiro como live region anunciava re-renderizações grandes; os
// avisos passam por regiões pequenas próprias (toast/estado de gravação).
main?.removeAttribute("aria-live");

const updateToast = document.getElementById("update-toast");
const updateToastTexto = document.getElementById("update-toast-texto");
const updateToastBtn = document.getElementById("update-toast-btn");
if (updateToastTexto) updateToastTexto.textContent = pt.updateToast.texto;
if (updateToastBtn) updateToastBtn.textContent = pt.updateToast.botao;

export const ANOS_SUPORTADOS = [...new Set(legislacaoFiscal.map((t) => t.anoFiscal))].sort((a, b) => a - b);
const anoValidoMaisRecente = () => ANOS_SUPORTADOS[ANOS_SUPORTADOS.length - 1];

let arranqueConcluido = false;
let erroMostrado = false;

// --- Ecrãs de carga / erro -------------------------------------------------

function mostrarCarga(mensagem = "A abrir os seus dados guardados neste dispositivo…") {
  if (!main) return;
  main.innerHTML = `
    <div class="estado-arranque" role="status" aria-live="polite">
      <p class="estado-arranque__titulo">Antecipa</p>
      <p class="muted">${escapeHtml(mensagem)}</p>
      <p class="field-hint">Se demorar mais do que alguns segundos, feche outras abas do Antecipa — podem estar a bloquear o acesso aos dados.</p>
    </div>`;
}

function descarregarTexto(texto, nome) {
  const url = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function tentarExportarBackup() {
  if (typeof armazenamento.exportarTudo !== "function") return false;
  const dump = await armazenamento.exportarTudo();
  descarregarTexto(JSON.stringify(dump, null, 2), `antecipa-backup-${new Date().toISOString().slice(0, 10)}.json`);
  return true;
}

// Ecrã de erro acionável: tentar de novo, exportar (se a base responder),
// instruções para limpar dados do site (último recurso, com aviso claro).
function mostrarErroArranque(erro, { titulo = "Não conseguimos abrir os dados guardados neste browser", detalhe = "" } = {}) {
  if (!main || erroMostrado) return;
  erroMostrado = true;
  console.error("[Antecipa] Erro de arranque:", erro);
  if (bottomNav) bottomNav.hidden = true;
  main.innerHTML = `
    <div class="estado-arranque estado-arranque--erro" role="alert">
      <h1 tabindex="-1">${escapeHtml(titulo)}</h1>
      <p>${escapeHtml(detalhe || "Pode ser uma aba antiga a bloquear o acesso, o modo privado do browser ou dados locais danificados. Os seus dados não foram apagados por este erro.")}</p>
      <div class="stack">
        <button type="button" class="btn btn-primary btn-block" data-erro-acao="tentar">Tentar novamente</button>
        <button type="button" class="btn btn-secondary btn-block" data-erro-acao="exportar">Exportar backup (se for possível)</button>
      </div>
      <details class="estado-arranque__ajuda">
        <summary>Se continuar a falhar</summary>
        <ol>
          <li>Feche todas as outras abas/janelas do Antecipa e tente de novo.</li>
          <li>Se estiver em modo privado/anónimo, abra o Antecipa numa janela normal.</li>
          <li>Último recurso: nas definições do browser, apague os dados do site (cookies e dados de sites / armazenamento) apenas para este endereço. <strong>Isto apaga a simulação guardada neste dispositivo</strong> — exporte um backup antes, se conseguir.</li>
        </ol>
        <p class="field-hint">Nunca envie documentos fiscais nem backups por email para pedir ajuda: descreva apenas o erro.</p>
      </details>
      <p class="field-hint" data-erro-estado role="status" aria-live="polite"></p>
    </div>`;
  main.querySelector("h1")?.focus();
  main.querySelector('[data-erro-acao="tentar"]')?.addEventListener("click", () => window.location.reload());
  main.querySelector('[data-erro-acao="exportar"]')?.addEventListener("click", async (e) => {
    const estado = main.querySelector("[data-erro-estado]");
    e.currentTarget.disabled = true;
    try {
      const ok = await comTimeout(tentarExportarBackup(), 8000);
      if (estado) estado.textContent = ok
        ? "Backup exportado. Atenção: o ficheiro não está encriptado — guarde-o num sítio seguro."
        : "Não foi possível exportar a partir daqui.";
    } catch {
      if (estado) estado.textContent = "Não foi possível exportar: a base de dados não respondeu.";
    } finally {
      e.currentTarget.disabled = false;
    }
  });
}

// Ano ativo sem tabela: saída guiada para um ano válido, sem ficar preso
// (Perfil também falharia, por isso a recuperação vive aqui).
function mostrarAnoSemTabela(anoFiscal) {
  const valido = anoValidoMaisRecente();
  if (bottomNav) bottomNav.hidden = true;
  main.innerHTML = `
    <div class="estado-arranque" role="alert">
      <h1 tabindex="-1">A tabela fiscal de ${escapeHtml(anoFiscal)} ainda não está disponível</h1>
      <p>Os seus dados de ${escapeHtml(anoFiscal)} ficam guardados, mas ainda não há regras fiscais publicadas nesta versão para simular esse ano. Anos com tabela: ${ANOS_SUPORTADOS.map(escapeHtml).join(", ")}.</p>
      <div class="stack">
        <button type="button" class="btn btn-primary btn-block" data-ano-acao="usar-valido">Usar ${escapeHtml(valido)} por agora</button>
        <button type="button" class="btn btn-secondary btn-block" data-ano-acao="exportar">Exportar backup</button>
      </div>
      <p class="field-hint" data-ano-estado role="status" aria-live="polite"></p>
    </div>`;
  main.querySelector("h1")?.focus();
  main.querySelector('[data-ano-acao="usar-valido"]')?.addEventListener("click", async () => {
    try {
      if (typeof armazenamento.definirAnoFiscalAtivo === "function") {
        await armazenamento.definirAnoFiscalAtivo(valido);
      } else if (typeof armazenamento.saveHousehold === "function") {
        await armazenamento.saveHousehold({ anoFiscalAtivo: valido });
      }
      erroMostrado = false;
      if (bottomNav) bottomNav.hidden = false;
      await navegar("mensal");
    } catch (err) {
      mostrarErroArranque(err);
    }
  });
  main.querySelector('[data-ano-acao="exportar"]')?.addEventListener("click", async () => {
    const estado = main.querySelector("[data-ano-estado]");
    try {
      const ok = await comTimeout(tentarExportarBackup(), 8000);
      if (estado) estado.textContent = ok ? "Backup exportado (ficheiro não encriptado — guarde-o em segurança)." : "Não foi possível exportar.";
    } catch {
      if (estado) estado.textContent = "Não foi possível exportar neste momento.";
    }
  });
}

function comTimeout(promessa, ms, mensagem = "A base de dados local não respondeu a tempo.") {
  return Promise.race([
    promessa,
    new Promise((_, reject) => setTimeout(() => reject(new Error(mensagem)), ms)),
  ]);
}

// Rede global: erros inesperados depois do arranque mostram aviso sem
// apagar o ecrã; durante o arranque, mostram o ecrã de recuperação.
window.addEventListener("error", (e) => {
  if (!arranqueConcluido) mostrarErroArranque(e.error ?? e.message);
  else {
    console.error("[Antecipa] Erro inesperado:", e.error ?? e.message);
    mostrarToast("Algo correu mal. Os dados já guardados não foram apagados; se o ecrã parecer errado, recarregue a página.");
  }
});
window.addEventListener("unhandledrejection", (e) => {
  if (!arranqueConcluido) mostrarErroArranque(e.reason);
  else {
    console.error("[Antecipa] Erro inesperado:", e.reason);
    mostrarToast("Algo correu mal ao guardar ou calcular. Verifique o valor e tente outra vez.");
  }
});

async function pedirArmazenamentoPersistente() {
  // API de segurança/storage quando existir; senão, pedido direto ao browser.
  try {
    if (typeof armazenamento.pedirPersistencia === "function") return await armazenamento.pedirPersistencia();
    if (typeof armazenamento.garantirPersistencia === "function") return await armazenamento.garantirPersistencia();
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* persistência é um bónus, nunca bloqueia o arranque */ }
  return false;
}

async function bootstrap() {
  mostrarCarga();
  const precisa = await comTimeout(precisaOnboarding(), 10000);
  if (precisa) {
    bottomNav.hidden = true;
    if (legalBanner) legalBanner.hidden = true;
    criarOnboarding({
      container: main,
      onConcluido: async (opcoes = {}) => {
        bottomNav.hidden = false;
        if (legalBanner) legalBanner.hidden = false;
        arranqueConcluido = true;
        pedirArmazenamentoPersistente();
        await navegar(opcoes.rotaDestino ?? "mensal", opcoes);
      },
    });
    arranqueConcluido = true;
  } else {
    bottomNav.hidden = false;
    await navegar("mensal");
    arranqueConcluido = true;
    pedirArmazenamentoPersistente();
  }
  registarServiceWorker();
}

const TITULOS_ROTA = {
  mensal: "Meses",
  acumulado: "Resumo",
  deducoes: "Deduções",
  simulacao: "Simulação",
  perfil: "Perfil",
};

async function navegar(rota, opcoes = {}) {
  try {
    const household = await comTimeout(armazenamento.getHousehold(), 10000);
    let anoFiscal = household?.anoFiscalAtivo ?? anoValidoMaisRecente();
    if (!ANOS_SUPORTADOS.includes(anoFiscal)) {
      mostrarAnoSemTabela(anoFiscal);
      return;
    }
    bottomNav.querySelectorAll(".bottom-nav__item").forEach((btn) => {
      if (btn.dataset.rota === rota) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    document.title = `${TITULOS_ROTA[rota] ?? "Antecipa"} ${anoFiscal} — Antecipa`;
    main.innerHTML = `<p class="muted" role="status">A carregar…</p>`;
    if (rota === "mensal") {
      await renderVentanasMensais({
        container: main,
        anoFiscal,
        mesParaAbrir: opcoes.abrirUpload || opcoes.abrirManual ? new Date().getMonth() + 1 : null,
        abrirUpload: !!opcoes.abrirUpload,
        abrirManual: !!opcoes.abrirManual,
        onIrSimulacao: () => navegar("simulacao"),
      });
    } else if (rota === "acumulado") {
      await renderVentana13({ container: main, anoFiscal, onNavegar: navegar });
    } else if (rota === "deducoes") {
      await renderVentanaDeducoes({ container: main, anoFiscal, onNavegar: navegar });
    } else if (rota === "simulacao") {
      await renderVentana14({ container: main, anoFiscal, onNavegar: navegar });
    } else if (rota === "perfil") {
      await renderVentanaPerfil({ container: main, anoFiscal, onAnoFiscalMudou: () => {}, onNavegar: navegar });
    }
  } catch (err) {
    if (!arranqueConcluido) {
      mostrarErroArranque(err);
      return;
    }
    console.error("[Antecipa] Erro ao abrir o ecrã:", err);
    main.innerHTML = `
      <div class="estado-arranque estado-arranque--erro" role="alert">
        <h1 tabindex="-1">Este ecrã não conseguiu abrir</h1>
        <p>Os dados guardados não foram apagados. Pode tentar outra vez ou voltar aos Meses.</p>
        <div class="stack">
          <button type="button" class="btn btn-primary btn-block" data-ecra-acao="tentar">Tentar novamente</button>
          <button type="button" class="btn btn-secondary btn-block" data-ecra-acao="meses">Voltar aos Meses</button>
        </div>
      </div>`;
    main.querySelector("h1")?.focus();
    main.querySelector('[data-ecra-acao="tentar"]')?.addEventListener("click", () => navegar(rota, opcoes));
    main.querySelector('[data-ecra-acao="meses"]')?.addEventListener("click", () => navegar("mensal"));
  }
}

bottomNav?.querySelectorAll(".bottom-nav__item").forEach((btn) =>
  btn.addEventListener("click", () => navegar(btn.dataset.rota))
);

// Aviso de nova versão: mostra quando um service worker novo instala
// (nunca na primeira instalação) e verifica atualizações ao voltar à aba.
function mostrarAvisoAtualizacao() {
  if (!updateToast || updateToast.dataset.mostrado === "true") return;
  updateToast.dataset.mostrado = "true";
  updateToast.hidden = false;
}

function registarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register("./sw.js")
    .then((registration) => {
      if (registration.waiting && navigator.serviceWorker.controller) mostrarAvisoAtualizacao();
      registration.addEventListener("updatefound", () => {
        const novoWorker = registration.installing;
        if (!novoWorker) return;
        novoWorker.addEventListener("statechange", () => {
          if (novoWorker.state === "installed" && navigator.serviceWorker.controller) mostrarAvisoAtualizacao();
        });
      });
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") registration.update().catch(() => {});
      });
    })
    .catch((err) => console.warn("[Antecipa] Falha ao registar o service worker:", err));
  updateToastBtn?.addEventListener("click", () => window.location.reload());
}

bootstrap().catch((err) => mostrarErroArranque(err));
