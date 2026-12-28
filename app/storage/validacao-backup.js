// storage/validacao-backup.js
// Validador de esquema do backup (exportarTudo/importarTudo), puro e sem
// IndexedDB para poder ser testado isoladamente. Um backup é entrada não
// confiável: pode vir de outra pessoa, de uma nuvem comprometida ou de um
// ficheiro adulterado. Nada é escrito na base de dados sem passar aqui.
//
// Regras: tamanho, profundidade e topes; lista branca de stores/campos;
// tipos, enums, IDs, datas reais e intervalos finitos; rejeição de chaves
// __proto__/constructor/prototype em qualquer profundidade; todas as
// stores presentes; unicidade de chaves primárias; integridade
// referencial. Devolve uma cópia saneada (só campos da lista branca, sem
// nome de ficheiro original, texto livre sem caracteres de controlo/bidi)
// — é essa cópia que importarTudo grava, nunca o objeto original.

export const LIMITE_BACKUP_BYTES = 2 * 1024 * 1024;
export const VERSAO_BACKUP_SUPORTADA = 3;

const LIMITE_PROFUNDIDADE = 8;
const LIMITE_NOS = 200_000;
const LIMITE_EUR = 10_000_000;
const CHAVES_PERIGOSAS = new Set(["__proto__", "constructor", "prototype"]);

export const STORES_BACKUP = [
  "household", "pessoas", "dependentes", "ascendentes", "documentos",
  "rubricas", "ajusteManual", "deducoesColeta", "declaracao",
  "simulacaoAnual", "modelosEntidade",
];

const TOPES_STORE = {
  household: 1, pessoas: 2, dependentes: 20, ascendentes: 20,
  documentos: 500, rubricas: 10_000, ajusteManual: 500,
  deducoesColeta: 100, declaracao: 100, simulacaoAnual: 100,
  modelosEntidade: 100,
};

// Remove caracteres de controlo e de direção bidirecional de texto livre.
export function sanearTextoLivre(texto, maximo = 1000) {
  return String(texto ?? "")
    // Remove caracteres de controlo e bidi de texto não confiável (ver comentário acima).
    // eslint-disable-next-line no-control-regex -- intencional, ver comentário acima
    .replace(/[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .slice(0, maximo);
}

function erro(caminho, detalhe) {
  throw new Error(`Backup inválido: ${caminho} ${detalhe}. Nenhum dado foi alterado.`);
}

function ehObjetoSimples(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

// Varredura estrutural: profundidade, nº de nós, chaves perigosas e
// números não finitos (ex.: 1e999 no JSON, que o JSON.parse converte
// para Infinity) em qualquer ponto do documento.
function varrerEstrutura(valor, caminho, profundidade, contador) {
  if (++contador.n > LIMITE_NOS) erro(caminho, "tem registos a mais");
  if (profundidade > LIMITE_PROFUNDIDADE) erro(caminho, "está aninhado fundo demais");
  if (typeof valor === "number" && !Number.isFinite(valor)) {
    erro(caminho, "contém um número não finito");
  }
  if (Array.isArray(valor)) {
    valor.forEach((item, i) => varrerEstrutura(item, `${caminho}[${i}]`, profundidade + 1, contador));
  } else if (ehObjetoSimples(valor)) {
    for (const [chave, v] of Object.entries(valor)) {
      if (CHAVES_PERIGOSAS.has(chave)) erro(caminho, `contém a chave proibida "${chave}"`);
      varrerEstrutura(v, `${caminho}.${chave}`, profundidade + 1, contador);
    }
  }
}

// --- Validadores de campo ---------------------------------------------------
// Cada um devolve o valor saneado ou lança com store/campo no caminho.

function texto(caminho, valor, maximo = 200) {
  if (typeof valor !== "string") erro(caminho, "devia ser texto");
  if (valor.length > maximo) erro(caminho, `excede ${maximo} caracteres`);
  return sanearTextoLivre(valor, maximo);
}

function booleano(caminho, valor) {
  if (typeof valor !== "boolean") erro(caminho, "devia ser verdadeiro/falso");
  return valor;
}

function inteiro(caminho, valor, min, max) {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < min || valor > max) {
    erro(caminho, `devia ser um inteiro entre ${min} e ${max}`);
  }
  return valor;
}

function montante(caminho, valor, { min = 0 } = {}) {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor < min || valor > LIMITE_EUR) {
    erro(caminho, `devia ser um montante finito entre ${min} e ${LIMITE_EUR}`);
  }
  return valor;
}

function enumeracao(caminho, valor, opcoes) {
  if (!opcoes.includes(valor)) erro(caminho, `tem um valor não reconhecido`);
  return valor;
}

function dataIso(caminho, valor, { permitirVazio = false } = {}) {
  if (permitirVazio && valor === "") return "";
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    erro(caminho, "devia ser uma data AAAA-MM-DD");
  }
  const [ano, mes, dia] = valor.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    ano < 1900 || ano > 2100 ||
    data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia
  ) {
    erro(caminho, "não é uma data real");
  }
  return valor;
}

