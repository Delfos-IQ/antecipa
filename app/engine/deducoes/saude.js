// Saúde (art.º 78.º-C CIRS): 15%, teto do agregado; metade em
// tributação separada, com base própria a 100% e dos dependentes a 50%.
import { round2, baseMapaPorRegime } from "../numero.js";
const clamp = (v, l) => round2(Math.min(Math.max(v, 0), l));
export function calcularDeducaoSaude({ deducoesColeta, limites, regime, pessoaPropriaId }) {
  const fator = regime === "separada" ? 0.5 : 1;
  const legado = regime === "separada"
    ? ((deducoesColeta.saude || 0) + (deducoesColeta.saudeDependentes || 0)) / 2
    : (deducoesColeta.saude || 0) + (deducoesColeta.saudeDependentes || 0);
  const base = legado + baseMapaPorRegime(deducoesColeta.saudePorPessoa, { regime, pessoaPropriaId });
  const teto = limites.saude.limite * fator;
  return { valor: clamp(base * limites.saude.percentagem, teto), teto, referenciaLegal: "art.º 78.º-C CIRS" };
}
