// ui/onboarding.js
// Fluxo de 5 passos com barra de progresso (secção 8.1 do prompt de build).

import { pt } from "../data/i18n.js";
import { simboloSVG } from "./components/symbol.js";
import { saveHousehold, savePessoa, saveDependente, getHousehold } from "../storage/db.js";
import { quocienteEstimado } from "../engine/quociente.js";
import { escapeHtml, validarDataNascimento, mostrarErroCampo, limparErroCampo, dialogoAviso } from "./utils/validacao.js";
import { legislacaoFiscal } from "../data/legislacao-2026.js";

const ANOS_SUPORTADOS = [...new Set(legislacaoFiscal.map((t) => t.anoFiscal))].sort((a, b) => a - b);
// Ano de arranque: o corrente se já tiver tabela; senão o mais recente com
// tabela (nunca gravar um ano que depois bloqueia todos os ecrãs).
function anoArranque() {
  const atual = new Date().getFullYear();
  return ANOS_SUPORTADOS.includes(atual) ? atual : ANOS_SUPORTADOS[ANOS_SUPORTADOS.length - 1];
}

const TOTAL_PASSOS = 5; // 1..5, passo 0 é boas-vindas sem barra

export function criarOnboarding({ container, onConcluido }) {
  const estado = {
    passo: 0,
    situacao: null,
    regimeTributacao: "comparar_ambos",
    numDependentesEstimado: 0,
    // Um item por dependente estimado — preenchidos aqui mesmo no
    // definir, obrigando a ir ao Perfil depois). dia/mes/ano em vez de
    // <input type="date"> pelo mesmo motivo do Perfil (ver ventana-perfil.js):
    // o date picker nativo não deixa escrever o ano pelo teclado em vários
    // browsers/telemóveis.
    dependentesInfo: [],
    pessoas: [{ id: "A", nome: "" }],
    fontes: new Set(),
    // Confirmação obrigatória do aviso legal (passo 1) — só avança depois
    // de marcada. Ver comentário em data/i18n.js, onboarding.privacidade.
    confirmouAviso: false,
  };

  function render() {
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "onboarding";

    if (estado.passo > 0) {
      const progresso = document.createElement("p");
      progresso.className = "onboarding__progresso-texto";
      progresso.textContent = `Passo ${estado.passo} de ${TOTAL_PASSOS}`;
      wrap.appendChild(progresso);
      const barra = document.createElement("div");
      barra.className = "onboarding__progress";
      barra.setAttribute("role", "progressbar");
      barra.setAttribute("aria-label", `Progresso da configuração: passo ${estado.passo} de ${TOTAL_PASSOS}`);
      barra.setAttribute("aria-valuemin", "1");
      barra.setAttribute("aria-valuemax", String(TOTAL_PASSOS));
      barra.setAttribute("aria-valuenow", String(estado.passo));
      for (let i = 1; i <= TOTAL_PASSOS; i++) {
        const seg = document.createElement("i");
        seg.dataset.done = String(i <= estado.passo);
        barra.appendChild(seg);
      }
      wrap.appendChild(barra);
    }

    const passoEl = document.createElement("div");
    passoEl.className = "onboarding__step";
    passoEl.innerHTML = renderPasso();
    wrap.appendChild(passoEl);

    container.appendChild(wrap);
    ligarEventos(wrap);
    // Foco no título de cada passo (sem roubar o foco a quem está a escrever:
    // render() só corre em mudança de passo ou de estrutura).
    const titulo = wrap.querySelector("h1, h2");
    if (titulo) { titulo.setAttribute("tabindex", "-1"); titulo.focus({ preventScroll: true }); }
  }

  function renderPasso() {
    switch (estado.passo) {
      case 0:
        // Marca maior que em qualquer outro ecrã (150px) — este é o único
        return `
          <div class="onboarding__welcome">
            ${simboloSVG({ size: 150 })}
            <h1>${pt.onboarding.boasVindas.titulo}</h1>
            <p class="tagline">${pt.onboarding.boasVindas.tagline}</p>
            <p class="onboarding__promessa">${pt.onboarding.boasVindas.promessa}</p>
            <p class="field-hint">${pt.ventana14.ambitoCorpo}</p>
            <button class="btn btn-primary" data-action="seguinte">${pt.onboarding.boasVindas.cta}</button>
            <p class="field-hint">Grátis, sem conta. Portugal continental, residentes, Categoria A/B e capitais/mais-valias manuais. Não cobre Madeira/Açores, pensões, rendimentos prediais ou do estrangeiro, regimes especiais nem contabilidade organizada.</p>
            <div class="stack">
              <button class="btn btn-secondary" data-action="exemplo">Ver um exemplo com dados fictícios</button>
              <button class="btn btn-ghost" data-action="saltar">Saltar a configuração por agora</button>
            </div>
          </div>`;

      case 1:
        // O aviso legal vem primeiro, com o mesmo destaque visual (mesma
        // ficar como um texto secundário. O banner amarelo global
        // (legal-banner, sempre visível no resto da app) é escondido só
        // durante o onboarding para não duplicar esta mensagem — ver
        // toggleBannerLegal() em app.js.
        return `
          <h2>${pt.onboarding.privacidade.titulo}</h2>
          <div class="privacy-note privacy-note--aviso">
            ${iconeAviso()}
            <p>${pt.bannerLegal.texto}</p>
          </div>
          <div class="privacy-note">
            ${iconeCadeado()}
            <p>${pt.onboarding.privacidade.corpo}</p>
          </div>
          <label class="choice-card choice-card--confirmacao" data-selected="${estado.confirmouAviso}">
            <input type="checkbox" id="confirmar-aviso" ${estado.confirmouAviso ? "checked" : ""} />
            <span class="choice-card__title">${pt.onboarding.privacidade.confirmacao}</span>
          </label>
          ${navegacao(estado.confirmouAviso, pt.onboarding.privacidade.cta)}`;

      case 2:
        return `
          <h2>${pt.onboarding.agregado.titulo}</h2>
          <p class="muted">${pt.onboarding.agregado.pergunta}</p>
          <div class="choice-group" role="radiogroup">
            ${Object.entries(pt.onboarding.agregado.opcoes)
              .map(
                ([valor, o]) => `
              <label class="choice-card" data-selected="${estado.situacao === valor}">
                <input type="radio" name="situacao" value="${valor}" ${estado.situacao === valor ? "checked" : ""} />
                <span><span class="choice-card__title">${o.titulo}</span><br/><span class="choice-card__desc">${o.desc}</span></span>
              </label>`
              )
              .join("")}
          </div>
          ${estado.situacao === "casal" ? renderRegime() : ""}
          ${estado.situacao ? renderQuociente() : ""}
          ${navegacao(!!estado.situacao)}`;

      case 3:
        return `
          <h2>${pt.onboarding.sujeitosPassivos.titulo}</h2>
          <div class="stack">
            ${estado.pessoas.map((p, i) => renderCampoPessoa(p, i)).join("")}
            ${estado.situacao === "casal" && estado.pessoas.length === 1 ? `<button class="btn btn-secondary" data-action="adicionar-pessoa">+ Adicionar segunda pessoa</button>` : ""}
          </div>
          ${navegacao(!!estado.pessoas[0].nome.trim())}`;

      case 4:
        return `
          <h2>${pt.onboarding.fontesRendimento.titulo}</h2>
          <p class="muted">${pt.onboarding.fontesRendimento.pergunta}</p>
          <div class="choice-group">
            ${Object.entries(pt.onboarding.fontesRendimento.opcoes)
              .map(
                ([valor, label]) => `
              <label class="choice-card" data-selected="${estado.fontes.has(valor)}">
                <input type="checkbox" name="fonte" value="${valor}" ${estado.fontes.has(valor) ? "checked" : ""} />
                <span class="choice-card__title">${escapeHtml(label)}</span>
              </label>`
              )
              .join("")}
          </div>
          ${navegacao(estado.fontes.size > 0)}`;

      case 5: {
        const soCapitais = estado.fontes.size === 1 && estado.fontes.has("capitaisMaisValias");
        return `
          <h2>${pt.onboarding.primeiroDocumento.titulo}</h2>
          <p>${soCapitais ? "Para capitais e mais-valias, indique os valores anuais em Deduções — não precisa de documentos mensais." : pt.onboarding.primeiroDocumento.corpo}</p>
          <div class="stack">
            ${soCapitais
              ? `<button class="btn btn-primary btn-block" data-action="ir-deducoes">Indicar valores em Deduções</button>`
              : `<button class="btn btn-primary btn-block" data-action="carregar-primeiro">${pt.onboarding.primeiroDocumento.ctaCarregar} (PDF)</button>
                 <button class="btn btn-secondary btn-block" data-action="manual-primeiro">Introduzir o mês manualmente (sem PDF)</button>`}
            <button class="btn btn-ghost btn-block" data-action="explorar">${pt.onboarding.primeiroDocumento.ctaExplorar}</button>
          </div>
          <div class="onboarding__nav"><button class="btn btn-ghost" data-action="voltar">${pt.onboarding.voltar}</button><span></span></div>`;
      }
      default:
        return "";
    }
  }

  function renderRegime() {
    return `
      <p class="section-title" style="margin-top:var(--space-4)">${pt.onboarding.agregado.regimeTitulo}</p>
      <div class="choice-group">
        ${Object.entries(pt.onboarding.agregado.regimes)
          .map(
            ([valor, o]) => `
          <label class="choice-card" data-selected="${estado.regimeTributacao === valor}">
            <input type="radio" name="regime" value="${valor}" ${estado.regimeTributacao === valor ? "checked" : ""} />
            <span><span class="choice-card__title">${o.titulo}</span><br/><span class="choice-card__desc">${o.desc}</span></span>
          </label>`
          )
          .join("")}
      </div>`;
  }

  function renderQuociente() {
    const q = quocienteEstimado({
      regime: estado.situacao === "casal" ? (estado.regimeTributacao === "separada" ? "separada" : "conjunta") : "individual",
      numDependentes: estado.numDependentesEstimado,
      monoparental: estado.situacao !== "casal" && estado.numDependentesEstimado >= 1,
    });
    return `
      <div class="field" style="margin-top:var(--space-4)">
        <label for="num-dependentes">Número de dependentes (estimativa)</label>
        <input type="number" id="num-dependentes" min="0" max="10" step="1" inputmode="numeric" value="${estado.numDependentesEstimado}" aria-describedby="num-dependentes-ajuda" />
        <p class="field-hint" id="num-dependentes-ajuda">Entre 0 e 10. Pode completar os dados depois, em Perfil.</p>
        <p class="field-hint">${pt.onboarding.agregado.quocienteLabel}: <strong class="num">${q.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></p>
      </div>
      ${estado.numDependentesEstimado > 0 ? renderDependentesInfo() : ""}`;
  }

  function renderDependentesInfo() {
    return `
      <div class="stack" style="margin-top:var(--space-3)">
        <p class="section-title">Quem são os dependentes</p>
        <p class="field-hint">Pode deixar por preencher e completar mais tarde em Perfil.</p>
        ${estado.dependentesInfo
          .map((d, i) => {
            const [ano = "", mes = "", dia = ""] = (d.dataNascimento || "").split("-");
            return `
          <div class="card card--compacto">
            <div class="field">
              <label for="dep-nome-${i}">Nome</label>
              <input type="text" id="dep-nome-${i}" data-dep-onb-campo="nome" data-dep-onb-i="${i}" value="${escapeHtml(d.nome ?? "")}" placeholder="${pt.perfil.dependenteNomePlaceholder}" />
            </div>
            <div class="field">
              <span class="field-label">Data de nascimento</span>
              <div class="campo-data__linha">
                <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="DD" aria-label="Dia de nascimento do dependente ${i + 1}" class="campo-data__dia" data-dep-onb-campo="dia" data-dep-onb-i="${i}" value="${escapeHtml(dia)}" />
                <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="MM" aria-label="Mês de nascimento do dependente ${i + 1}" class="campo-data__mes" data-dep-onb-campo="mes" data-dep-onb-i="${i}" value="${escapeHtml(mes)}" />
                <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="AAAA" aria-label="Ano de nascimento do dependente ${i + 1}" class="campo-data__ano" data-dep-onb-campo="ano" data-dep-onb-i="${i}" value="${escapeHtml(ano)}" />
              </div>
              <label class="row" style="gap:var(--space-2);align-items:center;margin-top:var(--space-2)">
                <input type="checkbox" data-dep-onb-guarda="${i}" ${d.guarda === "partilhada" ? "checked" : ""} />
                <span>Guarda partilhada / residência alternada</span>
              </label>
            </div>
          </div>`;
          })
          .join("")}
      </div>`;
  }

  function renderCampoPessoa(p, i) {
    // Não pedimos o NIF pessoal: não é necessário para simular e só
    // aumentaria o risco se o dispositivo/backup fosse partilhado.
    return `
      <div class="card">
        <p class="row-between"><strong>${i === 0 ? "1.º titular" : "2.º titular"}</strong>${i === 1 ? `<button class="btn btn-ghost" data-action="remover-pessoa" data-id="${escapeHtml(p.id)}">Remover</button>` : ""}</p>
        <div class="field">
          <label for="nome-${escapeHtml(p.id)}">${pt.onboarding.sujeitosPassivos.nome}</label>
          <input type="text" id="nome-${escapeHtml(p.id)}" data-campo="nome" data-id="${escapeHtml(p.id)}" value="${escapeHtml(p.nome)}" autocomplete="name" />
          <p class="field-hint">Só para identificar os documentos de cada titular neste dispositivo.</p>
        </div>
      </div>`;
  }

  function navegacao(podeAvancar, labelCta) {
    return `
      <div class="onboarding__nav">
        <button class="btn btn-ghost" data-action="voltar">${pt.onboarding.voltar}</button>
        <button class="btn btn-primary" data-action="seguinte" ${podeAvancar ? "" : "disabled"}>${labelCta ?? pt.onboarding.seguinte}</button>
      </div>`;
  }

  function iconeCadeado() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M7 10V7a5 5 0 0110 0v3"/></svg>`;
  }

  // Mesmo ícone do banner legal global (index.html) — para o aviso ficar
  // reconhecível como "a mesma mensagem", só que aqui dentro da caixa
  // escura em vez do banner. Círculo-de-informação, não triângulo de
  // style.css/.legal-banner: é um disclaimer de rotina, não um alarme).
  function iconeAviso() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 10.5v6M12 7.5h.01"/></svg>`;
  }

  function ligarEventos(wrap) {
    wrap.querySelectorAll('[data-action="seguinte"]').forEach((el) => el.addEventListener("click", avancar));
    wrap.querySelectorAll('[data-action="voltar"]').forEach((el) => el.addEventListener("click", recuar));
    const chkAviso = wrap.querySelector("#confirmar-aviso");
    if (chkAviso) chkAviso.addEventListener("change", (e) => {
      estado.confirmouAviso = e.target.checked;
      e.target.closest(".choice-card").dataset.selected = String(estado.confirmouAviso);
      const btn = wrap.querySelector('[data-action="seguinte"]');
      if (btn) btn.disabled = !estado.confirmouAviso;
    });
    wrap.querySelectorAll('input[name="situacao"]').forEach((el) =>
      el.addEventListener("change", (e) => {
        estado.situacao = e.target.value;
        if (estado.situacao === "casal" && estado.pessoas.length === 1) {
          estado.pessoas.push({ id: "B", nome: "" });
        } else if (estado.situacao !== "casal" && estado.pessoas.length > 1) {
          // Só "casal/união de facto" tem dois sujeitos passivos — ao voltar
          // para uma situação de um só sujeito passivo, a 2ª pessoa
          // (adicionada automaticamente acima ou manualmente, ver
          // data-action="adicionar-pessoa") tem de ser descartada. Sem
          // isto, escolher "casal" e depois voltar a "sozinho(a)" deixava
          // sempre 2 pessoas por preencher, sem nenhuma forma de remover a
          // segunda.
          estado.pessoas = [estado.pessoas[0]];
        }
        render();
      })
    );
    wrap.querySelectorAll('input[name="regime"]').forEach((el) =>
      el.addEventListener("change", (e) => {
        estado.regimeTributacao = e.target.value;
        render();
      })
    );
    wrap.querySelectorAll('input[name="fonte"]').forEach((el) =>
      el.addEventListener("change", (e) => {
        if (e.target.checked) estado.fontes.add(e.target.value);
        else estado.fontes.delete(e.target.value);
        e.target.closest(".choice-card").dataset.selected = String(e.target.checked);
        const btn = wrap.querySelector('[data-action="seguinte"]');
        if (btn) btn.disabled = estado.fontes.size === 0;
      })
    );
    const numDep = wrap.querySelector("#num-dependentes");
    if (numDep) numDep.addEventListener("change", (e) => {
      const bruto = Number(e.target.value);
      if (!Number.isInteger(bruto) || bruto < 0 || bruto > 10) {
        mostrarErroCampo(e.target, "Indique um número inteiro entre 0 e 10.");
        e.target.value = String(estado.numDependentesEstimado);
        return;
      }
      limparErroCampo(e.target);
      estado.numDependentesEstimado = bruto;
      // Mantém dependentesInfo com o mesmo tamanho da estimativa — cresce
      // com entradas em branco, encolhe a partir do fim (nunca perde os
      // primeiros já preenchidos ao reduzir o número por engano).
      while (estado.dependentesInfo.length < estado.numDependentesEstimado) {
        estado.dependentesInfo.push({ nome: "", dataNascimento: "" });
      }
      estado.dependentesInfo.length = estado.numDependentesEstimado;
      render();
    });
    wrap.querySelectorAll('[data-dep-onb-campo="dia"], [data-dep-onb-campo="mes"], [data-dep-onb-campo="ano"]').forEach((el) =>
      el.addEventListener("input", () => {
        el.value = el.value.replace(/\D/g, "");
      })
    );
    wrap.querySelectorAll("[data-dep-onb-campo]").forEach((el) =>
      el.addEventListener("blur", (e) => {
        const i = Number(e.target.dataset.depOnbI);
        const campo = e.target.dataset.depOnbCampo;
        const dep = estado.dependentesInfo[i];
        if (!dep) return;
        if (campo === "nome") {
          dep.nome = e.target.value;
          return;
        }
        // Guarda dia/mês/ano em campos próprios (_dia/_mes/_ano) em vez de
        // os derivar sempre de dataNascimento — essa string só existe
        // quando os três já estão completos, por isso reconstruir a partir
        // dela perdia o dia/mês assim que se editava o campo seguinte
        // (bug apanhado no teste automático: preencher dia→mês→ano
        // gravava só o ano). Os campos _dia/_mes/_ano nunca são gravados
        // na BD — só dataNascimento, já composta, entra em saveDependente.
        if (campo === "dia") dep._dia = e.target.value;
        if (campo === "mes") dep._mes = e.target.value;
        if (campo === "ano") dep._ano = e.target.value;
        if (dep._dia && dep._mes && dep._ano) {
          const v = validarDataNascimento(dep._dia, dep._mes, dep._ano, { tipo: "dependente" });
          if (!v.ok) { mostrarErroCampo(e.target, v.erro); dep.dataNascimento = ""; return; }
          limparErroCampo(e.target);
          dep.dataNascimento = v.iso;
        } else {
          dep.dataNascimento = "";
        }
      })
    );
    wrap.querySelectorAll("[data-dep-onb-guarda]").forEach((el) =>
      el.addEventListener("change", (e) => {
        const dep = estado.dependentesInfo[Number(e.target.dataset.depOnbGuarda)];
        if (dep) dep.guarda = e.target.checked ? "partilhada" : "exclusiva";
      })
    );
    wrap.querySelectorAll("[data-campo]").forEach((el) =>
      el.addEventListener("input", (e) => {
        const pessoa = estado.pessoas.find((p) => p.id === e.target.dataset.id);
        if (pessoa) pessoa[e.target.dataset.campo] = e.target.value;
        const btnSeguinte = wrap.querySelector('[data-action="seguinte"]');
        if (btnSeguinte) btnSeguinte.disabled = !estado.pessoas[0].nome.trim();
      })
    );
    const btnAdd = wrap.querySelector('[data-action="adicionar-pessoa"]');
    if (btnAdd) btnAdd.addEventListener("click", () => {
      estado.pessoas.push({ id: "B", nome: "" });
      render();
    });
    wrap.querySelector('[data-action="remover-pessoa"]')?.addEventListener("click", () => {
      estado.pessoas = [estado.pessoas[0]];
      render();
    });
    wrap.querySelector('[data-action="carregar-primeiro"]')?.addEventListener("click", () => concluir({ abrirUpload: true }));
    wrap.querySelector('[data-action="manual-primeiro"]')?.addEventListener("click", () => concluir({ abrirManual: true }));
    wrap.querySelector('[data-action="ir-deducoes"]')?.addEventListener("click", () => concluir({ rotaDestino: "deducoes" }));
    wrap.querySelector('[data-action="explorar"]')?.addEventListener("click", () => concluir({}));
    wrap.querySelector('[data-action="saltar"]')?.addEventListener("click", () => saltar());
    wrap.querySelector('[data-action="exemplo"]')?.addEventListener("click", () => verExemplo());
  }

  function avancar() {
    if (estado.passo === TOTAL_PASSOS) return;
    estado.passo += 1;
    render();
  }
  function recuar() {
    if (estado.passo === 0) return;
    estado.passo -= 1;
    render();
  }

  async function concluir(opcoes = {}) {
    try {
      await saveHousehold({
        situacao: estado.situacao ?? "solteiro",
        regimeTributacao: estado.situacao === "casal" ? estado.regimeTributacao : "individual",
        anoFiscalAtivo: anoArranque(),
        fontesRendimento: [...estado.fontes],
        onboardingConcluido: true,
      });
      for (const p of estado.pessoas) {
        if (p.nome.trim()) await savePessoa({ id: p.id, nome: p.nome.trim() });
      }
      for (const d of estado.dependentesInfo) {
        await saveDependente({ nome: (d.nome ?? "").trim(), dataNascimento: d.dataNascimento ?? "", guarda: d.guarda ?? "exclusiva" });
      }
      onConcluido(opcoes);
    } catch (err) {
      console.error("[Antecipa] Erro ao concluir a configuração:", err);
      await dialogoAviso({ titulo: "Não foi possível guardar a configuração", corpo: "<p>Tente outra vez. Se estiver em modo privado, abra o Antecipa numa janela normal do browser.</p>" });
    }
  }

  // Saltar: cria o mínimo para explorar (um titular genérico editável em
  // Perfil) sem inventar rendimentos.
  async function saltar() {
    estado.situacao = estado.situacao ?? "solteiro";
    if (!estado.pessoas[0].nome.trim()) estado.pessoas[0].nome = "Titular";
    await concluir({});
  }

  // Exemplo fictício claramente marcado — valores inventados só para ver
  // como a simulação se apresenta; podem ser apagados em Perfil/Meses.
  async function verExemplo() {
    estado.situacao = "solteiro";
    estado.pessoas = [{ id: "A", nome: "Exemplo fictício" }];
    estado.fontes = new Set(["trabalhoDependente"]);
    await concluir({ exemplo: true, abrirManual: true });
    await dialogoAviso({
      titulo: "Isto é um exemplo",
      corpo: "<p>«Exemplo fictício» é só um nome de demonstração, sem rendimentos reais. Introduza um mês manual ou carregue um documento para ver a simulação a mexer; apague ou edite tudo em Perfil e Meses quando quiser começar a sério.</p>",
    });
  }

  render();
  return { render };
}

export async function precisaOnboarding() {
  const household = await getHousehold();
  return !household || !household.onboardingConcluido;
}