function dataHoraIso(caminho, valor) {
  if (typeof valor !== "string" || valor.length > 40 || Number.isNaN(Date.parse(valor))) {
    erro(caminho, "devia ser uma data/hora ISO");
  }
  return valor;
}

function nif(caminho, valor, { permitirVazio = false } = {}) {
  if (permitirVazio && valor === "") return "";
  if (typeof valor !== "string" || !/^\d{9}$/.test(valor)) {
    erro(caminho, "devia ser um NIF de 9 dígitos");
  }
  return valor;
}

const idPessoa = (caminho, valor) => enumeracao(caminho, valor, ["A", "B"]);
const idInteiro = (caminho, valor) => inteiro(caminho, valor, 1, 1_000_000_000);
const anoFiscal = (caminho, valor) => inteiro(caminho, valor, 2020, 2100);

// Aplica um esquema { campo: validador } a um registo: campos fora da
// lista branca são rejeitados; campos em falta ficam em falta (a
// obrigatoriedade é verificada à parte onde interessa).
function aplicarEsquema(caminho, registo, esquema, { camposDescartados = {}, avisos = [] } = {}) {
  if (!ehObjetoSimples(registo)) erro(caminho, "devia ser um objeto");
  const resultado = {};
  for (const [campo, valor] of Object.entries(registo)) {
    if (campo in camposDescartados) {
      avisos.push(camposDescartados[campo]);
      continue;
    }
    const validador = esquema[campo];
    if (!validador) erro(`${caminho}.${campo}`, "não é um campo reconhecido");
    if (valor === undefined) continue;
    resultado[campo] = validador(`${caminho}.${campo}`, valor);
  }
  return resultado;
}

function exigirCampos(caminho, registo, campos) {
  for (const campo of campos) {
    if (!(campo in registo)) erro(`${caminho}.${campo}`, "está em falta");
  }
}

function mapaMontantes(caminho, valor, padraoChave, maximoEntradas = 100) {
  if (!ehObjetoSimples(valor)) erro(caminho, "devia ser um mapa de valores");
  const entradas = Object.entries(valor);
  if (entradas.length > maximoEntradas) erro(caminho, "tem entradas a mais");
  const resultado = {};
  for (const [chave, v] of entradas) {
    if (!padraoChave.test(chave)) erro(caminho, "contém uma chave não reconhecida");
    resultado[chave] = montante(`${caminho}.${chave}`, v);
  }
  return resultado;
}

const CAMPOS_DEDUCOES_NUMERICOS = [
  "saude", "saudeDependentes", "educacao", "educacaoDependentes",
  "educacaoInterior", "educacaoRendaEstudanteDeslocado", "rendasHabitacao",
  "jurosHabitacaoPre2012", "habitacao", "pensoesAlimentos",
  "encargosLaresColaterais", "ppr", "exigenciaFatura",
  "exigenciaFaturaRestauracao", "exigenciaFaturaReparacaoAutomovel",
  "exigenciaFaturaPassesMensais", "exigenciaFaturaOutras",
  "exigenciaFaturaImprensa", "exigenciaFaturaMedicamentosVeterinarios",
  "exigenciaFaturaDesporto", "exigenciaFaturaCultura", "despesasGerais",
  "despesasGeraisDependentes", "duplaTributacao", "maisValias", "donativos",
  "trabalhoDomestico", "pagamentosPorConta", "rendimentoLiberatorioNaoEnglobado",
];
const MAPAS_POR_PESSOA = [
  "saudePorPessoa", "educacaoPorPessoa", "despesasGeraisPorPessoa",
  "exigenciaFaturaRestauracaoPorPessoa", "exigenciaFaturaReparacaoAutomovelPorPessoa",
  "exigenciaFaturaPassesMensaisPorPessoa", "exigenciaFaturaOutrasPorPessoa",
  "exigenciaFaturaImprensaPorPessoa", "exigenciaFaturaMedicamentosVeterinariosPorPessoa",
  "exigenciaFaturaDesportoPorPessoa", "exigenciaFaturaCulturaPorPessoa",
];

