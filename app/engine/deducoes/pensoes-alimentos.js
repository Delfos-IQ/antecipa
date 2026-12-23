// Pensões de alimentos (art.º 83.º-A CIRS): 20% dos montantes pagos
// por sentença judicial ou acordo homologado, sem teto próprio, dentro
// do limite global. O beneficiário não pode integrar o agregado nem
// gerar outras deduções para o mesmo sujeito passivo.
import { round2 } from "../numero.js";
export function calcularPensoesAlimentos({ deducoesColeta, limites, regime }) {
  const fator = regime === "separada" ? 0.5 : 1;
  const base = (deducoesColeta.pensoesAlimentos || 0) * fator;
  const percentagem = limites.pensoesAlimentos?.percentagem ?? 0.2;
  return { valor: round2(Math.max(base, 0) * percentagem), referenciaLegal: "art.º 83.º-A CIRS" };
}
