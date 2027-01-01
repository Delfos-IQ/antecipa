// ui/ventana-perfil.js
// Ventana "Perfil" — identidade do agregado, gestão multi-ano fiscal
// (trocar de exercício, exportar backup, limpar dados) e regresso ao
// ecrã de boas-vindas. Não fazia parte do desenho original (secção 8);
//
// aqui foi promovido a tab própria — ver ui/ventana-deducoes.js — por ser
// um input fiscal que alimenta diretamente a Simulação, não uma
// definição de conta como o resto desta ventana.

import { pt } from "../data/i18n.js";
import { revisaoFiscal, obterTabelaFiscal } from "../data/legislacao-2026.js";
import { VERSAO_ATUAL, HISTORICO_VERSOES } from "../data/versao.js";
import { valorDeducaoAscendente, valorDeducaoLares } from "../engine/calculo-irs.js";
import { valoresDeducaoDependentes } from "../engine/deducoes/dependentes.js";
import { escapeHtml } from "./utils/escape-html.js";
import * as armazenamento from "../storage/db.js";
import {
  parseValorPt, formatarValorInput, validarDataNascimento, mostrarErroCampo,
  limparErroCampo, criarIndicadorGuardado, gravarComIndicador, mostrarToast,
  dialogoConfirmacao, dialogoAviso, cssEscape,
} from "./utils/validacao.js";
import { legislacaoFiscal } from "../data/legislacao-2026.js";
import {
  getHousehold,
  getPessoas,
  saveHousehold,
  savePessoa,
  removePessoa,
  getDependentes,
  saveDependente,
  removeDependente,
  getAscendentes,
  saveAscendente,
  removeAscendente,
  getAnosFiscaisComDados,
  exportarTudo,
  importarTudo,
  limparAnoFiscal,
  limparTudo,
  definirAnoFiscalAtivo,
} from "../storage/db.js";

const ANOS_SUPORTADOS = [...new Set(legislacaoFiscal.map((t) => t.anoFiscal))].sort((a, b) => a - b);

// "premium" pedido pelo utilizador: "agrupar por tarjetas, darle un aspecto
// premium") — mesmo estilo (viewBox 24x24, stroke="currentColor",
// stroke-width="1.8", sem fill) já usado nos ícones da navegação
// principal (ver index.html), para não introduzir um 2º estilo de ícone
// na mesma app.
const ICONES_PERFIL = {
  agregado: `<circle cx="8" cy="8" r="3.2"/><path d="M2.5 20c0-3.3 2.8-5 5.5-5s5.5 1.7 5.5 5"/><path d="M15 6.2a3.2 3.2 0 0 1 0 6.3"/><path d="M16.2 13.2c2 .6 3 2.1 3 4.3"/>`,
  dependentes: `<circle cx="12" cy="12" r="9"/><path d="M8.5 10h.01M15.5 10h.01"/><path d="M8 14.5c1.1 1.2 2.5 1.8 4 1.8s2.9-.6 4-1.8"/>`,
  ascendentes: `<path d="M12 20s-7-4.3-9.2-8.4C1.2 8.4 2.6 5 6 5c2 0 3.3 1.1 4 2.2.7-1.1 2-2.2 4-2.2 3.4 0 4.8 3.4 3.2 6.6C19 15.7 12 20 12 20z"/>`,
  anoFiscal: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m8.5 14.5 2 2 4-4"/>`,
  higiene: `<path d="M12 3l7 3v6c0 4.3-3 7.3-7 9-4-1.7-7-4.7-7-9V6l7-3z"/><path d="m9 12 2 2 4-4"/>`,
  navegacao: `<path d="M3 12l9-8 9 8"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"/>`,
};

function cabecalhoCartao(chaveIcone, titulo) {
  return `
    <div class="card-header-icone">
      <span class="card-header-icone__chip">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES_PERFIL[chaveIcone]}</svg>
      </span>
      <h3 class="section-title">${escapeHtml(titulo)}</h3>
    </div>`;
}

// Mesma lógica de idadeDoDependenteNoAno em engine/calculo-irs.js — aqui só
// para mostrar ao utilizador que escalão se aplica a cada dependente,
// nunca usada para o cálculo em si (esse continua a viver só no motor).
function idadeNoAno(dataNascimento, anoFiscal) {
  if (!dataNascimento) return null;
  const nascimento = new Date(dataNascimento);
  if (Number.isNaN(nascimento.getTime())) return null;
  const referencia = new Date(`${anoFiscal}-12-31`);
  let idade = referencia.getFullYear() - nascimento.getFullYear();
  const aindaNaoFezAnos =
    referencia.getMonth() < nascimento.getMonth() ||
    (referencia.getMonth() === nascimento.getMonth() && referencia.getDate() < nascimento.getDate());
  if (aindaNaoFezAnos) idade -= 1;
  return idade;
}

