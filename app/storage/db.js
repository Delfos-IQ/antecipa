// storage/db.js
// Wrapper fino sobre IndexedDB, sem dependências. Tudo local-first: nada
// daqui é enviado para nenhum servidor. A importação de backup passa
// sempre pelo validador de esquema (validacao-backup.js) antes de tocar
// na base de dados.

import { validarBackup, sanearTextoLivre } from "./validacao-backup.js";

export { validarBackup, validarTextoBackup, resumirBackup, LIMITE_BACKUP_BYTES } from "./validacao-backup.js";

const DB_NAME = "antecipa";
const DB_VERSION = 3;
const TIMEOUT_ABERTURA_MS = 10_000;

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
  // Correções de classificação aprendidas por entidade empregadora
  // (identificada pelo NIF), aplicadas em cargas futuras da mesma
  // entidade — ver parsers/parser-talao.js.
  modelosEntidade: { keyPath: "nif" },
};

export const NOMES_STORES = Object.keys(STORES);

let dbPromise = null;
let dbAberta = null;

function open() {
  if (dbPromise) return dbPromise;
  const promessa = new Promise((resolve, reject) => {
    let terminou = false;
    const temporizador = setTimeout(() => {
      if (terminou) return;
      terminou = true;
      reject(new Error(
        "A base de dados local demorou demasiado a abrir. Feche outras separadores da app e tente de novo."
      ));
    }, TIMEOUT_ABERTURA_MS);
    const concluir = (fn, valor) => {
      if (terminou) return;
      terminou = true;
      clearTimeout(temporizador);
      fn(valor);
    };

    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (erro) {
      concluir(reject, erro);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      const transacao = req.transaction;
      for (const [name, cfg] of Object.entries(STORES)) {
        const store = db.objectStoreNames.contains(name)
          ? transacao.objectStore(name)
          : db.createObjectStore(name, {
              keyPath: cfg.keyPath,
              autoIncrement: !!cfg.autoIncrement,
            });
        // Índices em falta também em stores já existentes (migração).
        for (const [idxName, idxKey] of cfg.indexes ?? []) {
          if (!store.indexNames.contains(idxName)) store.createIndex(idxName, idxKey);
        }
      }
    };
    req.onblocked = () => {
      concluir(reject, new Error(
        "A base de dados local está bloqueada por outra separador/janela da app. Feche as outras e tente de novo."
      ));
    };
    req.onsuccess = () => {
      const db = req.result;
      dbAberta = db;
      // Outra separador quer atualizar/apagar a base: fechar para não a
      // bloquear, e esquecer a ligação para a próxima abertura ser nova.
      db.onversionchange = () => {
        db.close();
        if (dbAberta === db) dbAberta = null;
        if (dbPromise === promessa) dbPromise = null;
      };
      concluir(resolve, db);
    };
    req.onerror = () => concluir(reject, req.error ?? new Error("Erro ao abrir a base de dados local."));
  });
  dbPromise = promessa;
  // Nunca cachear um rejeito: a próxima chamada volta a tentar abrir.
  promessa.catch(() => {
    if (dbPromise === promessa) dbPromise = null;
  });
  return promessa;
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Transação sobre uma ou várias stores. Se a função lançar, a transação
// é abortada explicitamente (rollback) e o erro propaga-se.
function txMulti(storeNames, mode, fn) {
  const nomes = Array.isArray(storeNames) ? storeNames : [storeNames];
  return open().then(
    (dbConn) =>
      new Promise((resolve, reject) => {
        let t;
        try {
          t = dbConn.transaction(nomes, mode);
        } catch (erro) {
          reject(erro);
          return;
        }
        let resultado;
        t.oncomplete = () => resolve(resultado);
        t.onerror = () => reject(t.error ?? new Error("Erro na base de dados local."));
        t.onabort = () => reject(t.error ?? new Error("Operação na base de dados cancelada."));
        try {
          resultado = fn(t);
          // Se fn devolveu uma promessa de request, marca-a como tratada
          // para um rejeito do request não ficar "unhandled" quando a
          // transação também rejeita; quem espera continua a vê-lo.
          if (resultado && typeof resultado.catch === "function") resultado.catch(() => {});
        } catch (erro) {
          try { t.abort(); } catch { /* já a abortar */ }
          reject(erro);
        }
      })
  );
}

function tx(storeName, mode, fn) {
  return txMulti(storeName, mode, (t) => fn(t.objectStore(storeName)));
}

// Saneamento à escrita: texto livre sem caracteres de controlo/bidi,
// sem nome de ficheiro original (privacidade: nunca é mostrado nem
// necessário) e sem chaves perigosas. Devolve uma cópia; não muta o
// objeto do chamador.
export function sanearParaGuardar(valor, profundidade = 0) {
  if (typeof valor === "string") return sanearTextoLivre(valor, 2000);
  if (Array.isArray(valor)) {
    return profundidade > 8 ? [] : valor.map((v) => sanearParaGuardar(v, profundidade + 1));
  }
  if (valor && typeof valor === "object") {
    if (profundidade > 8) return {};
    const resultado = {};
    for (const [chave, v] of Object.entries(valor)) {
      if (chave === "nomeFicheiroOriginal") continue;
      if (chave === "__proto__" || chave === "constructor" || chave === "prototype") continue;
      resultado[sanearTextoLivre(chave, 200)] = sanearParaGuardar(v, profundidade + 1);
    }
    return resultado;
  }
  return valor;
}

export const db = {
  async put(storeName, value) {
    return tx(storeName, "readwrite", (store) => reqToPromise(store.put(sanearParaGuardar(value))));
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

// --- Helpers de domínio -----------------------------------------------------

export async function getHousehold() {
  return db.get("household", "singleton");
}

export async function saveHousehold(partial) {
  // Leitura-modificação-escrita numa só transação, para handlers
  // concorrentes não se atropelarem.
  let novo;
  await tx("household", "readwrite", (store) => {
    const pedido = store.get("singleton");
    pedido.onsuccess = () => {
      const atual = pedido.result ?? { id: "singleton" };
      novo = sanearParaGuardar({ ...atual, ...partial, id: "singleton" });
      store.put(novo);
    };
  });
  return novo;
}

export async function getPessoas() {
  return db.getAll("pessoas");
}

export async function savePessoa(pessoa) {
  const saneada = sanearParaGuardar(pessoa);
  await db.put("pessoas", saneada);
  return saneada;
}

// Remover o 2º sujeito passivo não apaga documentos/rubricas associados:
// ficam visíveis nos ecrãs mensais e podem ser reatribuídos.
export async function removePessoa(id) {
  return db.delete("pessoas", id);
}

export async function getDependentes() {
  return db.getAll("dependentes");
}

export async function saveDependente(dependente) {
  const saneado = sanearParaGuardar(dependente);
  const id = await db.put("dependentes", saneado);
  return { ...saneado, id };
}

export async function removeDependente(id) {
  return db.delete("dependentes", id);
}

export async function getAscendentes() {
  return db.getAll("ascendentes");
}

export async function saveAscendente(ascendente) {
  const saneado = sanearParaGuardar(ascendente);
  const id = await db.put("ascendentes", saneado);
  return { ...saneado, id };
}

export async function removeAscendente(id) {
  return db.delete("ascendentes", id);
}

export async function getDocumentosDoMes(mes, anoFiscal, pessoaId) {
  return db.getAllByIndex("documentos", "mes_ano_pessoa", [mes, anoFiscal, pessoaId]);
}

export async function saveDocumento(documento) {
  const saneado = sanearParaGuardar(documento);
  const id = await db.put("documentos", saneado);
  return { ...saneado, id };
}

export async function getRubricasDoDocumento(documentoId) {
  return db.getAllByIndex("rubricas", "documentoId", documentoId);
}

export async function saveRubricas(documentoId, rubricas) {
  // Substituição completa: apaga as rubricas anteriores do documento na
  // mesma transação, senão cada edição duplicava os totais.
  const saneadas = rubricas.map(({ id: _idAntigo, ...r }) => sanearParaGuardar({ ...r, documentoId }));
  const ids = [];
  await tx("rubricas", "readwrite", (store) => {
    const pedidoChaves = store.index("documentoId").getAllKeys(documentoId);
    pedidoChaves.onsuccess = () => {
      for (const chave of pedidoChaves.result) store.delete(chave);
      for (const r of saneadas) {
        const pedido = store.put(r);
        pedido.onsuccess = () => ids.push(pedido.result);
      }
    };
  });
  return saneadas.map((r, i) => ({ ...r, id: ids[i] }));
}

// Documento + rubricas numa só transação: nunca fica um sem o outro.
export async function saveDocumentoComRubricas(documento, rubricas) {
  const docSaneado = sanearParaGuardar(documento);
  let documentoId;
  const rubricasSaneadas = [];
  await txMulti(["documentos", "rubricas"], "readwrite", (t) => {
    const pedidoDoc = t.objectStore("documentos").put(docSaneado);
    pedidoDoc.onsuccess = () => {
      documentoId = pedidoDoc.result;
      const storeRubricas = t.objectStore("rubricas");
      // Editar um documento existente substitui as rubricas, não soma.
      const pedidoChaves = storeRubricas.index("documentoId").getAllKeys(documentoId);
      pedidoChaves.onsuccess = () => {
        for (const chave of pedidoChaves.result) storeRubricas.delete(chave);
        for (const r of rubricas ?? []) {
          const { id: _idAntigo, ...semId } = r;
          const saneada = sanearParaGuardar({ ...semId, documentoId });
          rubricasSaneadas.push(saneada);
          storeRubricas.put(saneada);
        }
      };
    };
  });
  return { documento: { ...docSaneado, id: documentoId }, rubricas: rubricasSaneadas };
}

// Apaga um documento e as suas rubricas atomicamente.
export async function removeDocumento(id) {
  await txMulti(["documentos", "rubricas"], "readwrite", (t) => {
    const storeRubricas = t.objectStore("rubricas");
    const pedido = storeRubricas.index("documentoId").getAllKeys(id);
    pedido.onsuccess = () => {
      for (const chave of pedido.result) storeRubricas.delete(chave);
      t.objectStore("documentos").delete(id);
    };
  });
}

// Reatribui um documento a outro sujeito passivo.
export async function reatribuirDocumento(id, pessoaId) {
  const documento = await db.get("documentos", id);
  if (!documento) return null;
  const atualizado = sanearParaGuardar({ ...documento, pessoaId });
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
  const saneado = sanearParaGuardar(ajuste);
  const id = await db.put("ajusteManual", saneado);
  return { ...saneado, id };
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
    // Mapas *PorPessoa: uma entrada por titular e por dependente
    // (chaves "p:<id>"/"d:<id>"), substituindo os pares própria/
    // dependentes acima. Os campos antigos mantêm-se como fallback para
    // dados ainda não migrados — o motor soma mapas + campos antigos.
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
    // ppr (legado): campo único do agregado, substituído por
    // pprPorPessoa (o teto legal é por titular). Mantido como fallback
    // para dados antigos ainda por migrar.
    ppr: 0,
    // pprPorPessoa: mapa pessoaId → entrega anual de PPR desse titular
    // (art.º 21º EBF, teto por sujeito passivo).
    pprPorPessoa: {},
    habitacao: 0,
    // Exigência de fatura desdobrada por categoria do e-Fatura; o motor
    // aplica a percentagem de cada categoria e o teto do agregado.
    exigenciaFaturaRestauracao: 0,
    exigenciaFaturaReparacaoAutomovel: 0,
    exigenciaFaturaPassesMensais: 0,
    exigenciaFaturaOutras: 0, // cabeleireiros, veterinários, hotelaria, ginásios, etc.
    despesasGerais: 0,
    duplaTributacao: 0,
    // Mais-valias não englobadas (art.º 72º/1 CIRS): tributação autónoma
    // à taxa fixa da tabela, fora do englobamento progressivo.
    maisValias: 0,
  };
}

export async function saveDeducoesColeta(anoFiscal, pessoaId, valores) {
  const id = `${anoFiscal}:${pessoaId}`;
  await db.put("deducoesColeta", sanearParaGuardar({ ...valores, id, anoFiscal, pessoaId }));
}

// --- Correções aprendidas por entidade empregadora --------------------------
// Mapa chaveDescricao(descrição) → categoria, por NIF da entidade,
// aplicado automaticamente em cargas futuras da mesma entidade.

export async function getModeloEntidade(nif) {
  if (!nif) return null;
  return db.get("modelosEntidade", nif);
}

export async function listarModelosEntidade() {
  return db.getAll("modelosEntidade");
}

export async function apagarModeloEntidade(nif) {
  return db.delete("modelosEntidade", nif);
}

export async function guardarCorrecoesEntidade(nif, novasCorrecoes) {
  if (!nif || !novasCorrecoes || !Object.keys(novasCorrecoes).length) return null;
  let modelo;
  await tx("modelosEntidade", "readwrite", (store) => {
    const pedido = store.get(nif);
    pedido.onsuccess = () => {
      const atual = pedido.result ?? { nif, correcoes: {} };
      modelo = sanearParaGuardar({
        nif,
        correcoes: { ...atual.correcoes, ...novasCorrecoes },
        atualizadoEm: new Date().toISOString(),
      });
      store.put(modelo);
    };
  });
  return modelo;
}

export async function cacheSimulacaoAnual(declaracaoId, simulacao) {
  await db.put("simulacaoAnual", { declaracaoId, ...sanearParaGuardar(simulacao), calculadoEm: new Date().toISOString() });
}

export async function getSimulacaoAnual(declaracaoId) {
  return db.get("simulacaoAnual", declaracaoId);
}

// --- Anos fiscais, backup, limpeza ------------------------------------------

export async function getAnosFiscaisComDados() {
  const anos = new Set();
  for (const d of await db.getAll("documentos")) anos.add(d.anoFiscal);
  for (const a of await db.getAll("ajusteManual")) anos.add(a.anoFiscal);
  for (const dc of await db.getAll("deducoesColeta")) anos.add(dc.anoFiscal);
  const household = await getHousehold();
  if (household?.anoFiscalAtivo) anos.add(household.anoFiscalAtivo);
  return [...anos].filter((a) => Number.isInteger(a)).sort((a, b) => a - b);
}

// Dump completo de todas as stores. Texto livre saneado e sem nome de
// ficheiro original, mesmo em dados antigos que ainda o tenham guardado.
// ATENÇÃO (para a UI avisar): é JSON em texto plano com todos os dados
// fiscais — quem tiver o ficheiro lê tudo.
export async function exportarTudo() {
  const dump = {};
  for (const nome of NOMES_STORES) {
    dump[nome] = (await db.getAll(nome)).map((registo) => sanearParaGuardar(registo));
  }
  return { versao: DB_VERSION, exportadoEm: new Date().toISOString(), stores: dump };
}

// Snapshot em memória do estado anterior à última importação, para
// desfazer. Vive só nesta sessão (não é persistido, por privacidade);
// a UI pode oferecê-lo para descarregar via obterSnapshotImportacao().
let snapshotImportacao = null;

export function obterSnapshotImportacao() {
  return snapshotImportacao;
}

export async function desfazerImportacao() {
  if (!snapshotImportacao) {
    throw new Error("Não há nenhuma importação recente para desfazer nesta sessão.");
  }
  const snapshot = snapshotImportacao;
  snapshotImportacao = null;
  return importarTudo(snapshot, { guardarSnapshot: false });
}

/**
 * Importa um backup gerado por exportarTudo(), substituindo TODOS os
 * dados. O ficheiro é validado por completo (validacao-backup.js) antes
 * de qualquer escrita: se for inválido, lança com mensagem clara e a
 * base de dados fica intacta. A escrita é uma única transação sobre
 * todas as stores (rollback total em caso de erro).
 */
export async function importarTudo(dump, { tamanhoBytes, guardarSnapshot = true } = {}) {
  const { dump: dumpSaneado, avisos, resumo } = validarBackup(dump, { tamanhoBytes });

  if (guardarSnapshot) {
    try {
      snapshotImportacao = await exportarTudo();
    } catch {
      snapshotImportacao = null;
    }
  }

  const dbConn = await open();
  await new Promise((resolve, reject) => {
    const t = dbConn.transaction(NOMES_STORES, "readwrite");
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error ?? new Error("Erro desconhecido ao escrever na base de dados."));
    t.onabort = () => reject(t.error ?? new Error("A importação foi cancelada antes de terminar."));
    try {
      for (const nome of NOMES_STORES) t.objectStore(nome).clear();
      for (const nome of NOMES_STORES) {
        const store = t.objectStore(nome);
        for (const registo of dumpSaneado.stores[nome]) store.put(registo);
      }
    } catch (erroSincrono) {
      try { t.abort(); } catch { /* já a abortar */ }
      reject(erroSincrono);
    }
  }).catch((erro) => {
    throw new Error(
      `Não foi possível concluir a importação — nenhum dado foi alterado. Detalhe: ${erro?.message ?? erro}`
    );
  });

  return {
    storesImportadas: [...NOMES_STORES],
    resumo,
    avisos,
    snapshotDisponivel: snapshotImportacao !== null,
  };
}

// Apaga apenas os dados de um ano fiscal, numa só transação. Identidade
// do agregado, dependentes/ascendentes e modelos por entidade ficam.
export async function limparAnoFiscal(anoFiscal) {
  const documentos = (await db.getAll("documentos")).filter((d) => d.anoFiscal === anoFiscal);
  const idsDocumentos = new Set(documentos.map((d) => d.id));
  const rubricas = (await db.getAll("rubricas")).filter((r) => idsDocumentos.has(r.documentoId));
  const ajustes = (await db.getAll("ajusteManual")).filter((a) => a.anoFiscal === anoFiscal);
  const deducoes = (await db.getAll("deducoesColeta")).filter((dc) => dc.anoFiscal === anoFiscal);
  const declaracoes = (await db.getAll("declaracao")).filter((d) => d.anoFiscal === anoFiscal);

  await txMulti(NOMES_STORES, "readwrite", (t) => {
    for (const r of rubricas) t.objectStore("rubricas").delete(r.id);
    for (const d of documentos) t.objectStore("documentos").delete(d.id);
    for (const a of ajustes) t.objectStore("ajusteManual").delete(a.id);
    for (const dc of deducoes) t.objectStore("deducoesColeta").delete(dc.id);
    for (const d of declaracoes) {
      t.objectStore("simulacaoAnual").delete(d.id);
      t.objectStore("declaracao").delete(d.id);
    }
  });
}

// Esvazia todas as stores (a base continua a existir). Para o borrado
// total real, ver apagarTodosOsDados().
export async function limparTudo() {
  await txMulti(NOMES_STORES, "readwrite", (t) => {
    for (const nome of NOMES_STORES) t.objectStore(nome).clear();
  });
  snapshotImportacao = null;
}

// Borrado total real: apaga a base de dados IndexedDB, as cachés do
// service worker desta app (prefixo antecipa-) e as chaves próprias de
// localStorage/sessionStorage (prefixo antecipa-). Não toca em dados de
// outras apps da mesma origem. Devolve um relatório do que foi apagado.
export async function apagarTodosOsDados() {
  const relatorio = { baseDadosApagada: false, cachesApagadas: [], chavesRemovidas: [] };

  if (dbAberta) {
    try { dbAberta.close(); } catch { /* já fechada */ }
    dbAberta = null;
  }
  dbPromise = null;
  snapshotImportacao = null;

  await new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    const temporizador = setTimeout(() => {
      reject(new Error(
        "Não foi possível apagar a base de dados: outra separador da app pode estar a usá-la. Feche as outras e tente de novo."
      ));
    }, TIMEOUT_ABERTURA_MS);
    req.onsuccess = () => {
      clearTimeout(temporizador);
      relatorio.baseDadosApagada = true;
      resolve();
    };
    req.onerror = () => {
      clearTimeout(temporizador);
      reject(req.error ?? new Error("Erro ao apagar a base de dados local."));
    };
    req.onblocked = () => {
      clearTimeout(temporizador);
      reject(new Error(
        "Não foi possível apagar a base de dados: outra separador da app está a usá-la. Feche as outras e tente de novo."
      ));
    };
  });

  if (typeof caches !== "undefined") {
    for (const nome of await caches.keys()) {
      if (nome.startsWith("antecipa-") && (await caches.delete(nome))) {
        relatorio.cachesApagadas.push(nome);
      }
    }
  }
  for (const armazenamento of [globalThis.localStorage, globalThis.sessionStorage]) {
    if (!armazenamento) continue;
    try {
      const chaves = [];
      for (let i = 0; i < armazenamento.length; i++) {
        const chave = armazenamento.key(i);
        if (chave && chave.startsWith("antecipa-")) chaves.push(chave);
      }
      for (const chave of chaves) {
        armazenamento.removeItem(chave);
        relatorio.chavesRemovidas.push(chave);
      }
    } catch { /* armazenamento indisponível */ }
  }
  return relatorio;
}

// Persistência do armazenamento: pede ao navegador para não desalojar os
// dados sob pressão de espaço. Devolve true se ficou persistente.
export async function pedirPersistenciaArmazenamento() {
  try {
    if (!navigator?.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// Alias curto usado pelo arranque.
export const pedirPersistencia = pedirPersistenciaArmazenamento;

export async function estadoPersistenciaArmazenamento() {
  try {
    const persistente = (await navigator?.storage?.persisted?.()) ?? false;
    const estimativa = (await navigator?.storage?.estimate?.()) ?? {};
    return { persistente, usoBytes: estimativa.usage ?? null, quotaBytes: estimativa.quota ?? null };
  } catch {
    return { persistente: false, usoBytes: null, quotaBytes: null };
  }
}

// Muda o ano fiscal ativo sem apagar nada.
export async function definirAnoFiscalAtivo(anoFiscal) {
  return saveHousehold({ anoFiscalAtivo: anoFiscal });
}
