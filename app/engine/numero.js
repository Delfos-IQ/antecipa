// engine/numero.js
// Helpers numéricos e fronteira de validação do motor. Todo o valor que
// entra no cálculo a partir de dados guardados/importados passa por aqui:
// tipos errados, NaN/Infinity, negativos onde não procedem e valores
// absurdos nunca produzem um resultado silenciosamente inválido — são
// saneados e registados em `avisos` para a UI os mostrar.

export const LIMITE_EUR = 10_000_000;

// Número finito estrito: só aceita `typeof number`. Strings numéricas são
// rejeitadas (null) em vez de coagidas em silêncio — quem guarda dados
// deve guardar números.
export function numeroFinito(valor) {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

function registarAviso(avisos, campo, detalhe) {
  if (!avisos) return;
  const mensagem = campo
    ? `Valor inválido em ${campo} (${detalhe}): foi ignorado/ajustado no cálculo. Confirme o valor introduzido.`
    : `Valor inválido (${detalhe}): foi ignorado/ajustado no cálculo.`;
  if (!avisos.includes(mensagem)) avisos.push(mensagem);
}

/**
 * Sanea um montante em euros.
 * - null/undefined (ausência) → 0, sem aviso.
 * - tipo errado / NaN / Infinity → 0, com aviso.
 * - fora de [min, max] → limitado ao intervalo, com aviso.
 */
export function eur(valor, { min = 0, max = LIMITE_EUR, avisos = null, campo = null } = {}) {
  if (valor === null || valor === undefined) return 0;
  const n = numeroFinito(valor);
  if (n === null) {
    registarAviso(avisos, campo, "não é um número finito");
    return 0;
  }
  if (n < min) {
    registarAviso(avisos, campo, "negativo onde não é admitido");
    return min;
  }
  if (n > max) {
    registarAviso(avisos, campo, "acima do limite de sanidade");
    return max;
  }
  return n;
}

// Inteiro dentro de um intervalo; inválido → null (com aviso se houver).
export function inteiroEntre(valor, min, max, { avisos = null, campo = null } = {}) {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < min || valor > max) {
    registarAviso(avisos, campo, "inteiro fora do intervalo esperado");
    return null;
  }
  return valor;
}

export const round2 = (n) => {
  const v = numeroFinito(n);
  return v === null ? 0 : Math.round((v + Number.EPSILON) * 100) / 100;
};

// Soma saneando cada parcela: uma parcela inválida conta 0 em vez de
// propagar NaN/Infinity para o total.
export const sum = (arr, fn) =>
  (Array.isArray(arr) ? arr : []).reduce((acc, x, i) => {
    const parcela = fn ? fn(x, i) : x;
    const v = numeroFinito(parcela);
    return acc + (v === null ? 0 : v);
  }, 0);

// Teto/floor seguro para deduções: base e teto inválidos contam 0.
export const clampEur = (valor, teto) => {
  const v = numeroFinito(valor) ?? 0;
  const t = numeroFinito(teto) ?? 0;
  return round2(Math.min(Math.max(v, 0), Math.max(t, 0)));
};

// Soma os valores de um mapa pessoaId→valor (ex.: deducoesColeta.saudePorPessoa).
// Chaves no formato "p:<id>"/"d:<id>" distinguem titulares de dependentes,
// cujos ids vêm de stores distintas e podem colidir. Valores negativos ou
// não numéricos contam 0 (a fronteira em calculo-irs.js regista o aviso).
export const somaMapa = (mapa) =>
  mapa && typeof mapa === "object" && !Array.isArray(mapa)
    ? Object.values(mapa).reduce((acc, v) => acc + eur(v), 0)
    : 0;

// Base de despesas por pessoa ponderada pelo regime: conjunta/individual
// somam tudo; separada conta 100% das despesas do próprio titular
// (chave "p:<id>") e 50% das dos dependentes ("d:<id>"), excluindo as do
// outro titular — evita duplicar bases/tetos entre as duas declarações.
export function baseMapaPorRegime(mapa, { regime, pessoaPropriaId } = {}) {
  if (!mapa || typeof mapa !== "object" || Array.isArray(mapa)) return 0;
  let total = 0;
  for (const [chave, valor] of Object.entries(mapa)) {
    const v = eur(valor);
    if (regime !== "separada") total += v;
    else if (chave === `p:${pessoaPropriaId}`) total += v;
    else if (chave.startsWith("d:")) total += v / 2;
  }
  return total;
}