const ESQUEMAS = {
  household: {
    id: (c, v) => enumeracao(c, v, ["singleton"]),
    situacao: (c, v) => enumeracao(c, v, ["solteiro", "casal", "divorciado_dependentes"]),
    regimeTributacao: (c, v) => enumeracao(c, v, ["individual", "conjunta", "separada", "comparar_ambos"]),
    regime: (c, v) => enumeracao(c, v, ["individual", "conjunta", "separada"]),
    anoFiscalAtivo: anoFiscal,
    onboardingConcluido: booleano,
    atribuicaoSeparadaId: idPessoa,
    fontesRendimento: (c, v) => {
      if (!Array.isArray(v) || v.length > 3) erro(c, "devia ser uma lista curta");
      const opcoes = ["trabalhoDependente", "recibosVerdes", "capitaisMaisValias"];
      const resultado = v.map((item, i) => enumeracao(`${c}[${i}]`, item, opcoes));
      if (new Set(resultado).size !== resultado.length) erro(c, "tem valores repetidos");
      return resultado;
    },
  },
  pessoas: {
    id: idPessoa,
    nome: (c, v) => texto(c, v, 200),
    nif: (c, v) => nif(c, v, { permitirVazio: true }),
    dataNascimento: (c, v) => dataIso(c, v, { permitirVazio: true }),
    deficiencia: booleano,
    incapacidadeIgualOuSuperior90: booleano,
    atividadeCategoriaB: (c, v) => enumeracao(c, v, [
      "servicosGeral", "tabelaAnexa151", "vendaMercadorias",
      "propriedadeIntelectual", "subsidiosNaoExploracao",
      "subsidiosExploracaoOutros", "alojamentoLocalContencao",
      "servicosEntidadeRelacionada",
    ]),
    despesasComprovadasCategoriaBAnual: montante,
    contribuicoesSegurancaSocialCategoriaBAnual: montante,
    quotizacaoOrdemProfissionalAnual: montante,
    encargosLarAnual: montante,
    irsJovemAnoInicio: (c, v) => (v === null ? null : inteiro(c, v, 2000, 2100)),
    irsJovemAtivo: booleano,
  },
  dependentes: {
    id: idInteiro,
    nome: (c, v) => texto(c, v, 200),
    dataNascimento: (c, v) => dataIso(c, v, { permitirVazio: true }),
    guarda: (c, v) => enumeracao(c, v, ["exclusiva", "partilhada"]),
    residenciaAlternada: booleano,
    incapazTrabalhar: booleano,
    deficiencia: booleano,
    incapacidadeIgualOuSuperior90: booleano,
    emancipado: booleano,
    pensaoAlimentosDeduzida: booleano,
    rendimentoProprioAnual: montante,
    encargosLarAnual: montante,
  },
  ascendentes: {
    id: idInteiro,
    nome: (c, v) => texto(c, v, 200),
    dataNascimento: (c, v) => dataIso(c, v, { permitirVazio: true }),
    deficiencia: booleano,
    comunhaoHabitacao: booleano,
    rendimentoDentroLimite: booleano,
    encargosLarAnual: montante,
  },
  documentos: {
    id: idInteiro,
    pessoaId: idPessoa,
    mes: (c, v) => inteiro(c, v, 1, 12),
    anoFiscal,
    tipo: (c, v) => enumeracao(c, v, ["talao", "recibo_verde", "manual"]),
    status: (c, v) => enumeracao(c, v, ["processado", "erro_parsing", "manual", "pendente", "sem_rendimento"]),
    origem: (c, v) => enumeracao(c, v, ["pdf", "manual", "exemplo"]),
    origemManual: booleano,
    hashFicheiro: (c, v) => {
      if (typeof v !== "string" || !/^[0-9a-f]{64}$/.test(v)) erro(c, "devia ser um hash SHA-256 hexadecimal");
      return v;
    },
    dataUpload: dataHoraIso,
  },
  rubricas: {
    id: idInteiro,
    documentoId: idInteiro,
    descricao: (c, v) => texto(c, v, 200),
    categoria: (c, v) => enumeracao(c, v, ["A", "B", "E", "G"]),
    tipo: (c, v) => enumeracao(c, v, ["abono", "desconto"]),
    valorComRedu: (c, v) => montante(c, v, { min: -LIMITE_EUR }),
    valorSemRedu: (c, v) => montante(c, v, { min: -LIMITE_EUR }),
    codigo: (c, v) => (v === null ? null : texto(c, v, 20)),
    categoriaIRS: booleano,
    categoriaSS: booleano,
    categoriaSindicato: booleano,
    categoriaADSE: booleano,
    categoriaSubsistemaSaude: booleano,
    categoriaClassificada: (c, v) => enumeracao(c, v, ["irs", "ss", "sindicato", "adse", "outros"]),
    origem: (c, v) => enumeracao(c, v, ["real", "projetado", "projetado_ajustado", "manual"]),
    origemDetalhe: (c, v) => texto(c, v, 300),
    intervalo: (c, v) => {
      if (!ehObjetoSimples(v)) erro(c, "devia ser um objeto");
      return {
        min: montante(`${c}.min`, v.min, { min: -LIMITE_EUR }),
        media: montante(`${c}.media`, v.media, { min: -LIMITE_EUR }),
        max: montante(`${c}.max`, v.max, { min: -LIMITE_EUR }),
      };
    },
  },
  ajusteManual: {
    id: idInteiro,
    pessoaId: idPessoa,
    mes: (c, v) => inteiro(c, v, 1, 12),
    anoFiscal,
    componente: (c, v) => enumeracao(c, v, [
      "remuneracao_base", "trabalho_noturno", "trabalho_suplementar",
      "fins_de_semana", "subsidio_ferias", "subsidio_natal", "categoria_b",
    ]),
    valorAjustado: montante,
  },
  deducoesColeta: {
    id: (c, v) => {
      if (typeof v !== "string" || !/^\d{4}:(household|A|B)$/.test(v)) {
        erro(c, "devia ter o formato ano:household/A/B");
      }
      return v;
    },
    anoFiscal,
    pessoaId: (c, v) => enumeracao(c, v, ["household", "A", "B"]),
    educacaoEstudanteDeslocado: booleano,
    participacaoMunicipalPercentagem: (c, v) => {
      if (v === null || v === "") return v;
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 5) {
        erro(c, "devia ser uma percentagem entre 0 e 5");
      }
      return v;
    },
    ...Object.fromEntries(CAMPOS_DEDUCOES_NUMERICOS.map((campo) => [campo, montante])),
    ...Object.fromEntries(
      MAPAS_POR_PESSOA.map((campo) => [
        campo,
        (c, v) => mapaMontantes(c, v, /^[pd]:[A-Za-z0-9_-]{1,20}$/),
      ])
    ),
    pprPorPessoa: (c, v) => mapaMontantes(c, v, /^[A-Za-z0-9_-]{1,40}$/),
    rendimentoManualPorPessoa: (c, v) => {
      if (!ehObjetoSimples(v)) erro(c, "devia ser um mapa por pessoa");
      const resultado = {};
      for (const [chave, valores] of Object.entries(v)) {
        if (!/^(A|B)$/.test(chave) || !ehObjetoSimples(valores)) {
          erro(c, "contém uma entrada não reconhecida");
        }
        resultado[chave] = {
          categoriaA: montante(`${c}.${chave}.categoriaA`, valores.categoriaA ?? 0),
          categoriaB: montante(`${c}.${chave}.categoriaB`, valores.categoriaB ?? 0),
          retencoes: montante(`${c}.${chave}.retencoes`, valores.retencoes ?? 0),
        };
      }
      return resultado;
    },
  },
  declaracao: {
    id: idInteiro,
    anoFiscal,
    regime: (c, v) => enumeracao(c, v, ["individual", "conjunta", "separada"]),
    criadoEm: dataHoraIso,
    atualizadoEm: dataHoraIso,
  },
  simulacaoAnual: {
    declaracaoId: idInteiro,
    anoFiscal,
    calculadoEm: dataHoraIso,
    resultadoValor: (c, v) => montante(c, v, { min: -LIMITE_EUR }),
  },
  modelosEntidade: {
    nif: (c, v) => nif(c, v),
    atualizadoEm: dataHoraIso,
    correcoes: (c, v) => {
      if (!ehObjetoSimples(v)) erro(c, "devia ser um mapa de correções");
      const entradas = Object.entries(v);
      if (entradas.length > 500) erro(c, "tem correções a mais");
      const resultado = {};
      for (const [chave, categoria] of entradas) {
        if (chave.length > 200) erro(c, "tem uma chave demasiado longa");
        resultado[sanearTextoLivre(chave, 200)] = enumeracao(
          `${c}.${chave}`, categoria, ["irs", "ss", "sindicato", "adse", "outros"]
        );
      }
      return resultado;
    },
  },
};

