// engine/deducoes/ascendentes.js
// Dedução por ascendente elegível (art.º 78.º-A CIRS): 635 € se for o
// único ascendente elegível, 525 € cada se forem dois ou mais. O extra
// de deficiência do ascendente soma-se aqui (art.º 87.º).

import { round2, sum } from "../numero.js";

export function valorDeducaoAscendente(ascendente, totalAscendentes, limites) {
  const config = limites.ascendentes;
  if (!config) return 0;
  const base = totalAscendentes === 1 ? config.unicoAscendente : config.primeiro;
  const extraDeficiencia = ascendente?.deficiencia ? (limites.deficiencia?.dependenteOuAscendente ?? 0) : 0;
  return round2(base + extraDeficiencia);
}

export function calcularDeducaoAscendentes({ ascendentes = [], limites }) {
  const total = round2(sum(ascendentes, (a) => valorDeducaoAscendente(a, ascendentes.length, limites)));
  return { total, referenciaLegal: "art.º 78.º-A CIRS" };
}
