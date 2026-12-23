// storage/db.js
// Wrapper fino sobre IndexedDB — cobre exatamente o modelo de dados da
// secção 4 do prompt de build. Sem dependências externas. Tudo local-first:
// nada daqui é enviado para nenhum servidor.

const DB_NAME = "antecipa";
// v3 (04/09/2026): nova store "ascendentes" (ver getAscendentes/
// saveAscendente/removeAscendente abaixo) — bump necessário para o
// onupgradeneeded criar a store em quem já tinha a base de dados de uma
// versão anterior da app.
const DB_VERSION = 3;

const STORES = {
  household: { keyPath: "id" },
  pessoas: { keyPath: "id" },
  dependentes: { keyPath: "id", autoIncrement: true },
  ascendentes: { keyPath: "id", autoIncrement: true },
  documentos: { keyPath: "id", autoIncrement: true, indexes: [["mes_ano_pessoa", ["mes", "anoFiscal", "pessoaId"]]] },
  rubricas: { keyPath: "id", autoIncrement: true, indexes: [["documentoId", "documentoId"]] },
  ajusteManual: { keyPath: "id", autoIncrement: true, indexes: [["mes_ano_pessoa", ["mes", "anoFiscal", "pessoaId"]]] },
  deducoesColeta: { keyPath: "id" }, // id = `${anoFiscal}:${pessoaId||'household'}`
  declaracao: { keyPath: "id", autoIncrement: true },
  simulacaoAnual: { keyPath: "declaracaoId" },
  // Correções que o utilizador ensinou à app para uma entidade empregadora
  // específica (identificada pelo NIF), quando a leitura automática de um
  // talão sai errada — ver ui/components/confirmacao.js. Aplicadas antes do
  // ecrã de confirmação em uploads seguintes da mesma entidade.
  modelosEntidade: { keyPath: "nif" },
};

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, cfg] of Object.entries(STORES)) {
        if (db.objectStoreNames.contains(name)) continue;
        const store = db.createObjectStore(name, {
          keyPath: cfg.keyPath,
          autoIncrement: !!cfg.autoIncrement,
        });
        for (const [idxName, idxKey] of cfg.indexes ?? []) {
          store.createIndex(idxName, idxKey);
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(storeName, mode, fn) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(storeName, mode);
        const store = t.objectStore(storeName);
        const result = fn(store);
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      })
  );
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const db = {
  async put(storeName, value) {
    return tx(storeName, "readwrite", (store) => reqToPromise(store.put(value)));
  },
  async get(storeName, key) {
    let result;
    await tx(storeName, "readonly", (store) => {
      result = reqToPromise(store.get(key));
    });
    return result;
  },
  async getAll(storeName) {
    let result;
    await tx(storeName, "readonly", (store) => {
      result = reqToPromise(store.getAll());
    });
    return result;
  },
  async getAllByIndex(storeName, indexName, query) {
    let result;
    await tx(storeName, "readonly", (store) => {
      result = reqToPromise(store.index(indexName).getAll(query));
    });
    return result;
  },
  async delete(storeName, key) {
    return tx(storeName, "readwrite", (store) => reqToPromise(store.delete(key)));
  },
  async clear(storeName) {
    return tx(storeName, "readwrite", (store) => reqToPromise(store.clear()));
  },
};

// --- Helpers de domínio, por cima do wrapper genérico acima -----------------

export async function getHousehold() {
  return db.get("household", "singleton");
}

export async function saveHousehold(partial) {
  const atual = (await getHousehold()) ?? { id: "singleton" };
  const novo = { ...atual, ...partial, id: "singleton" };
  await db.put("household", novo);
  return novo;
}

export async function getPessoas() {
  return db.getAll("pessoas");
}

export async function savePessoa(pessoa) {
  await db.put("pessoas", pessoa);
  return pessoa;
}

// Remover o cônjuge/2º sujeito passivo (Perfil → editar agregado). Nunca
// remove documentos/rubricas já associados a esse pessoaId — ficam órfãos
// mas visíveis nos ecrãs mensais tal como já acontecia para dependentes
// removidos; o utilizador pode sempre reatribuí-los a outro documento.
export async function removePessoa(id) {
  return db.delete("pessoas", id);
}