const CHAVE_PRIMARIA = {
  household: "id", pessoas: "id", dependentes: "id", ascendentes: "id",
  documentos: "id", rubricas: "id", ajusteManual: "id",
  deducoesColeta: "id", declaracao: "id", simulacaoAnual: "declaracaoId",
  modelosEntidade: "nif",
};

const CAMPOS_OBRIGATORIOS = {
  household: ["id"],
  pessoas: ["id"],
  dependentes: ["id"],
  ascendentes: ["id"],
  documentos: ["id", "pessoaId", "mes", "anoFiscal", "tipo"],
  rubricas: ["id", "documentoId", "descricao", "categoria", "tipo"],
  ajusteManual: ["id", "pessoaId", "mes", "anoFiscal", "componente", "valorAjustado"],
  deducoesColeta: ["id", "anoFiscal", "pessoaId"],
  declaracao: ["id"],
  simulacaoAnual: ["declaracaoId"],
  modelosEntidade: ["nif", "correcoes"],
};

/**
 * Valida um backup já parseado. Devolve { dump, avisos, resumo } com a
 * cópia saneada pronta a gravar; lança Error com mensagem clara (store e
 * campo) sem tocar em nada quando o ficheiro é inválido.
 */
export function validarBackup(dump, { tamanhoBytes } = {}) {
  if (typeof tamanhoBytes === "number" && tamanhoBytes > LIMITE_BACKUP_BYTES) {
    erro("ficheiro", `excede o limite de ${LIMITE_BACKUP_BYTES / 1024 / 1024} MB para um backup`);
  }
  if (!ehObjetoSimples(dump)) erro("ficheiro", "não é um objeto de backup");
  for (const chave of Object.keys(dump)) {
    if (!["versao", "exportadoEm", "stores"].includes(chave)) {
      erro(chave, "não é um campo reconhecido do backup");
    }
  }
  const versao = inteiro("versao", dump.versao, 1, VERSAO_BACKUP_SUPORTADA);
  const exportadoEm = dump.exportadoEm === undefined ? null : dataHoraIso("exportadoEm", dump.exportadoEm);
  if (!ehObjetoSimples(dump.stores)) erro("stores", "está em falta ou não é um objeto");

  varrerEstrutura(dump, "backup", 0, { n: 0 });

  for (const nome of Object.keys(dump.stores)) {
    if (!STORES_BACKUP.includes(nome)) erro(`stores.${nome}`, "não é uma secção reconhecida");
  }
  // Backups de versões anteriores à criação de ascendentes/modelosEntidade
  // podem não trazer essas stores; nas restantes, a ausência é rejeitada
  // para nunca misturar dados novos com dados antigos em silêncio.
  const opcionaisAntigas = versao < VERSAO_BACKUP_SUPORTADA ? ["ascendentes", "modelosEntidade"] : [];
  const avisos = [];
  const stores = {};
  for (const nome of STORES_BACKUP) {
    const registos = dump.stores[nome];
    if (registos === undefined) {
      if (opcionaisAntigas.includes(nome)) {
        stores[nome] = [];
        continue;
      }
      erro(`stores.${nome}`, "está em falta (o backup tem de estar completo)");
    }
    if (!Array.isArray(registos)) erro(`stores.${nome}`, "devia ser uma lista de registos");
    if (registos.length > TOPES_STORE[nome]) {
      erro(`stores.${nome}`, `tem registos a mais (limite ${TOPES_STORE[nome]})`);
    }
    stores[nome] = registos.map((registo, i) => {
      const caminho = `stores.${nome}[${i}]`;
      const saneado = aplicarEsquema(caminho, registo, ESQUEMAS[nome], {
        avisos,
        camposDescartados: nome === "documentos"
          ? { nomeFicheiroOriginal: "O nome original dos ficheiros não foi importado (privacidade)." }
          : {},
      });
      exigirCampos(caminho, saneado, CAMPOS_OBRIGATORIOS[nome]);
      return saneado;
    });
    // Unicidade da chave primária.
    const chave = CHAVE_PRIMARIA[nome];
    const vistos = new Set();
    for (const registo of stores[nome]) {
      const valor = registo[chave];
      if (vistos.has(valor)) erro(`stores.${nome}`, `tem a chave ${chave} repetida`);
      vistos.add(valor);
    }
  }

  // Integridade referencial.
  const idsPessoas = new Set(stores.pessoas.map((p) => p.id));
  const idsDependentes = new Set(stores.dependentes.map((d) => d.id));
  const idsDocumentos = new Set(stores.documentos.map((d) => d.id));
  const idsDeclaracoes = new Set(stores.declaracao.map((d) => d.id));
  for (const doc of stores.documentos) {
    if (!idsPessoas.has(doc.pessoaId)) erro("stores.documentos", "refere uma pessoa que não existe no backup");
  }
  for (const rubrica of stores.rubricas) {
    if (!idsDocumentos.has(rubrica.documentoId)) erro("stores.rubricas", "refere um documento que não existe no backup");
  }
  for (const ajuste of stores.ajusteManual) {
    if (!idsPessoas.has(ajuste.pessoaId)) erro("stores.ajusteManual", "refere uma pessoa que não existe no backup");
  }
  for (const dc of stores.deducoesColeta) {
    if (dc.id !== `${dc.anoFiscal}:${dc.pessoaId}`) {
      erro("stores.deducoesColeta", "tem um id incoerente com ano/pessoa");
    }
    if (dc.pessoaId !== "household" && !idsPessoas.has(dc.pessoaId)) {
      erro("stores.deducoesColeta", "refere uma pessoa que não existe no backup");
    }
    for (const mapa of MAPAS_POR_PESSOA) {
      for (const chave of Object.keys(dc[mapa] ?? {})) {
        const [prefixo, id] = chave.split(":");
        const existe = prefixo === "p" ? idsPessoas.has(id) : idsDependentes.has(Number(id));
        if (!existe) erro(`stores.deducoesColeta.${mapa}`, "refere uma pessoa/dependente que não existe no backup");
      }
    }
    for (const chave of Object.keys(dc.pprPorPessoa ?? {})) {
      if (chave !== "household" && !idsPessoas.has(chave)) {
        erro("stores.deducoesColeta.pprPorPessoa", "refere uma pessoa que não existe no backup");
      }
    }
  }
  for (const simulacao of stores.simulacaoAnual) {
    if (!idsDeclaracoes.has(simulacao.declaracaoId)) {
      erro("stores.simulacaoAnual", "refere uma declaração que não existe no backup");
    }
  }

  const dumpSaneado = { versao, exportadoEm, stores };
  return { dump: dumpSaneado, avisos: [...new Set(avisos)], resumo: resumirBackup(dumpSaneado) };
}

