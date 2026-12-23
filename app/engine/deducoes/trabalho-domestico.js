// Trabalho doméstico (art.º 78.º-H CIRS): 5%, teto 200 €/agregado
// (metade em separada), dentro do limite global.
import { round2 } from "../numero.js";
const clamp = (v, l) => round2(Math.min(Math.max(v, 0), l));
export function calcularTrabalhoDomestico({ deducoesColeta, limites, regime }) {
  if (!limites.trabalhoDomestico) return { valor: 0, teto: null, referenciaLegal: "art.º 78.º-H CIRS" };
  const fator = regime === "separada" ? 0.5 : 1;
  const teto = limites.trabalhoDomestico.limite * fator;
  const valor = clamp((deducoesColeta.trabalhoDomestico || 0) * fator * limites.trabalhoDomestico.percentagem, teto);
  return { valor, teto, referenciaLegal: "art.º 78.º-H CIRS" };
}
