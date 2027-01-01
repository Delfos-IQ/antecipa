// integracoes/atlascore.js
// Conector opcional com o motor pessoal AtlasCore (fora desta app, no
// computador do utilizador). Desativado por omissão: sem URL e chave
// configurados em Perfil > AtlasCore, nada daqui corre e a app continua
// 100% local, como sempre. Mesmo ativado, nunca envia nome, NIF, NISS
// nem o ficheiro original — só os agregados (bruto, líquido, retenções)
// e o mês/titular (D/V, mapeado localmente, nunca o nome).

const PROFILE_VERSION = "1.0.0";
const CATEGORIAS_DESCONTO_CONHECIDAS = ["irs", "ss", "adse", "sindicato", "outros"];

function arredondar(v) {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function somaPorCategoria(rubricas, categoria) {
  return arredondar(
    rubricas
      .filter((r) => r.tipo === "desconto" && (r.categoriaClassificada ?? "outros") === categoria)
      .reduce((acc, r) => acc + (Number(r.valorComRedu) || 0), 0),
  );
}

function somaAbonos(rubricas) {
  return arredondar(rubricas.filter((r) => r.tipo === "abono").reduce((acc, r) => acc + (Number(r.valorComRedu) || 0), 0));
}

function mesParaPeriodo(mes, anoFiscal) {
  return `${anoFiscal}-${String(mes).padStart(2, "0")}`;
}

/**
 * Calcula o hash (sha256, hex) que identifica este recibo para o motor,
 * a partir só dos valores agregados — nunca do ficheiro original nem de
 * dados pessoais. Reenviar o mesmo mês/titular/valores dá sempre o mesmo
 * hash, para o motor nunca duplicar.
 */
export async function calcularDocHash({ subject, paymentMonth, gross, net, withheld }) {
  const base = [subject, paymentMonth, gross, net, withheld.irs, withheld.ss, withheld.adse].join("|");
  const bytes = new TextEncoder().encode(base);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Constrói o recurso IncomeStatement (ver AtlasCore/contracts/schemas) a
 * partir de um documento tipo "talao" e das suas rubricas já
 * classificadas. Devolve null se não houver rendimento a reportar (ex.:
 * mês sem talão, ou tipo diferente de "talao").
 */
export async function construirIncomeStatement({ documento, rubricas, subject, appVersion }) {
  if (documento?.tipo !== "talao" || documento?.status === "sem_rendimento") return null;
  if (!rubricas?.length) return null;

  const gross = somaAbonos(rubricas);
  const withheld = {
    irs: somaPorCategoria(rubricas, "irs"),
    ss: somaPorCategoria(rubricas, "ss"),
    adse: somaPorCategoria(rubricas, "adse"),
  };
  const descontosTotais = CATEGORIAS_DESCONTO_CONHECIDAS.reduce((acc, cat) => acc + somaPorCategoria(rubricas, cat), 0);
  const net = arredondar(gross - descontosTotais);
  const paymentMonth = mesParaPeriodo(documento.mes, documento.anoFiscal);

  const lines = rubricas.map((r) => ({
    code: r.tipo === "abono" ? "ABONO" : (r.categoriaClassificada ?? "outros").toUpperCase(),
    label: String(r.descricao ?? "").slice(0, 200),
    amount: arredondar(r.tipo === "desconto" ? -(Number(r.valorComRedu) || 0) : Number(r.valorComRedu) || 0),
  }));

  const docHash = await calcularDocHash({ subject, paymentMonth, gross, net, withheld });

  return {
    resourceType: "IncomeStatement",
    id: `is-${paymentMonth}-${subject.toLowerCase()}`,
    meta: {
      versionId: "1",
      lastUpdated: new Date().toISOString(),
      source: { app: "antecipa", version: appVersion },
      profile: PROFILE_VERSION,
    },
    subject,
    paymentMonth,
    gross,
    net,
    withheld,
    lines,
    docHash,
  };
}

async function postJson(url, key, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const texto = await response.text().catch(() => "");
    throw new Error(`AtlasCore respondeu ${response.status}${texto ? `: ${texto}` : ""}`);
  }
  return response.json();
}

/**
 * Envia um documento "talao" para o AtlasCore, se o conector estiver
 * ativado em Ajustes e o titular do documento estiver mapeado para D/V.
 * Nunca lança: falhas de rede ou de configuração só ficam na consola,
 * porque isto corre em segundo plano depois de guardar o documento — o
 * utilizador já viu o documento guardado com sucesso localmente.
 */
export async function enviarReciboSeAtivo({ household, documento, rubricas, appVersion }) {
  const config = household?.atlasCore;
  if (!config?.ativo || !config?.url || !config?.chave) return { enviado: false, motivo: "desativado" };

  const subject = config.mapaSujeitos?.[documento.pessoaId];
  if (subject !== "D" && subject !== "V") return { enviado: false, motivo: "titular_nao_mapeado" };

  try {
    const resource = await construirIncomeStatement({ documento, rubricas, subject, appVersion });
    if (!resource) return { enviado: false, motivo: "sem_rendimento_a_reportar" };
    const resultado = await postJson(`${config.url.replace(/\/$/, "")}/IncomeStatement`, config.chave, resource);
    return { enviado: true, criado: resultado?.created !== false };
  } catch (erro) {
    console.warn("[AtlasCore] Não foi possível sincronizar este recibo:", erro);
    return { enviado: false, motivo: "erro", erro: String(erro?.message ?? erro) };
  }
}