export async function getDependentes() {
  return db.getAll("dependentes");
}

export async function saveDependente(dependente) {
  const id = await db.put("dependentes", dependente);
  return { ...dependente, id };
}

export async function removeDependente(id) {
  return db.delete("dependentes", id);
}

// Ascendentes a cargo (art.º 78º-A CIRS) — NOVO (04/09/2026, pedido do
// utilizador a partir do folheto oficial de deduções da AT). Mesma forma que
// dependentes: um registo por ascendente, com `nome` e `deficiencia`
// (boolean, para a dedução extra do art.º 87º — ver engine/calculo-irs.js).
// O requisito legal de rendimento do ascendente (não pode exceder a
// pensão mínima do regime geral) não é verificado pela app — o
// utilizador confirma que qualifica antes de o registar aqui.
export async function getAscendentes() {
  return db.getAll("ascendentes");
}

export async function saveAscendente(ascendente) {
  const id = await db.put("ascendentes", ascendente);
  return { ...ascendente, id };
}

export async function removeAscendente(id) {
  return db.delete("ascendentes", id);
}

export async function getDocumentosDoMes(mes, anoFiscal, pessoaId) {
  const todos = await db.getAllByIndex("documentos", "mes_ano_pessoa", [mes, anoFiscal, pessoaId]);
  return todos;
}

export async function saveDocumento(documento) {
  const id = await db.put("documentos", documento);
  return { ...documento, id };
}

export async function getRubricasDoDocumento(documentoId) {
  return db.getAllByIndex("rubricas", "documentoId", documentoId);
}

export async function saveRubricas(documentoId, rubricas) {
  const salvas = [];
  for (const r of rubricas) {
    const id = await db.put("rubricas", { ...r, documentoId });
    salvas.push({ ...r, documentoId, id });
  }
  return salvas;
}

// Apaga um documento carregado por engano (pessoa errada, mês errado,
// duplicado) e as suas rubricas — pedido real (03/09/2026): não havia
// nenhuma forma de corrigir ou remover um documento depois de gravado.
export async function removeDocumento(id) {
  const rubricas = await getRubricasDoDocumento(id);
  for (const r of rubricas) await db.delete("rubricas", r.id);
  return db.delete("documentos", id);
}

// Reatribui um documento a outro sujeito passivo, sem ter de o apagar e
// carregar de novo — mesmo pedido acima, caso mais comum na prática
// (documento certo, pessoa errada).
export async function reatribuirDocumento(id, pessoaId) {
  const documento = await db.get("documentos", id);
  if (!documento) return null;
  const atualizado = { ...documento, pessoaId };
  await db.put("documentos", atualizado);
  return atualizado;
}

export async function getTodasRubricas(anoFiscal) {
  const documentos = (await db.getAll("documentos")).filter((d) => d.anoFiscal === anoFiscal);
  const porDocumento = await Promise.all(documentos.map((d) => getRubricasDoDocumento(d.id)));
  return { documentos, rubricas: porDocumento.flat() };
}

export async function getAjustesManuais(anoFiscal) {
  return (await db.getAll("ajusteManual")).filter((a) => a.anoFiscal === anoFiscal);
}

export async function saveAjusteManual(ajuste) {
  const id = await db.put("ajusteManual", ajuste);
  return { ...ajuste, id };
}

export async function removeAjusteManual(id) {
  return db.delete("ajusteManual", id);
}

