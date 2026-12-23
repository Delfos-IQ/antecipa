// Habitação (art.º 78.º-E CIRS), corrigido na auditoria P0: rendas e
// juros de empréstimo (contratos até 31/12/2011) NÃO são cumulativos —
// aplica-se a maior dedução elegível das duas.
// Rendas: 15%, teto geral da tabela (900 € em 2026) e teto reforçado
// para baixos rendimentos (1.050 € em 2026). A fórmula transitória
// intermédia não foi confirmada em fonte oficial: assume-se descida
// linear do teto reforçado (no limite do 1.º escalão) até
// (teto geral − 150 €) aos 30.000 € de rendimento coletável por
// divisor, nunca abaixo do teto geral. PRESSUPOSTO documentado.
// Juros: 15%, teto 296 €, reforçado 450 € com descida linear entre o
// limite do 1.º escalão e 30.000 €.
import { round2 } from "../numero.js";
const clamp = (v, l) => round2(Math.min(Math.max(v, 0), l));

export function tetoRendas(limites, tabela, rendimentoPorDivisor) {
  const cfg = limites.encargosHabitacao;
  const geral = cfg.limite;
  const reforcado = cfg.limiteRendasReforcado ?? geral;
  if (rendimentoPorDivisor == null) return geral;
  const primeiro = tabela.escaloes[0].limite;
  if (rendimentoPorDivisor <= primeiro) return reforcado;
  if (rendimentoPorDivisor >= 30000) return geral;
  const linear = reforcado - (reforcado - (geral - 150)) * (rendimentoPorDivisor - primeiro) / (30000 - primeiro);
  return round2(Math.min(reforcado, Math.max(geral, linear)));
}

export function tetoJuros(limites, tabela, rendimentoPorDivisor) {
  const cfg = limites.encargosHabitacao;
  const geral = cfg.limiteJuros ?? 296;
  const reforcado = cfg.limiteJurosReforcado ?? 450;
  if (rendimentoPorDivisor == null) return geral;
  const primeiro = tabela.escaloes[0].limite;
  if (rendimentoPorDivisor <= primeiro) return reforcado;
  if (rendimentoPorDivisor >= 30000) return geral;
  return round2(geral + (reforcado - geral) * (30000 - rendimentoPorDivisor) / (30000 - primeiro));
}

export function calcularDeducaoHabitacao({ deducoesColeta, limites, tabela, rendimentoPorDivisor, regime }) {
  const fator = regime === "separada" ? 0.5 : 1;
  // Campo legado `habitacao` (renda ou juros, sem distinguir): tratado
  // como rendas, por ser o caso mais comum — a UI nova separa os dois.
  const baseRendas = ((deducoesColeta.rendasHabitacao || 0) + (deducoesColeta.habitacao || 0)) * fator;
  const baseJuros = (deducoesColeta.jurosHabitacaoPre2012 || 0) * fator;
  const tRendas = tetoRendas(limites, tabela, rendimentoPorDivisor) * fator;
  const tJuros = tetoJuros(limites, tabela, rendimentoPorDivisor) * fator;
  const dedRendas = clamp(baseRendas * limites.encargosHabitacao.percentagem, tRendas);
  const dedJuros = clamp(baseJuros * limites.encargosHabitacao.percentagem, tJuros);
  const usaJuros = dedJuros > dedRendas;
  return {
    valor: usaJuros ? dedJuros : dedRendas,
    teto: round2(usaJuros ? tJuros : tRendas),
    componente: usaJuros ? "juros" : "rendas",
    deducaoRendas: dedRendas,
    deducaoJuros: dedJuros,
    referenciaLegal: "art.º 78.º-E CIRS",
  };
}