// Resumo para a vista prévia de importação (contagens e anos, sem valores).
export function resumirBackup(dump) {
  const stores = dump?.stores ?? {};
  const anos = new Set();
  for (const d of stores.documentos ?? []) anos.add(d.anoFiscal);
  for (const a of stores.ajusteManual ?? []) anos.add(a.anoFiscal);
  for (const dc of stores.deducoesColeta ?? []) anos.add(dc.anoFiscal);
  return {
    versao: dump?.versao ?? null,
    exportadoEm: dump?.exportadoEm ?? null,
    pessoas: (stores.pessoas ?? []).length,
    dependentes: (stores.dependentes ?? []).length,
    ascendentes: (stores.ascendentes ?? []).length,
    documentos: (stores.documentos ?? []).length,
    rubricas: (stores.rubricas ?? []).length,
    anosFiscais: [...anos].sort((a, b) => a - b),
    modelosEntidade: (stores.modelosEntidade ?? []).length,
  };
}

// Parse + validação a partir do texto do ficheiro, com limite de tamanho
// verificado antes do JSON.parse.
export function validarTextoBackup(texto) {
  if (typeof texto !== "string") erro("ficheiro", "não foi possível ler o conteúdo");
  const tamanhoBytes = new TextEncoder().encode(texto).byteLength;
  if (tamanhoBytes > LIMITE_BACKUP_BYTES) {
    erro("ficheiro", `excede o limite de ${LIMITE_BACKUP_BYTES / 1024 / 1024} MB para um backup`);
  }
  let dump;
  try {
    dump = JSON.parse(texto);
  } catch {
    erro("ficheiro", "não é JSON válido");
  }
  return validarBackup(dump, { tamanhoBytes });
}