export async function getDeducoesColeta(anoFiscal, pessoaId = "household") {
  return (await db.get("deducoesColeta", `${anoFiscal}:${pessoaId}`)) ?? {
    id: `${anoFiscal}:${pessoaId}`,
    anoFiscal,
    pessoaId,
    saude: 0,
    saudeDependentes: 0,
    educacao: 0,
    educacaoDependentes: 0,
    // *PorPessoa (20/10/2026, pedido do utilizador: ecrã de Deduções por pessoa,
    // como o e-Fatura real — "yo tengo mi e-factura y segundo titular el suyo...
    // luego los niños el suyo"): substituem os pares própria/dependentes
    // acima por um mapa pessoaId→valor, uma entrada por titular E por
    // dependente (não só um total lumped dos filhos todos juntos) — ver
    // ui/ventana-deducoes.js (migração automática dos campos antigos) e
    // engine/numero.js (somaMapa, chamado por cada submódulo de dedução
    // em engine/deducoes/, que soma estes mapas + os campos antigos
    // acima, para nunca perder dados ainda não migrados).
    saudePorPessoa: {},
    educacaoPorPessoa: {},
    despesasGeraisPorPessoa: {},
    exigenciaFaturaRestauracaoPorPessoa: {},
    exigenciaFaturaReparacaoAutomovelPorPessoa: {},
    exigenciaFaturaPassesMensaisPorPessoa: {},
    exigenciaFaturaOutrasPorPessoa: {},
    exigenciaFaturaImprensaPorPessoa: {},
    exigenciaFaturaMedicamentosVeterinariosPorPessoa: {},
    exigenciaFaturaDesportoPorPessoa: {},
    exigenciaFaturaCulturaPorPessoa: {},
    rendasHabitacao: 0,
    jurosHabitacaoPre2012: 0,
    pensoesAlimentos: 0,
    encargosLaresColaterais: 0,
    rendimentoManualPorPessoa: {},
    // ppr (legado): campo único do agregado, substituído por pprPorPessoa
    // abaixo (24/09/2026 — o teto legal é por titular, não do agregado).
    // Mantido só para dados antigos ainda por migrar — ver comentário em
    // ui/ventana-deducoes.js (migração automática ao abrir o ecrã) e em
    // engine/calculo-irs.js:calcularDeducoesAColeta (fallback).
    ppr: 0,
    // pprPorPessoa: mapa pessoaId → valor anual entregue para PPR por esse
    // titular (art.º 21º EBF, teto por sujeito passivo). Um titular →
    // uma entrada; em declaração conjunta, cada um tem a sua.
    pprPorPessoa: {},
    habitacao: 0,
    // Exigência de fatura (IVAucher) desdobrada por categoria do e-Fatura,
    // para que o utilizador introduza o que já vê lá diretamente — o motor
    // aplica 15% (ou 100% em transportes) e o teto de 250€/agregado
    // (ver data/legislacao-2026.js, limitesDeducoes.exigenciaFatura).
    exigenciaFaturaRestauracao: 0,
    exigenciaFaturaReparacaoAutomovel: 0,
    exigenciaFaturaPassesMensais: 0,
    exigenciaFaturaOutras: 0, // cabeleireiros, veterinários, hotelaria, ginásios, etc.
    despesasGerais: 0,
    duplaTributacao: 0,
    // Mais-valias e rendimentos de capitais não englobados (art.º 72º/1
    // CIRS) — tributados autonomamente à taxa fixa (ver
    // tabela.taxaAutonomaMaisValias), fora do englobamento progressivo.
    maisValias: 0,
  };
}

export async function saveDeducoesColeta(anoFiscal, pessoaId, valores) {
  const id = `${anoFiscal}:${pessoaId}`;
  await db.put("deducoesColeta", { id, anoFiscal, pessoaId, ...valores });
}

// --- Correções aprendidas por entidade empregadora (talões) -----------------
//
// Quando o utilizador reclassifica, no ecrã de confirmação, a que
// categoria pertence uma linha de desconto (ex.: uma rubrica que a app
// meteu em "Outros" era na verdade Sindicato), pode pedir à app para se
// lembrar dessa correspondência para a mesma entidade (NIF do
// empregador). `correcoes` é um mapa chaveDescricao(descrição) →
// categoria ("irs"|"ss"|"sindicato"|"adse"|"outros"), aplicado
// automaticamente da próxima vez que um talão dessa entidade for
// carregado — ver parsers/parser-talao.js (chaveDescricao,
// classificarDesconto). Pode sempre ser corrigida de novo se algo mudar.

export async function getModeloEntidade(nif) {
  if (!nif) return null;
  return db.get("modelosEntidade", nif);
}

