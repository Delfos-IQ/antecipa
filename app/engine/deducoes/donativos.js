// Donativos/mecenato (art.º 63.º EBF): 25%, até 15% da coleta. É um
// benefício fiscal: entra no limite global do art.º 78.º n.º 7.
import { round2 } from "../numero.js";
const clamp = (v, l) => round2(Math.min(Math.max(v, 0), l));
export function calcularDonativos({ deducoesColeta, limites, coletaTotal, regime }) {
  if (!limites.donativos) return { valor: 0, teto: null, referenciaLegal: "art.º 63.º EBF" };
  const fator = regime === "separada" ? 0.5 : 1;
  const teto = round2((coletaTotal || 0) * limites.donativos.limitePercentagemColeta);
  const valor = clamp((deducoesColeta.donativos || 0) * fator * limites.donativos.percentagem, teto);
  return { valor, teto, referenciaLegal: "art.º 63.º EBF" };
}