function formatarDataHora(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatarMoeda(valor) {
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" })
    .format(valor ?? 0)
    .replace(" €", '<span class="moeda">€</span>');
}

function descarregarJSON(objeto, nomeFicheiro) {
  const blob = new Blob([JSON.stringify(objeto, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeFicheiro;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Modelos aprendidos: usa a API de storage quando existir; sem API,
// devolve null e o cartão não aparece (nunca inventa uma lista).
async function listarModelosAprendidos() {
  const listar = armazenamento.listarModelosEntidade ?? armazenamento.getModelosEntidade ??
    armazenamento.getTodosModelosEntidade ?? armazenamento.listarModelosAprendidos ?? null;
  if (typeof listar !== "function") return null;
  try {
    const lista = await listar();
    return Array.isArray(lista) ? lista : Object.entries(lista ?? {}).map(([nif, m]) => ({ nif, ...(m ?? {}) }));
  } catch { return null; }
}
async function apagarModeloAprendido(id) {
  const apagar = armazenamento.removerModeloEntidade ?? armazenamento.apagarModeloEntidade ??
    armazenamento.removerModeloAprendido ?? armazenamento.apagarModeloAprendido ?? null;
  if (typeof apagar !== "function") return false;
  await apagar(id);
  return true;
}

export async function renderVentanaPerfil({ container, anoFiscal, onAnoFiscalMudou }) {
  // Estado transitório dia/mês/ano por dependente (id → { dia, mes, ano }),
  // vive fora de montar() para sobreviver aos re-renders que cada blur
  // dispara. Sem isto: preencher "dia" grava dataNascimento="" (porque
  // mês/ano ainda faltam) e o re-render seguinte voltava a mostrar os 3
  // campos vazios — perdendo o "dia" já escrito antes de chegar a "mês".
  const dataNascPendente = new Map();
  // Mesmo padrão acima, agora para a data de nascimento do(s) sujeito(s)
  // Jovem, que precisa da idade de cada titular, e que também resolve o
  // teto do PPR por idade que ainda usava sempre o valor mais alto por
  // falta desta data — ver engine/calculo-irs.js).
  const pessoaDataNascPendente = new Map();

  await montar();

  async function montar() {
    const household = await getHousehold();
    // O cartão do AtlasCore fica invisível por omissão (é uma funcionalidade
    // pessoal do Daniel, não para o público geral do Antecipa): só aparece
    // depois de abrir a app com ?atlascore=1 na URL, uma vez. Essa visita
    // fica memorizada (household.atlasCore.revelado) para não ter de repetir
    // o parâmetro sempre — e continua a aparecer se alguém já o ativou.
    if (new URLSearchParams(location.search).get("atlascore") === "1" && !household?.atlasCore?.revelado) {
      await saveHousehold({ atlasCore: { ...(household?.atlasCore ?? {}), revelado: true } });
      if (household) household.atlasCore = { ...(household.atlasCore ?? {}), revelado: true };
    }
    const mostrarAtlasCore = Boolean(household?.atlasCore?.revelado || household?.atlasCore?.ativo);
    const pessoas = await getPessoas();
    const dependentes = (await getDependentes()).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    const ascendentes = (await getAscendentes()).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    const anos = await getAnosFiscaisComDados();
    const anoAtivo = household?.anoFiscalAtivo ?? anoFiscal;

    // Garante que o ano ativo aparece sempre na lista de anos disponíveis,
    // mesmo que ainda não tenha nenhum documento carregado.
    const anosDisponiveis = [...new Set([...anos, anoAtivo, new Date().getFullYear()])].sort((a, b) => a - b);

    // Mesmos limites usados pelo motor (engine/calculo-irs.js) — reutiliza
    // valorDeducaoPorDependente diretamente em vez de duplicar a fórmula
    // aqui, para nunca divergir do valor que a Simulação acaba por mostrar.
    const tabelaFiscalAtiva = obterTabelaFiscal(anoAtivo);
    const limitesDeducoes = tabelaFiscalAtiva.limitesDeducoes;
    const configIrsJovem = tabelaFiscalAtiva.irsJovem;

    const modelosAprendidos = await listarModelosAprendidos();
    container.innerHTML = `
      <h2>${pt.perfil.titulo} · ${escapeHtml(anoAtivo)}</h2>
      <span data-autosave-slot></span>
      ${household?.situacao !== "casal" && pessoas.length > 1 ? `<p class="aviso-confirmacao" role="alert">A situação indica um só titular, mas há ${escapeHtml(pessoas.length)} titulares registados. Ajuste a situação ou remova o titular a mais para a simulação ficar coerente.</p>` : ""}
      ${household?.situacao === "casal" && pessoas.length < 2 ? `<p class="aviso-confirmacao" role="alert">Situação de casal com um só titular registado — adicione o segundo titular para comparar regimes.</p>` : ""}

      <div class="cartoes-grid">
      <div class="card">
        ${cabecalhoCartao("agregado", pt.perfil.agregadoTitulo)}
        <div class="field" style="margin-top:var(--space-2)">
          <label for="agregado-situacao">${pt.perfil.situacaoLabel}</label>
          <select id="agregado-situacao" data-action="mudar-situacao">
            ${Object.entries(pt.onboarding.agregado.opcoes)
              .map(([valor, o]) => `<option value="${escapeHtml(valor)}" ${household?.situacao === valor ? "selected" : ""}>${o.titulo}</option>`)
              .join("")}
          </select>
        </div>
        ${
          household?.situacao === "casal"
            ? `<div class="field">
                <label for="agregado-regime">${pt.onboarding.agregado.regimeTitulo}</label>
                <select id="agregado-regime" data-action="mudar-regime">
                  ${Object.entries(pt.onboarding.agregado.regimes)
                    .map(([valor, o]) => `<option value="${escapeHtml(valor)}" ${household?.regimeTributacao === valor ? "selected" : ""}>${o.titulo}</option>`)
                    .join("")}
                </select>
              </div>`
            : ""
        }
        ${pessoas
          .map((p, i) => {
            // padrão dia/mês/ano dos dependentes acima, com o mesmo motivo
            // (preservar o que já foi escrito entre re-renders a cada
            // blur). Usada para a idade em calcularIsencaoIrsJovem e para o
            // teto do PPR por idade (engine/calculo-irs.js).
            const [anoNascSalvo = "", mesNascSalvo = "", diaNascSalvo = ""] = (p.dataNascimento || "").split("-");
            const pendenteNasc = pessoaDataNascPendente.get(p.id) ?? {};
            const diaNasc = pendenteNasc.dia ?? diaNascSalvo;
            const mesNasc = pendenteNasc.mes ?? mesNascSalvo;
            const anoNasc = pendenteNasc.ano ?? anoNascSalvo;
            const idadePessoa = idadeNoAno(p.dataNascimento, anoAtivo);

            // data/legislacao-2026.js). "Ano do regime" derivado a partir
            // do ano em que a pessoa começou a usá-lo (simplificação v1:
            // assume-se que não houve anos sem rendimento A/B pelo meio —
            // ver nota junto a calcularIsencaoIrsJovem). Resumo aqui é só
            // informativo; o valor real da isenção é calculado no motor.
            const anoDoRegime = p.irsJovemAnoInicio ? anoAtivo - p.irsJovemAnoInicio + 1 : null;
            const tierAtual =
              configIrsJovem && anoDoRegime ? configIrsJovem.tiers.find((t) => anoDoRegime >= t.desde && anoDoRegime <= t.ate) : null;
            const dentroDaIdade = configIrsJovem && idadePessoa !== null ? idadePessoa <= configIrsJovem.idadeMaxima : null;
            let resumoIrsJovem = "";
            if (p.irsJovemAnoInicio) {
              if (idadePessoa === null) resumoIrsJovem = pt.perfil.irsJovemFaltaDataNascimento;
              else if (dentroDaIdade === false) resumoIrsJovem = pt.perfil.irsJovemForaDaIdade;
              else if (!anoDoRegime || anoDoRegime < 1) resumoIrsJovem = pt.perfil.irsJovemAnoInicioFuturo;
              else if (anoDoRegime > (configIrsJovem?.anosRegime ?? 10)) resumoIrsJovem = pt.perfil.irsJovemRegimeEsgotado;
              else if (tierAtual) resumoIrsJovem = `${pt.perfil.irsJovemAnoDoRegime} ${anoDoRegime}.º — ${Math.round(tierAtual.percentagem * 100)}% ${pt.perfil.irsJovemIsento}`;
            }
            return `
          <div class="doc-card" style="margin-top:var(--space-4)">
            <div class="row" style="gap:var(--space-2);flex-wrap:wrap;align-items:center">
              <label class="sr-only" for="pessoa-nome-${escapeHtml(p.id)}">Nome do titular ${i + 1}</label>
              <input type="text" id="pessoa-nome-${escapeHtml(p.id)}" data-pessoa-campo="nome" data-pessoa-id="${escapeHtml(p.id)}" value="${escapeHtml(p.nome ?? "")}" placeholder="${escapeHtml(pt.perfil.agregadoNomePlaceholder)}" style="flex:1 1 140px" />
              ${i > 0 ? `<button class="btn btn-ghost" data-action="remover-pessoa" data-pessoa-id="${escapeHtml(p.id)}" style="color:var(--pagar)">${pt.perfil.removerPessoa}</button>` : ""}
            </div>
            <div class="campo-data" style="margin-top:var(--space-4);margin-bottom:0">
              <span class="field-label">${pt.perfil.dataNascimentoLabel}</span>
              <div class="campo-data__linha">
                <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="DD" aria-label="Dia de nascimento" class="campo-data__dia" data-pessoa-data-campo="dia" data-pessoa-id="${escapeHtml(p.id)}" value="${escapeHtml(diaNasc)}" />
                <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="MM" aria-label="Mês de nascimento" class="campo-data__mes" data-pessoa-data-campo="mes" data-pessoa-id="${escapeHtml(p.id)}" value="${escapeHtml(mesNasc)}" />
                <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="AAAA" aria-label="Ano de nascimento" class="campo-data__ano" data-pessoa-data-campo="ano" data-pessoa-id="${escapeHtml(p.id)}" value="${escapeHtml(anoNasc)}" />
              </div>
              ${idadePessoa !== null ? `<p class="field-hint">${pt.perfil.idadeEm} ${escapeHtml(anoAtivo)}: ${escapeHtml(idadePessoa)} ${pt.perfil.anos}</p>` : ""}
            </div>
            <div class="row" style="gap:var(--space-2);flex-wrap:wrap;align-items:center;margin-top:var(--space-2)">
              <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem">
                <input type="checkbox" data-pessoa-campo="deficiencia" data-pessoa-id="${escapeHtml(p.id)}" ${p.deficiencia ? "checked" : ""} />
                ${pt.perfil.deficienciaLabel}
              </label>
              ${
                p.deficiencia
                  ? `<label style="display:flex;align-items:center;gap:4px;font-size:0.82rem">
                      <input type="checkbox" data-pessoa-campo="incapacidadeIgualOuSuperior90" data-pessoa-id="${escapeHtml(p.id)}" ${p.incapacidadeIgualOuSuperior90 ? "checked" : ""} />
                      ${pt.perfil.incapacidade90Label}
                    </label>`
                  : ""
              }
            </div>
            ${p.deficiencia ? `<p class="field-hint" style="margin-top:var(--space-1)">${pt.perfil.deficienciaAjuda}</p>` : ""}
            <div class="field" style="margin-top:var(--space-2)">
              <label for="atividade-categoria-b-${escapeHtml(p.id)}">${pt.perfil.atividadeCategoriaBLabel}</label>
              <select id="atividade-categoria-b-${escapeHtml(p.id)}" data-pessoa-campo="atividadeCategoriaB" data-pessoa-id="${escapeHtml(p.id)}">
                ${Object.entries(pt.perfil.atividadeCategoriaBOpcoes)
                  .map(([valor, label]) => `<option value="${escapeHtml(valor)}" ${(p.atividadeCategoriaB ?? "servicosGeral") === valor ? "selected" : ""}>${escapeHtml(label)}</option>`)
                  .join("")}
              </select>
              <p class="field-hint">${pt.perfil.atividadeCategoriaBAjuda}</p>
            </div>
            <div class="field" style="margin-top:var(--space-2)">
              <label for="despesas-b-${escapeHtml(p.id)}">${pt.perfil.despesasComprovadasBLabel}</label>
              <input type="text" inputmode="decimal" autocomplete="off" id="despesas-b-${escapeHtml(p.id)}"
                data-pessoa-campo="despesasComprovadasCategoriaBAnual" data-pessoa-id="${escapeHtml(p.id)}"
                value="${escapeHtml(formatarValorInput(p.despesasComprovadasCategoriaBAnual || null))}" placeholder="0,00" />
              <p class="field-hint">${pt.perfil.despesasComprovadasBAjuda}</p>
            </div>
            <div class="field" style="margin-top:var(--space-2)">
              <label for="ss-b-${escapeHtml(p.id)}">${pt.perfil.contribuicoesSsBLabel}</label>
              <input type="text" inputmode="decimal" autocomplete="off" id="ss-b-${escapeHtml(p.id)}"
                data-pessoa-campo="contribuicoesSegurancaSocialCategoriaBAnual" data-pessoa-id="${escapeHtml(p.id)}"
                value="${escapeHtml(formatarValorInput(p.contribuicoesSegurancaSocialCategoriaBAnual || null))}" placeholder="0,00" />
              <p class="field-hint">${pt.perfil.contribuicoesSsBAjuda}</p>
            </div>
            <div class="field" style="margin-top:var(--space-2)">
              <label for="quotizacao-ordem-${escapeHtml(p.id)}">${pt.perfil.quotizacaoOrdemLabel}</label>
              <input type="text" inputmode="decimal" autocomplete="off" id="quotizacao-ordem-${escapeHtml(p.id)}"
                data-pessoa-campo="quotizacaoOrdemProfissionalAnual" data-pessoa-id="${escapeHtml(p.id)}"
                value="${escapeHtml(formatarValorInput(p.quotizacaoOrdemProfissionalAnual || null))}" placeholder="0,00" />
              <p class="field-hint">${pt.perfil.quotizacaoOrdemAjuda}</p>
            </div>
            <div class="field" style="margin-top:var(--space-2)">
              <label for="encargos-lar-${escapeHtml(p.id)}">${pt.perfil.encargosLarLabel}</label>
              <input type="text" inputmode="decimal" autocomplete="off" id="encargos-lar-${escapeHtml(p.id)}"
                data-pessoa-campo="encargosLarAnual" data-pessoa-id="${escapeHtml(p.id)}"
                value="${escapeHtml(formatarValorInput(p.encargosLarAnual || null))}" placeholder="0,00" />
              <p class="field-hint">${pt.perfil.encargosLarAjuda}</p>
              ${
                p.encargosLarAnual
                  ? `<p class="field-hint" style="margin-top:4px">${pt.perfil.deducaoLaresLabel}: ${formatarMoeda(valorDeducaoLares(p.encargosLarAnual, limitesDeducoes))}</p>`
                  : ""
              }
            </div>
            <div class="field" style="margin-top:var(--space-2)">
              <label style="display:flex;align-items:center;gap:4px;font-size:0.86rem;font-weight:500">
                <input type="checkbox" data-pessoa-campo="irsJovemAtivo" data-pessoa-id="${escapeHtml(p.id)}" ${p.irsJovemAnoInicio ? "checked" : ""} />
                ${pt.perfil.irsJovemLabel}
              </label>
              <p class="field-hint">${pt.perfil.irsJovemAjuda}</p>
              ${
                p.irsJovemAnoInicio
                  ? `<div class="row" style="gap:var(--space-2);align-items:center;margin-top:var(--space-2);flex-wrap:wrap">
                      <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="AAAA"
                        data-pessoa-campo="irsJovemAnoInicio" data-pessoa-id="${escapeHtml(p.id)}"
                        value="${escapeHtml(p.irsJovemAnoInicio)}" style="width:80px;text-align:center;flex:none" />
                      <span class="field-hint">${pt.perfil.irsJovemAnoInicioLabel}</span>
                    </div>
                    ${resumoIrsJovem ? `<p class="field-hint" style="margin-top:4px">${resumoIrsJovem}</p>` : ""}`
                  : ""
              }
            </div>
          </div>`;
          })
          .join("")}
        ${
          pessoas.length < 2
            ? `<button class="btn btn-secondary btn-block" data-action="adicionar-pessoa" style="margin-top:var(--space-2)">${pt.perfil.adicionarConjuge}</button>`
            : ""
        }
      </div>

      <div class="card">
        ${cabecalhoCartao("dependentes", pt.perfil.dependentesTitulo)}
        <p class="field-hint" style="margin-bottom:var(--space-3)">${pt.perfil.dependentesCorpo}</p>
        ${
          dependentes.length
            ? dependentes
                .map((d, i) => {
                  const idade = idadeNoAno(d.dataNascimento, anoAtivo);
                  const deducao = valoresDeducaoDependentes(dependentes, anoAtivo, limitesDeducoes)[i];
                  const [anoSalvo = "", mesSalvo = "", diaSalvo = ""] = (d.dataNascimento || "").split("-");
                  const pendente = dataNascPendente.get(d.id) ?? {};
                  const diaNasc = pendente.dia ?? diaSalvo;
                  const mesNasc = pendente.mes ?? mesSalvo;
                  const anoNasc = pendente.ano ?? anoSalvo;
                  return `
              <div class="doc-card" style="margin-bottom:var(--space-2)" data-dep-card="${escapeHtml(d.id)}">
                <input type="text" data-dep-campo="nome" data-dep-id="${escapeHtml(d.id)}" value="${escapeHtml(d.nome ?? "")}" placeholder="${escapeHtml(pt.perfil.dependenteNomePlaceholder)}" aria-label="Nome do dependente" style="width:100%;margin-bottom:var(--space-4)" />
                <div class="campo-data">
                  <span class="field-label">${pt.perfil.dataNascimentoLabel}</span>
                  <div class="campo-data__linha">
                    <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="DD" aria-label="Dia de nascimento" class="campo-data__dia" data-dep-data-campo="dia" data-dep-id="${escapeHtml(d.id)}" value="${escapeHtml(diaNasc)}" />
                    <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="MM" aria-label="Mês de nascimento" class="campo-data__mes" data-dep-data-campo="mes" data-dep-id="${escapeHtml(d.id)}" value="${escapeHtml(mesNasc)}" />
                    <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="AAAA" aria-label="Ano de nascimento" class="campo-data__ano" data-dep-data-campo="ano" data-dep-id="${escapeHtml(d.id)}" value="${escapeHtml(anoNasc)}" />
                  </div>
                </div>
                <div class="row" style="gap:var(--space-2);flex-wrap:wrap;align-items:center">
                  <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem;white-space:nowrap">
                    <input type="checkbox" data-dep-campo="guarda" data-dep-id="${escapeHtml(d.id)}" ${d.guarda === "partilhada" ? "checked" : ""} />
                    ${pt.perfil.guardaPartilhada}
                  </label>
                  <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem;white-space:nowrap">
                    <input type="checkbox" data-dep-campo="residenciaAlternada" data-dep-id="${escapeHtml(d.id)}" ${d.residenciaAlternada ? "checked" : ""} />
                    ${pt.perfil.residenciaAlternada}
                  </label>
                  <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem;white-space:nowrap">
                    <input type="checkbox" data-dep-campo="incapazTrabalhar" data-dep-id="${escapeHtml(d.id)}" ${d.incapazTrabalhar ? "checked" : ""} />
                    ${pt.perfil.incapazTrabalhar}
                  </label>
                  <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem;white-space:nowrap">
                    <input type="checkbox" data-dep-campo="deficiencia" data-dep-id="${escapeHtml(d.id)}" ${d.deficiencia ? "checked" : ""} />
                    ${pt.perfil.deficienciaLabel}
                  </label>
                  ${
                    d.deficiencia
                      ? `<label style="display:flex;align-items:center;gap:4px;font-size:0.82rem;white-space:nowrap">
                          <input type="checkbox" data-dep-campo="incapacidadeIgualOuSuperior90" data-dep-id="${escapeHtml(d.id)}" ${d.incapacidadeIgualOuSuperior90 ? "checked" : ""} />
                          ${pt.perfil.incapacidade90Label}
                        </label>`
                      : ""
                  }
                  <button class="btn btn-ghost" data-action="remover-dependente" data-dep-id="${escapeHtml(d.id)}" style="color:var(--pagar)">${pt.perfil.remover}</button>
                </div>
                <div data-dep-guarda-ajuda>${d.guarda === "partilhada" || d.residenciaAlternada ? `<p class="field-hint" style="margin-top:var(--space-2)">${pt.perfil.guardaPartilhadaAjuda}</p>` : ""}</div>
                <div class="field" style="margin-top:var(--space-2)">
                  <span class="field-label">${pt.perfil.dependenteRendimentoLabel} (€)</span>
                  <input type="text" inputmode="decimal" autocomplete="off" data-dep-campo="rendimentoProprioAnual" data-dep-id="${escapeHtml(d.id)}" value="${escapeHtml(formatarValorInput(d.rendimentoProprioAnual || null))}" placeholder="0,00" />
                  <p class="field-hint">${pt.perfil.dependenteRendimentoAjuda}</p>
                </div>
                <div class="field" style="margin-top:var(--space-2)">
                  <span class="field-label">${pt.perfil.encargosLarLabel} (€)</span>
                  <input type="text" inputmode="decimal" autocomplete="off" data-dep-campo="encargosLarAnual" data-dep-id="${escapeHtml(d.id)}" value="${escapeHtml(formatarValorInput(d.encargosLarAnual || null))}" placeholder="0,00" />
                </div>
                <p class="muted" style="margin-top:var(--space-2);font-size:0.8rem" data-dep-resumo>
                  ${idade !== null ? `${pt.perfil.idadeEm} ${escapeHtml(anoAtivo)}: ${escapeHtml(idade)} ${pt.perfil.anos}` : pt.perfil.semDataNascimento}
                  · ${pt.perfil.deducaoDependenteLabel}: ${formatarMoeda(deducao)}${d.guarda === "partilhada" ? ` (${pt.perfil.guardaPartilhada.toLowerCase()})` : ""}
                </p>
              </div>`;
                })
                .join("")
            : `<p class="empty-state">${pt.perfil.semDependentes}</p>`
        }
        <button class="btn btn-secondary btn-block" data-action="adicionar-dependente" style="margin-top:var(--space-2)">${pt.perfil.adicionarDependente}</button>
      </div>

      <div class="card">
        ${cabecalhoCartao("ascendentes", pt.perfil.ascendentesTitulo)}
        <p class="field-hint" style="margin-bottom:var(--space-3)">${pt.perfil.ascendentesCorpo}</p>
        ${
          ascendentes.length
            ? ascendentes
                .map(
                  (a) => `
              <div class="doc-card" style="margin-bottom:var(--space-2)" data-asc-card="${escapeHtml(a.id)}">
                <input type="text" data-asc-campo="nome" data-asc-id="${escapeHtml(a.id)}" value="${escapeHtml(a.nome ?? "")}" placeholder="${escapeHtml(pt.perfil.ascendenteNomePlaceholder)}" aria-label="Nome do ascendente" style="width:100%;margin-bottom:var(--space-2)" />
                <div class="row" style="gap:var(--space-2);flex-wrap:wrap;align-items:center">
                  <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem">
                    <input type="checkbox" data-asc-campo="comunhaoHabitacao" data-asc-id="${escapeHtml(a.id)}" ${a.comunhaoHabitacao !== false ? "checked" : ""} />
                    ${pt.perfil.comunhaoHabitacao}
                  </label>
                  <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem">
                    <input type="checkbox" data-asc-campo="rendimentoDentroLimite" data-asc-id="${escapeHtml(a.id)}" ${a.rendimentoDentroLimite !== false ? "checked" : ""} />
                    ${pt.perfil.rendimentoDentroLimite}
                  </label>
                  <label style="display:flex;align-items:center;gap:4px;font-size:0.82rem;white-space:nowrap">
                    <input type="checkbox" data-asc-campo="deficiencia" data-asc-id="${escapeHtml(a.id)}" ${a.deficiencia ? "checked" : ""} />
                    ${pt.perfil.deficienciaLabel}
                  </label>
                  <button class="btn btn-ghost" data-action="remover-ascendente" data-asc-id="${escapeHtml(a.id)}" style="color:var(--pagar)">${pt.perfil.removerAscendente}</button>
                </div>
                <div class="field" style="margin-top:var(--space-2)">
                  <label for="asc-encargos-lar-${escapeHtml(a.id)}">${pt.perfil.encargosLarLabel}</label>
                  <input type="text" inputmode="decimal" autocomplete="off" id="asc-encargos-lar-${escapeHtml(a.id)}"
                    data-asc-campo="encargosLarAnual" data-asc-id="${escapeHtml(a.id)}"
                    value="${escapeHtml(formatarValorInput(a.encargosLarAnual || null))}" placeholder="0,00" />
                  ${a.encargosLarAnual ? `<p class="field-hint">${pt.perfil.deducaoLaresLabel}: ${formatarMoeda(valorDeducaoLares(a.encargosLarAnual, limitesDeducoes))}</p>` : ""}
                </div>
                <p class="muted" style="margin-top:var(--space-2);font-size:0.8rem">
                  ${pt.perfil.deducaoAscendenteLabel}: ${formatarMoeda(valorDeducaoAscendente(a, ascendentes.length, limitesDeducoes))}
                </p>
              </div>`
                )
                .join("")
            : `<p class="empty-state">${pt.perfil.semAscendentes}</p>`
        }
        <button class="btn btn-secondary btn-block" data-action="adicionar-ascendente" style="margin-top:var(--space-2)">${pt.perfil.adicionarAscendente}</button>
      </div>

      <div class="card">
        ${cabecalhoCartao("anoFiscal", pt.perfil.anoFiscalTitulo)}
        <p class="field-hint" style="margin-bottom:var(--space-3)">${pt.perfil.anoFiscalCorpo}</p>
        <div class="stack" style="gap:var(--space-2)">
          ${anosDisponiveis
            .map((a) => {
              const ativo = a === anoAtivo;
              return `
              <div class="row" data-ano-linha="${escapeHtml(a)}" style="gap:var(--space-2);align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid ${ativo ? "var(--brass)" : "var(--hairline)"};border-radius:8px">
                <button class="btn btn-ghost" data-action="usar-ano" data-ano="${escapeHtml(a)}" ${ativo || !ANOS_SUPORTADOS.includes(a) ? "disabled" : ""} style="padding:4px 8px;font-weight:${ativo ? 700 : 400};flex:1;text-align:left">
                  ${escapeHtml(a)}${ativo ? ` · ${pt.perfil.anoAtivoLabel}` : ""}${ANOS_SUPORTADOS.includes(a) ? "" : " · sem tabela ainda"}
                </button>
                ${ativo ? "" : `<button class="btn btn-ghost" data-action="remover-ano" data-ano="${escapeHtml(a)}" style="color:var(--pagar);flex:none">${pt.perfil.removerAno}</button>`}
              </div>`;
            })
            .join("")}
          ${ANOS_SUPORTADOS.includes(Math.max(...anosDisponiveis, anoAtivo) + 1)
            ? `<button class="btn btn-secondary" data-action="novo-ano" style="margin-top:var(--space-1)">${pt.perfil.novoAno}</button>`
            : `<button class="btn btn-secondary" disabled style="margin-top:var(--space-1)">Tabela de ${escapeHtml(Math.max(...anosDisponiveis, anoAtivo) + 1)} ainda não disponível</button>
               <p class="field-hint">Anos com tabela nesta versão: ${ANOS_SUPORTADOS.map(escapeHtml).join(", ")}. Os dados de anos futuros ficam guardados até a tabela sair.</p>`}
          <div style="margin-top:var(--space-2)">
            <p class="field-hint" style="margin-bottom:var(--space-1)">${pt.perfil.adicionarAnoAnteriorLabel}</p>
            <div class="row" style="gap:var(--space-2)">
              <label class="sr-only" for="ano-anterior">Ano fiscal anterior</label><input type="text" id="ano-anterior" data-campo="ano-anterior" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="${escapeHtml(pt.perfil.adicionarAnoAnteriorPlaceholder)}" style="flex:1 1 90px" />
              <button class="btn btn-secondary" data-action="adicionar-ano-anterior" style="flex:none">${pt.perfil.adicionarAnoAnteriorBotao}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        ${cabecalhoCartao("higiene", pt.perfil.higieneTitulo)}
        <p class="field-hint" style="margin-bottom:var(--space-3)">${pt.perfil.higieneCorpo}</p>
        <p class="field-hint" style="margin-bottom:var(--space-3)">
          ${pt.perfil.revisaoFiscalPrefixo} ${escapeHtml(revisaoFiscal.dataRevisao)} · ${pt.perfil.revisaoFiscalProxima}: ${escapeHtml(revisaoFiscal.proximaRevisaoPrevista)}.
        </p>
        <p class="aviso-confirmacao" role="note"><strong>Backup sem encriptação:</strong> o ficheiro JSON exportado contém todos os seus dados em texto legível. Guarde-o num sítio seguro e nunca o envie por email. Limpar os dados do site no browser apaga a simulação deste dispositivo.</p>
        <div class="stack" style="gap:var(--space-2)">
          <button class="btn btn-secondary btn-block" data-action="exportar-tudo">${pt.perfil.exportarTudo}</button>
          <button class="btn btn-secondary btn-block" data-action="importar-tudo">${pt.perfil.importarTudo}</button>
          <input type="file" accept="application/json" data-input="importar-tudo" hidden />
          <button class="btn btn-ghost btn-block" data-action="limpar-ano" style="color:var(--pagar)">
            ${pt.perfil.limparAno}${escapeHtml(anoAtivo)}
          </button>
          <button class="btn btn-ghost btn-block" data-action="limpar-tudo" style="color:var(--pagar)">
            ${pt.perfil.limparTudo}
          </button>
        </div>
      </div>

      ${mostrarAtlasCore ? `
      <div class="card">
        ${cabecalhoCartao("higiene", pt.atlasCore.titulo)}
        <p class="field-hint" style="margin-bottom:var(--space-3)">${pt.atlasCore.corpo}</p>
        <div class="field" style="margin-bottom:var(--space-2)">
          <label class="row" style="gap:var(--space-2);align-items:center">
            <input type="checkbox" data-action="atlascore-ativo" ${household?.atlasCore?.ativo ? "checked" : ""} />
            ${pt.atlasCore.ativarLabel}
          </label>
        </div>
        <div class="field">
          <label for="atlascore-url">${pt.atlasCore.urlLabel}</label>
          <input type="url" id="atlascore-url" placeholder="${escapeHtml(pt.atlasCore.urlPlaceholder)}" value="${escapeHtml(household?.atlasCore?.url ?? "")}" />
        </div>
        <div class="field">
          <label for="atlascore-chave">${pt.atlasCore.chaveLabel}</label>
          <input type="password" id="atlascore-chave" placeholder="${escapeHtml(pt.atlasCore.chavePlaceholder)}" value="${escapeHtml(household?.atlasCore?.chave ?? "")}" autocomplete="off" />
        </div>
        ${pessoas.length ? `
        <div class="field" style="margin-top:var(--space-2)">
          <p class="field-hint" style="margin-bottom:var(--space-1)">${pt.atlasCore.mapaCorpo}</p>
          ${pessoas.map((p) => `
            <div class="row" style="gap:var(--space-2);align-items:center;justify-content:space-between;margin-bottom:var(--space-1)">
              <span>${escapeHtml(p.nome || pt.perfil.agregadoNomePlaceholder)}</span>
              <select data-action="atlascore-sujeito" data-pessoa-id="${escapeHtml(p.id)}" style="flex:none">
                <option value="" ${!household?.atlasCore?.mapaSujeitos?.[p.id] ? "selected" : ""}>${pt.atlasCore.mapaOpcaoVazia}</option>
                <option value="D" ${household?.atlasCore?.mapaSujeitos?.[p.id] === "D" ? "selected" : ""}>D</option>
                <option value="V" ${household?.atlasCore?.mapaSujeitos?.[p.id] === "V" ? "selected" : ""}>V</option>
              </select>
            </div>`).join("")}
        </div>` : ""}
      </div>` : ""}

      ${modelosAprendidos !== null ? `
      <div class="card">
        ${cabecalhoCartao("higiene", "Modelos aprendidos de talões")}
        <p class="field-hint">Correções de classificação que pediu para lembrar, por entidade empregadora. Apague as que já não quiser aplicar.</p>
        ${modelosAprendidos.length ? `<ul class="stack" style="list-style:none;padding:0">
          ${modelosAprendidos.map((m) => `<li class="row-between"><span>Entidade ${escapeHtml(m.nif ?? m.id ?? "")} · ${escapeHtml(Object.keys(m.correcoes ?? {}).length)} correções</span><button type="button" class="btn btn-ghost" data-action="apagar-modelo" data-modelo-id="${escapeHtml(m.nif ?? m.id ?? "")}" style="color:var(--pagar)">Apagar</button></li>`).join("")}
        </ul>` : `<p class="empty-state">Sem modelos aprendidos. A opção «lembrar» na confirmação de um talão vem desmarcada por omissão.</p>`}
      </div>` : ""}

      <div class="card">
        ${cabecalhoCartao("navegacao", pt.perfil.navegacaoTitulo)}
        <a class="btn btn-secondary btn-block" href="../" style="margin-top:var(--space-3)">${pt.perfil.voltarBoasVindas}</a>
      </div>
      </div>

      <p class="disclaimer">${pt.ventana14.disclaimer}</p>
      <p class="copyright-line">© ${new Date().getFullYear()} ${pt.perfil.copyrightTexto}</p>
      <p class="copyright-line" style="margin-top:var(--space-1)">
        ${pt.perfil.versaoAtualPrefixo} ${escapeHtml(VERSAO_ATUAL)} ·
        <button data-action="toggle-historico-versoes" style="font:inherit;color:inherit;text-decoration:underline;background:none;border:none;padding:0;cursor:pointer">${pt.perfil.historicoVersoesMostrar}</button>
      </p>
      <ul data-historico-versoes hidden style="list-style:none;padding:0;margin:var(--space-1) 0 0;font-size:.8rem;color:var(--muted)">
        ${HISTORICO_VERSOES.map((v) => `<li style="padding:2px 0">${escapeHtml(v.versao)} — ${escapeHtml(v.resumo)}</li>`).join("")}
      </ul>
    `;

    // Guarda todos os campos de todas as linhas de dependente antes de
    // voltar a desenhar o painel (montar() reconstrói tudo do zero a
    // partir do que está gravado). Sem isto, editar a data de nascimento
    // de uma linha provocava um re-render que perdia qualquer alteração
    // ainda não confirmada (blur) no campo "Nome" da mesma linha — mesma
    // classe de bug já vista no ecrã de confirmação (ver
    // ui/components/confirmacao.js): nunca ler/gravar a partir de uma
    // cópia desatualizada quando há mais do que um caminho de edição.
    const indicador = criarIndicadorGuardado(container.querySelector("[data-autosave-slot]"));
    const gravarComAviso = (fn) => gravarComIndicador(indicador, fn);

    async function gravarTodosOsCamposVisiveis() {
      const porId = new Map();
      const getAtual = (id) => {
        const dependenteOriginal = dependentes.find((d) => d.id === id) ?? { id };
        if (!porId.has(id)) porId.set(id, { ...dependenteOriginal });
        return porId.get(id);
      };
      container.querySelectorAll("[data-dep-campo]").forEach((el) => {
        const id = Number(el.dataset.depId);
        const atual = getAtual(id);
        const campo = el.dataset.depCampo;
        if (campo === "guarda") atual[campo] = el.checked ? "partilhada" : "exclusiva";
        else if (el.type === "checkbox") atual[campo] = el.checked;
        else if (el.dataset.depCampo === "rendimentoProprioAnual" || el.dataset.depCampo === "encargosLarAnual") {
          const r = parseValorPt(el.value);
          if (!r.ok) { mostrarErroCampo(el, r.erro); }
          else { limparErroCampo(el); atual[campo] = r.valor ?? 0; }
        }
        else atual[campo] = el.value;
      });
      // "incapacidade ≥90%" sem "deficiência" marcado não faz sentido —
      // mesma limpeza já feita para pessoas, acima.
      for (const atual of porId.values()) {
        if (!atual.deficiencia) atual.incapacidadeIgualOuSuperior90 = false;
      }
      // Dia/mês/ano separados (ver comentário mais abaixo, mesmo motivo do
      // date input nativo no onboarding) — recompõe a data ISO a partir dos
      // três campos, lendo os que não mudaram diretamente do dependente
      // original para não perder valor já gravado.
      container.querySelectorAll("[data-dep-data-campo]").forEach((el) => {
        const id = Number(el.dataset.depId);
        const atual = getAtual(id);
        const pendente = dataNascPendente.get(id) ?? {};
        const campo = el.dataset.depDataCampo;
        const valor = el.value ? String(el.value).padStart(campo === "ano" ? 4 : 2, "0") : "";
        pendente[campo] = valor;
        dataNascPendente.set(id, pendente);
        if (pendente.ano && pendente.mes && pendente.dia) {
          const v = validarDataNascimento(pendente.dia, pendente.mes, pendente.ano, { tipo: "dependente" });
          if (!v.ok) { mostrarErroCampo(el, v.erro); atual.dataNascimento = ""; }
          else { limparErroCampo(el); atual.dataNascimento = v.iso; }
        } else atual.dataNascimento = "";
      });
      for (const dependente of porId.values()) await saveDependente(dependente);
    }

    // Grava e atualiza SÓ o resumo de cada dependente (idade/dedução + a
    // frase de guarda partilhada), sem tocar nos <input> — nunca chama
    // montar() (que reconstrói tudo via innerHTML). Isto porque montar()
    // no blur destruía o próprio campo para onde o Tab estava a avançar
    // (o browser já tinha decidido focar o campo seguinte, mas esse campo
    // deixava de existir um instante depois, quando o DOM era todo
    // reconstruído) — era essa a causa real do "o tabulador não funciona"
    // resumo evita o problema completamente, em vez de tentar adivinhar
    // para onde devolver o foco depois.
    async function gravarEAtualizarResumo() {
      await gravarComAviso(() => gravarTodosOsCamposVisiveis());
      const dependentesAtuais = (await getDependentes()).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
      const valoresDeps = valoresDeducaoDependentes(dependentesAtuais, anoAtivo, limitesDeducoes);
      dependentesAtuais.forEach((d, i) => {
        const cartao = container.querySelector(`[data-dep-card="${escapeHtml(d.id)}"]`);
        if (!cartao) return;
        const idade = idadeNoAno(d.dataNascimento, anoAtivo);
        const deducao = valoresDeps[i];
        const resumo = cartao.querySelector("[data-dep-resumo]");
        if (resumo) {
          resumo.innerHTML = `
            ${idade !== null ? `${pt.perfil.idadeEm} ${escapeHtml(anoAtivo)}: ${escapeHtml(idade)} ${pt.perfil.anos}` : pt.perfil.semDataNascimento}
            · ${pt.perfil.deducaoDependenteLabel}: ${formatarMoeda(deducao)}${d.guarda === "partilhada" ? ` (${pt.perfil.guardaPartilhada.toLowerCase()})` : ""}
          `;
        }
        const ajuda = cartao.querySelector("[data-dep-guarda-ajuda]");
        if (ajuda) {
          ajuda.innerHTML =
            d.guarda === "partilhada" ? `<p class="field-hint" style="margin-top:var(--space-2)">${pt.perfil.guardaPartilhadaAjuda}</p>` : "";
        }
      });
    }

    container.querySelectorAll("[data-dep-campo]").forEach((el) => {
      // "deficiencia" precisa de um re-render completo (montar()), não só
      // do resumo — é o que decide se o checkbox "incapacidade ≥90%"
      // aparece ou não. Os restantes campos continuam a usar
      // gravarEAtualizarResumo (mais leve, preserva o foco em edição).
      if (el.dataset.depCampo === "deficiencia") {
        el.addEventListener("change", async () => {
          await gravarTodosOsCamposVisiveis();
          await montar();
        });
        return;
      }
      const evento = el.type === "checkbox" ? "change" : "blur";
      el.addEventListener(evento, gravarEAtualizarResumo);
    });

    container.querySelectorAll("[data-dep-data-campo]").forEach((el) => {
      // Campos de texto (não number) para não perder largura com as setas do
      // spinner nativo (era essa a causa dos dígitos aparecerem cortados) —
      // por isso filtra só dígitos manualmente em vez de depender de
      // type="number".
      el.addEventListener("input", () => {
        el.value = el.value.replace(/\D/g, "");
      });
      el.addEventListener("blur", gravarEAtualizarResumo);
    });

    container.querySelector("#agregado-situacao")?.addEventListener("change", async (e) => {
      const situacao = e.target.value;
      const novoHousehold = { ...household, situacao };
      // "casal" precisa de um regime de tributação definido — mesmo default
      // do onboarding (comparar_ambos) se ainda não houver nenhum guardado.
      if (situacao === "casal" && !novoHousehold.regimeTributacao) {
        novoHousehold.regimeTributacao = "comparar_ambos";
      }
      await saveHousehold(novoHousehold);
      await montar();
    });

    container.querySelector("#agregado-regime")?.addEventListener("change", async (e) => {
      await saveHousehold({ ...household, regimeTributacao: e.target.value });
      await montar();
    });

    // gravarPessoa: lê TODOS os campos data-pessoa-campo desta pessoa (não
    // só o que disparou o evento) — mesmo padrão já usado para
    // dependentes/ascendentes, para nunca gravar um campo com um valor
    // desatualizado. Checkboxes (deficiencia/incapacidadeIgualOuSuperior90)
    // lêem `.checked`, os restantes `.value`. reRenderizar=true (usado nos
    // checkboxes) chama montar() no fim, para o checkbox de incapacidade
    // ≥90% aparecer/desaparecer consoante "deficiência" — os campos de
    // texto (nome/NIF) usam só "blur" e não precisam de reRenderizar,
    // porque nada na UI depende deles condicionalmente.
    async function gravarPessoa(id, { reRenderizar = false } = {}) {
      const pessoaOriginal = pessoas.find((p) => p.id === id) ?? { id };
      const atual = { ...pessoaOriginal };
      container.querySelectorAll(`[data-pessoa-id="${cssEscape(id)}"]`).forEach((campoEl) => {
        const campo = campoEl.dataset.pessoaCampo;
        if (!campo) return; // data-pessoa-data-campo (dia/mes/ano) tratado à parte, abaixo
        if (campo === "irsJovemAtivo") {
          // Antes do ramo genérico de checkbox: desligar limpa o ano de
          // início e o campo transitório nunca é gravado.
          atual.irsJovemAnoInicio = campoEl.checked ? atual.irsJovemAnoInicio || anoAtivo : null;
          delete atual.irsJovemAtivo;
        } else if (campoEl.type === "checkbox") {
          atual[campo] = campoEl.checked;
        } else if (["quotizacaoOrdemProfissionalAnual","despesasComprovadasCategoriaBAnual","contribuicoesSegurancaSocialCategoriaBAnual","encargosLarAnual"].includes(campo)) {
          // igual ao padrão já usado em ventana-deducoes.js: vazio = 0, não
          // uma string vazia (o motor faz contas diretamente com este
          // valor, ver calcularDeducoesEspecificas em engine/calculo-irs.js).
          const r = parseValorPt(campoEl.value);
          if (!r.ok) mostrarErroCampo(campoEl, r.erro);
          else { limparErroCampo(campoEl); atual[campo] = r.valor ?? 0; }
        } else if (campo === "irsJovemAnoInicio") {
          // Texto (não number, mesmo motivo dos campos dia/mês/ano acima —
          // evitar o spinner nativo) — guardado como número para o motor
          // (engine/calculo-irs.js faz aritmética direta com este valor).
          const valor = Number(campoEl.value);
          atual.irsJovemAnoInicio = campoEl.value && Number.isFinite(valor) ? valor : atual.irsJovemAnoInicio || null;
          // (nota 28/12/2026, auditoria ESLint no-dupe-else-if: havia aqui
          // um ramo duplicado "campo === irsJovemAtivo" — inatingível,
          // porque o primeiro ramo desta cadeia já trata irsJovemAtivo
          // antes do genérico de checkbox. Removido; sem mudança de
          // comportamento, confirmado pelo motor de análise estática.)
        } else {
          atual[campo] = campo === "nome" ? campoEl.value.trim() : campoEl.value;
        }
      });
      // "incapacidade ≥90%" sem "deficiência" marcado não faz sentido —
      // limpa-o se a deficiência for desmarcada, em vez de deixar um valor
      // órfão na base de dados que o motor ignoraria de qualquer forma.
      if (!atual.deficiencia) atual.incapacidadeIgualOuSuperior90 = false;
      // IRS Jovem desligado vence o campo ano ainda presente no DOM.
      const chkIrsJovem = container.querySelector(`[data-pessoa-campo="irsJovemAtivo"][data-pessoa-id="${cssEscape(id)}"]`);
      if (chkIrsJovem && !chkIrsJovem.checked) atual.irsJovemAnoInicio = null;
      delete atual.irsJovemAtivo;
      // Data de nascimento (dia/mês/ano separados, ver
      // data-pessoa-data-campo abaixo) — só sobrescreve se os 3 campos já
      // estiverem preenchidos, para não apagar um valor já gravado por
      // causa de uma edição a meio (mesmo motivo do dataNascPendente dos
      // dependentes).
      const pendenteNasc = pessoaDataNascPendente.get(id);
      if (pendenteNasc?.ano && pendenteNasc?.mes && pendenteNasc?.dia) {
        const v = validarDataNascimento(pendenteNasc.dia, pendenteNasc.mes, pendenteNasc.ano, { tipo: "titular" });
        if (v.ok) atual.dataNascimento = v.iso;
        else {
          const campoAno = container.querySelector(`[data-pessoa-data-campo="ano"][data-pessoa-id="${cssEscape(id)}"]`);
          if (campoAno) mostrarErroCampo(campoAno, v.erro);
        }
      }
      await gravarComAviso(() => savePessoa(atual));
      if (reRenderizar) await montar();
    }

    container.querySelectorAll('[data-pessoa-campo="nome"], [data-pessoa-campo="quotizacaoOrdemProfissionalAnual"], [data-pessoa-campo="despesasComprovadasCategoriaBAnual"], [data-pessoa-campo="contribuicoesSegurancaSocialCategoriaBAnual"]').forEach((el) => {
      el.addEventListener("blur", () => gravarPessoa(el.dataset.pessoaId));
    });
    container.querySelectorAll('[data-pessoa-campo="encargosLarAnual"]').forEach((el) => {
      el.addEventListener("blur", () => gravarPessoa(el.dataset.pessoaId, { reRenderizar: true }));
    });
    container.querySelectorAll('[data-pessoa-campo="deficiencia"], [data-pessoa-campo="incapacidadeIgualOuSuperior90"], [data-pessoa-campo="irsJovemAtivo"]').forEach((el) => {
      el.addEventListener("change", () => gravarPessoa(el.dataset.pessoaId, { reRenderizar: true }));
    });
    container.querySelectorAll('[data-pessoa-campo="atividadeCategoriaB"]').forEach((el) => {
      el.addEventListener("change", () => gravarPessoa(el.dataset.pessoaId));
    });
    container.querySelectorAll('[data-pessoa-campo="irsJovemAnoInicio"]').forEach((el) => {
      el.addEventListener("input", () => {
        el.value = el.value.replace(/\D/g, "");
      });
      el.addEventListener("blur", () => gravarPessoa(el.dataset.pessoaId, { reRenderizar: true }));
    });

    // Data de nascimento do titular — mesmo padrão dia/mês/ano dos
    // dependentes (ver data-dep-data-campo acima): campos de texto (não
    // number, para não cortar dígitos com o spinner nativo). O valor
    // pendente fica em pessoaDataNascPendente (sobrevive a re-renders
    // enquanto os 3 campos não estão todos preenchidos) e gravarPessoa()
    // acima lê-o e junta-o aos restantes campos dessa pessoa, para não
    // perder nenhuma edição concorrente. reRenderizar=true porque a idade
    // recém-calculada afeta o resumo do IRS Jovem mostrado por baixo.
    container.querySelectorAll("[data-pessoa-data-campo]").forEach((el) => {
      el.addEventListener("input", () => {
        el.value = el.value.replace(/\D/g, "");
      });
      el.addEventListener("blur", () => {
        const id = el.dataset.pessoaId;
        const pendente = pessoaDataNascPendente.get(id) ?? {};
        const campo = el.dataset.pessoaDataCampo;
        pendente[campo] = el.value ? String(el.value).padStart(campo === "ano" ? 4 : 2, "0") : "";
        pessoaDataNascPendente.set(id, pendente);
        gravarPessoa(id, { reRenderizar: true });
      });
    });

    container.querySelector('[data-action="adicionar-pessoa"]')?.addEventListener("click", async () => {
      const novoId = pessoas.some((p) => p.id === "A") ? "B" : "A";
      await savePessoa({ id: novoId, nome: "" });
      if (household?.situacao !== "casal") {
        await saveHousehold({ ...household, situacao: "casal", regimeTributacao: household?.regimeTributacao ?? "comparar_ambos" });
      }
      await montar();
    });

    container.querySelectorAll('[data-action="remover-pessoa"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const pessoa = pessoas.find((x) => String(x.id) === String(el.dataset.pessoaId));
        const confirmar = await dialogoConfirmacao({ titulo: "Remover titular?", corpo: `<p>${escapeHtml(pt.perfil.confirmarRemoverPessoa)}</p>`, confirmarLabel: "Remover", perigo: true });
        if (!confirmar) return;
        await removePessoa(el.dataset.pessoaId);
        await montar();
        if (pessoa) mostrarToast("Titular removido.", { acaoLabel: "Desfazer", onAcao: async () => { await savePessoa(pessoa); await montar(); } });
      })
    );

    container.querySelectorAll('[data-action="remover-dependente"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const id = Number(el.dataset.depId);
        const dependente = dependentes.find((x) => x.id === id);
        const confirmar = await dialogoConfirmacao({ titulo: "Remover dependente?", corpo: "<p>Pode desfazer logo a seguir.</p>", confirmarLabel: "Remover", perigo: true });
        if (!confirmar) return;
        dataNascPendente.delete(id);
        await removeDependente(id);
        await montar();
        if (dependente) mostrarToast("Dependente removido.", { acaoLabel: "Desfazer", onAcao: async () => { await saveDependente(dependente); await montar(); } });
      })
    );

    container.querySelector('[data-action="adicionar-dependente"]')?.addEventListener("click", async () => {
      await saveDependente({ nome: "", dataNascimento: "", guarda: "exclusiva" });
      await montar();
    });

    // dependentes (sem data de nascimento/guarda partilhada), por isso não
    // precisa do padrão "gravarTodosOsCamposVisiveis" + resumo separado:
    // grava tudo e volta a montar() de cada vez, já que não há um campo de
    // texto onde perder o foco no Tab seja um problema real (só 1 campo
    // de texto por linha, "nome").
    async function gravarAscendente(id) {
      const original = ascendentes.find((a) => a.id === id) ?? { id };
      const atual = { ...original };
      container.querySelectorAll(`[data-asc-id="${cssEscape(id)}"]`).forEach((el) => {
        if (el.type === "checkbox") {
          atual[el.dataset.ascCampo] = el.checked;
        } else if (el.dataset.ascCampo === "encargosLarAnual") {
          const r = parseValorPt(el.value);
          if (!r.ok) mostrarErroCampo(el, r.erro);
          else { limparErroCampo(el); atual[el.dataset.ascCampo] = r.valor ?? 0; }
        } else {
          atual[el.dataset.ascCampo] = el.value;
        }
      });
      await gravarComAviso(() => saveAscendente(atual));
    }

    container.querySelectorAll('[data-asc-campo="nome"]').forEach((el) => {
      el.addEventListener("blur", () => gravarAscendente(Number(el.dataset.ascId)));
    });
    container.querySelectorAll('[data-asc-campo="deficiencia"], [data-asc-campo="comunhaoHabitacao"], [data-asc-campo="rendimentoDentroLimite"]').forEach((el) => {
      el.addEventListener("change", async () => {
        await gravarAscendente(Number(el.dataset.ascId));
        await montar();
      });
    });
    container.querySelectorAll('[data-asc-campo="encargosLarAnual"]').forEach((el) => {
      el.addEventListener("blur", async () => {
        await gravarAscendente(Number(el.dataset.ascId));
        await montar();
      });
    });

    container.querySelectorAll('[data-action="remover-ascendente"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const id = Number(el.dataset.ascId);
        const ascendente = ascendentes.find((x) => x.id === id);
        const confirmar = await dialogoConfirmacao({ titulo: "Remover ascendente?", corpo: "<p>Pode desfazer logo a seguir.</p>", confirmarLabel: "Remover", perigo: true });
        if (!confirmar) return;
        await removeAscendente(id);
        await montar();
        if (ascendente) mostrarToast("Ascendente removido.", { acaoLabel: "Desfazer", onAcao: async () => { await saveAscendente(ascendente); await montar(); } });
      })
    );
    container.querySelectorAll('[data-action="apagar-modelo"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const ok = await dialogoConfirmacao({ titulo: "Apagar modelo aprendido?", corpo: "<p>As correções lembradas desta entidade deixam de ser aplicadas.</p>", confirmarLabel: "Apagar", perigo: true });
        if (!ok) return;
        if (await apagarModeloAprendido(el.dataset.modeloId)) { mostrarToast("Modelo apagado."); await montar(); }
        else mostrarToast("Não foi possível apagar o modelo.");
      })
    );

    container.querySelector('[data-action="adicionar-ascendente"]')?.addEventListener("click", async () => {
      await saveAscendente({ nome: "", deficiencia: false });
      await montar();
    });

    container.querySelectorAll('[data-action="usar-ano"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const novoAno = Number(el.dataset.ano);
        if (!ANOS_SUPORTADOS.includes(novoAno)) return;
        await definirAnoFiscalAtivo(novoAno);
        onAnoFiscalMudou?.(novoAno);
        await montar();
      })
    );

    container.querySelectorAll('[data-action="remover-ano"]').forEach((el) =>
      el.addEventListener("click", async () => {
        const ano = Number(el.dataset.ano);
        const confirmar = await dialogoConfirmacao({
          titulo: `Apagar os dados de ${ano}?`,
          corpo: `<p>${escapeHtml(pt.perfil.confirmarRemoverAnoCorpo)} ${escapeHtml(pt.perfil.confirmarLimparAvisoBackup)}</p>`,
          confirmarLabel: "Apagar ano",
          perigo: true,
        });
        if (!confirmar) return;
        await limparAnoFiscal(ano);
        await montar();
      })
    );

    container.querySelector('[data-action="novo-ano"]')?.addEventListener("click", async () => {
      const proximo = Math.max(...anosDisponiveis, anoAtivo) + 1;
      if (!ANOS_SUPORTADOS.includes(proximo)) return;
      await definirAnoFiscalAtivo(proximo);
      onAnoFiscalMudou?.(proximo);
      await montar();
    });

    container.querySelector('[data-action="adicionar-ano-anterior"]')?.addEventListener("click", async () => {
      const campo = container.querySelector('[data-campo="ano-anterior"]');
      const ano = Number(campo?.value);
      if (!Number.isInteger(ano) || !ANOS_SUPORTADOS.includes(ano)) {
        if (campo) mostrarErroCampo(campo, `Ano sem tabela nesta versão. Anos disponíveis: ${ANOS_SUPORTADOS.join(", ")}.`);
        return;
      }
      limparErroCampo(campo);
      await definirAnoFiscalAtivo(ano);
      onAnoFiscalMudou?.(ano);
      await montar();
    });

    async function exportarComAviso() {
      const ok = await dialogoConfirmacao({
        titulo: "Exportar backup sem encriptação?",
        corpo: "<p>O ficheiro JSON contém todos os dados (titulares, documentos e valores) em texto legível, sem palavra-passe. Guarde-o num sítio seguro e não o envie por email.</p>",
        confirmarLabel: "Exportar na mesma",
      });
      if (!ok) return false;
      const dump = await exportarTudo();
      descarregarJSON(dump, `antecipa-backup-${new Date().toISOString().slice(0, 10)}.json`);
      mostrarToast("Backup exportado (sem encriptação).");
      return true;
    }
    container.querySelector('[data-action="exportar-tudo"]')?.addEventListener("click", async () => {
      try { await exportarComAviso(); }
      catch (err) { console.error("[Antecipa] Erro ao exportar:", err); mostrarToast("Não foi possível exportar o backup."); }
    });

    // Lê sempre o household mais recente da base de dados antes de
    // mesclar — a variável "household" desta renderização fica desatualizada
    // depois da 1ª gravação, e saveHousehold substitui "atlasCore" por
    // inteiro (não faz merge profundo), por isso mesclar a partir de uma
    // cópia antiga perdia o campo gravado imediatamente antes.
    function guardarAtlasCoreParcial(parcial) {
      return gravarComAviso(async () => {
        const atual = await getHousehold();
        return saveHousehold({ atlasCore: { ...(atual?.atlasCore ?? {}), ...parcial } });
      });
    }
    container.querySelector('[data-action="atlascore-ativo"]')?.addEventListener("change", (e) => {
      guardarAtlasCoreParcial({ ativo: e.target.checked });
    });
    container.querySelector("#atlascore-url")?.addEventListener("change", (e) => {
      guardarAtlasCoreParcial({ url: e.target.value.trim() });
    });
    container.querySelector("#atlascore-chave")?.addEventListener("change", (e) => {
      guardarAtlasCoreParcial({ chave: e.target.value.trim() });
    });
    container.querySelectorAll('[data-action="atlascore-sujeito"]').forEach((select) => {
      select.addEventListener("change", async (e) => {
        const atual = await getHousehold();
        const mapaAtual = { ...(atual?.atlasCore?.mapaSujeitos ?? {}) };
        const pessoaId = e.target.dataset.pessoaId;
        if (e.target.value) mapaAtual[pessoaId] = e.target.value;
        else delete mapaAtual[pessoaId];
        guardarAtlasCoreParcial({ mapaSujeitos: mapaAtual });
      });
    });

    container.querySelector('[data-action="importar-tudo"]')?.addEventListener("click", () => {
      container.querySelector('[data-input="importar-tudo"]')?.click();
    });
    container.querySelector('[data-input="importar-tudo"]')?.addEventListener("change", async (e) => {
      const ficheiro = e.target.files?.[0];
      e.target.value = "";
      if (!ficheiro) return;
      try {
        if (ficheiro.size > 2 * 1024 * 1024) throw new Error("Ficheiro demasiado grande para um backup do Antecipa (máximo 2 MB).");
        const dump = JSON.parse(await ficheiro.text());
        // Validador de backup da camada de segurança, quando existir.
        const validar = armazenamento.validarBackup ?? armazenamento.validarDumpBackup ?? armazenamento.validarImportacao ?? null;
        let resumoValidado = null;
        if (typeof validar === "function") {
          resumoValidado = await validar(dump);
          if (resumoValidado && resumoValidado.ok === false) {
            throw new Error(resumoValidado.erro ?? resumoValidado.mensagem ?? "Backup inválido.");
          }
        }
        const stores = dump?.stores ?? {};
        const contar = (nome) => Array.isArray(stores[nome]) ? stores[nome].length : 0;
        const anosBackup = [...new Set([...(stores.documentos ?? []), ...(stores.deducoesColeta ?? [])].map((r) => r?.anoFiscal).filter(Boolean))].sort();
        const nomesPessoas = (stores.pessoas ?? []).map((x) => x?.nome).filter(Boolean);
        const resumo = resumoValidado?.resumo ?? resumoValidado?.preview ?? null;
        const corpo = resumo && typeof resumo === "string"
          ? `<p>${escapeHtml(resumo)}</p>`
          : `<ul>
              <li>Versão do backup: ${escapeHtml(dump?.versao ?? "desconhecida")}${dump?.exportadoEm ? ` · exportado a ${escapeHtml(formatarDataHora(dump.exportadoEm))}` : ""}</li>
              <li>Titulares: ${escapeHtml(contar("pessoas"))}${nomesPessoas.length ? ` (${nomesPessoas.map(escapeHtml).join(", ")})` : ""}</li>
              <li>Dependentes: ${escapeHtml(contar("dependentes"))} · Ascendentes: ${escapeHtml(contar("ascendentes"))}</li>
              <li>Documentos: ${escapeHtml(contar("documentos"))} · Rubricas: ${escapeHtml(contar("rubricas"))}</li>
              <li>Anos com dados: ${anosBackup.length ? anosBackup.map(escapeHtml).join(", ") : "nenhum"}</li>
            </ul>
            <p><strong>Isto substitui todos os dados atuais deste dispositivo.</strong> Considere exportar primeiro um backup do estado atual.</p>`;
        const confirmar = await dialogoConfirmacao({
          titulo: "Importar este backup?",
          corpo,
          confirmarLabel: "Substituir e importar",
          cancelarLabel: "Cancelar",
          perigo: true,
        });
        if (!confirmar) return;
        // Snapshot para desfazer, quando a camada de storage o suporta.
        const snapshot = await exportarTudo().catch(() => null);
        await importarTudo(dump);
        mostrarToast("Dados importados.", snapshot ? {
          acaoLabel: "Desfazer importação",
          duracaoMs: 15000,
          onAcao: async () => { await importarTudo(snapshot); window.location.reload(); },
        } : {});
        setTimeout(() => window.location.reload(), snapshot ? 15000 : 800);
      } catch (err) {
        console.error("[Antecipa] Erro ao importar backup:", err);
        await dialogoAviso({
          titulo: "Não foi possível importar",
          corpo: `<p>${escapeHtml(err?.message ?? "Ficheiro inválido.")}</p><p>Os dados atuais não foram alterados.</p>`,
        });
      }
    });

    container.querySelector('[data-action="limpar-ano"]')?.addEventListener("click", async () => {
      const confirmar = await dialogoConfirmacao({
        titulo: `Apagar os dados de ${anoAtivo}?`,
        corpo: `<p>${escapeHtml(pt.perfil.confirmarLimparAvisoBackup)}</p>`,
        confirmarLabel: "Apagar ano",
        perigo: true,
      });
      if (!confirmar) return;
      await limparAnoFiscal(anoAtivo);
      onAnoFiscalMudou?.(anoAtivo);
      await montar();
    });

    container.querySelector('[data-action="limpar-tudo"]')?.addEventListener("click", async () => {
      const confirmar = await dialogoConfirmacao({
        titulo: "Apagar tudo e recomeçar?",
        corpo: `<p>${escapeHtml(pt.perfil.confirmarLimparTudo)} ${escapeHtml(pt.perfil.confirmarLimparAvisoBackup)}</p>`,
        confirmarLabel: "Apagar tudo",
        perigo: true,
      });
      if (!confirmar) return;
      const apagarTotal = armazenamento.apagarTudoTotal ?? armazenamento.limparTudoTotal ?? armazenamento.apagarTodosOsDados ?? null;
      if (typeof apagarTotal === "function") await apagarTotal();
      else await limparTudo();
      window.location.reload();
    });

    container.querySelector('[data-action="toggle-historico-versoes"]')?.addEventListener("click", (e) => {
      const lista = container.querySelector("[data-historico-versoes]");
      const aberto = lista.hidden;
      lista.hidden = !aberto;
      e.currentTarget.textContent = aberto ? pt.perfil.historicoVersoesEsconder : pt.perfil.historicoVersoesMostrar;
    });
  }
}