export async function guardarCorrecoesEntidade(nif, novasCorrecoes) {
  if (!nif || !Object.keys(novasCorrecoes).length) return null;
  const atual = (await getModeloEntidade(nif)) ?? { nif, correcoes: {} };
  const modelo = {
    nif,
    correcoes: { ...atual.correcoes, ...novasCorrecoes },
    atualizadoEm: new Date().toISOString(),
  };
  await db.put("modelosEntidade", modelo);
  return modelo;
}

export async function cacheSimulacaoAnual(declaracaoId, simulacao) {
  await db.put("simulacaoAnual", { declaracaoId, ...simulacao, calculadoEm: new Date().toISOString() });
}

export async function getSimulacaoAnual(declaracaoId) {
  return db.get("simulacaoAnual", declaracaoId);
}

// --- Higiene multi-ano fiscal (secção "Perfil") -----------------------------
//
// A app guarda documentos/rubricas/ajustes com um campo `anoFiscal`, mas
// nunca ofereceu uma forma de os separar de novo depois de o utilizador
// mudar de exercício (ex.: passar de 2026 para 2027). As funções abaixo
// dão-lhe essa gestão: listar que anos têm dados, exportar tudo (backup)
// antes de limpar, e limpar por ano ou por completo.

export async function getAnosFiscaisComDados() {
  const anos = new Set();
  for (const d of await db.getAll("documentos")) anos.add(d.anoFiscal);
  for (const a of await db.getAll("ajusteManual")) anos.add(a.anoFiscal);
  for (const dc of await db.getAll("deducoesColeta")) anos.add(dc.anoFiscal);
  const household = await getHousehold();
  if (household?.anoFiscalAtivo) anos.add(household.anoFiscalAtivo);
  return [...anos].sort((a, b) => a - b);
}

// Dump completo de todas as stores, incluindo dados não específicos de ano
// (household, pessoas, dependentes, modelosEntidade) — pensado para servir
// de backup do utilizador (JSON descarregável) antes de qualquer limpeza.
export async function exportarTudo() {
  const stores = Object.keys(STORES);
  const dump = {};
  for (const nome of stores) dump[nome] = await db.getAll(nome);
  return { versao: DB_VERSION, exportadoEm: new Date().toISOString(), stores: dump };
}

// Importa um ficheiro gerado por exportarTudo() — pensado sobretudo para
// mover os dados reais entre navegadores/dispositivos (ex.: Safari → outro
// browser), já que a app é 100% local por desenho e nunca sincroniza
// sozinha (21/09/2026, pedido do utilizador). SUBSTITUI tudo o que já estiver
// gravado neste dispositivo (limpa cada store antes de repor os registos
// do ficheiro) — nunca junta ou faz merge, para não misturar dois
// históricos diferentes em silêncio. `keyPath` de cada store é respeitado
// tal como veio no ficheiro (incluindo os autoIncrement, como `id` de
// documentos/rubricas) para que as referências cruzadas (ex.:
// rubricas[].documentoId → documentos[].id) continuem válidas depois de
// importar.
export async function importarTudo(dump) {
  if (!dump?.stores || typeof dump.stores !== "object") {
    throw new Error("Ficheiro inválido: não parece ser um backup do Antecipa (falta `stores`).");
  }
  const nomesValidos = new Set(Object.keys(STORES));
  const nomesDump = Object.keys(dump.stores).filter((n) => nomesValidos.has(n));
  if (nomesDump.length === 0) {
    throw new Error("Ficheiro inválido: nenhuma das secções reconhecidas (household, documentos, rubricas…).");
  }

  // As duas limpezas + escritas abaixo corriam antes em transações
  // separadas por store (uma `tx()` por `db.clear`/`db.put`) — se a
  // importação falhasse a meio (ex.: ficheiro corrompido numa store só,
  // quota excedida, erro de key constraint), ficavam stores já limpas e
  // repostas e outras por repor, sem aviso claro ao utilizador: dados
  // parcialmente importados e silenciosamente inconsistentes. Agora tudo
  // corre dentro de UMA ÚNICA transação `readwrite` sobre todas as stores
  // envolvidas: qualquer erro (de qualquer pedido, em qualquer store) fica
  // sem `preventDefault()`, pelo que o IndexedDB aborta a transação
  // inteira automaticamente — repõe tudo como estava antes de se começar
  // a importar (tão perto de atómico quanto o IndexedDB permite) — e o
  // erro é propagado daqui para fora, nunca engolido, para o ecrã de
  // Perfil o mostrar ao utilizador (ver catch em ui/ventana-perfil.js,
  // `importarTudoErro`).
  const dbConn = await open();
  await new Promise((resolve, reject) => {
    let transacaoAbortada = false;
    const t = dbConn.transaction(nomesDump, "readwrite");

    t.oncomplete = () => resolve();
    t.onerror = (ev) => {
      // Um erro num pedido individual (store.put/clear) já aborta a
      // transação por si só (comportamento por omissão do IndexedDB,
      // já que nunca chamamos `preventDefault()`) — aqui só capturamos
      // o motivo para uma mensagem de erro útil.
      ev.stopPropagation?.();
      reject(t.error ?? new Error("Erro desconhecido ao escrever na base de dados."));
    };
    t.onabort = () => {
      if (transacaoAbortada) return; // já rejeitado via onerror acima
      reject(t.error ?? new Error("A importação foi cancelada antes de terminar."));
    };

    try {
      for (const nome of nomesDump) {
        t.objectStore(nome).clear();
      }
      for (const nome of nomesDump) {
        const store = t.objectStore(nome);
        for (const registo of dump.stores[nome] ?? []) {
          store.put(registo);
        }
      }
    } catch (erroSincrono) {
      // Erro síncrono (ex.: registo com forma inesperada para a keyPath
      // da store) — aborta explicitamente para garantir rollback e
      // propaga o motivo.
      transacaoAbortada = true;
      try {
        t.abort();
      } catch {
        // ignora: já pode estar a abortar/terminar
      }
      reject(erroSincrono);
    }
  }).catch((erro) => {
    throw new Error(
      `Não foi possível concluir a importação — nenhum dado foi alterado (a operação foi revertida na íntegra). Detalhe: ${erro?.message ?? erro}`
    );
  });

  return { storesImportadas: nomesDump };
}

// Apaga apenas os dados ligados a um ano fiscal (documentos + as suas
// rubricas, ajustes manuais, deduções à coleta e declarações/simulações
// guardadas). Não toca em household/pessoas/dependentes/modelosEntidade —
// isso é identidade do agregado, não específico do ano.
export async function limparAnoFiscal(anoFiscal) {
  const documentos = (await db.getAll("documentos")).filter((d) => d.anoFiscal === anoFiscal);
  for (const doc of documentos) {
    const rubricas = await getRubricasDoDocumento(doc.id);
    for (const r of rubricas) await db.delete("rubricas", r.id);
    await db.delete("documentos", doc.id);
  }
  const ajustes = (await db.getAll("ajusteManual")).filter((a) => a.anoFiscal === anoFiscal);
  for (const a of ajustes) await db.delete("ajusteManual", a.id);

  const deducoes = (await db.getAll("deducoesColeta")).filter((dc) => dc.anoFiscal === anoFiscal);
  for (const dc of deducoes) await db.delete("deducoesColeta", dc.id);

  const declaracoes = (await db.getAll("declaracao")).filter((d) => d.anoFiscal === anoFiscal);
  for (const d of declaracoes) {
    await db.delete("simulacaoAnual", d.id).catch(() => {});
    await db.delete("declaracao", d.id);
  }
}

// Reposição total: apaga TODOS os dados, incluindo agregado/pessoas — a app
// volta a pedir o onboarding do zero. Usado só a partir do Perfil, com
// confirmação explícita (e, idealmente, depois de exportar um backup).
export async function limparTudo() {
  for (const nome of Object.keys(STORES)) await db.clear(nome);
}

// Muda o ano fiscal ativo (o que é mostrado por omissão nas ventanas
// mensal/acumulado/simulação) sem apagar nada — os dados de anos
// anteriores continuam lá, só deixam de ser os que abrem por omissão.
export async function definirAnoFiscalAtivo(anoFiscal) {
  return saveHousehold({ anoFiscalAtivo: anoFiscal });
}
