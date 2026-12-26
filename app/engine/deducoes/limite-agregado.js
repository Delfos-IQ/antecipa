// Limite global às deduções (art.º 78.º n.º 7 CIRS): sem limite até ao
// limite do 1.º escalão (rendimento coletável por divisor); entre esse
// limite e 80.000 € decresce linearmente de 2.500 € para 1.000 €;
// acima, 1.000 €. Com 3+ dependentes, +5% por dependente.
// PRESSUPOSTO (separada): metade do limite do agregado por declaração,
// por leitura literal da regra de metade dos limites do agregado —
// sem confirmação oficial expressa localizada.
import { round2 } from "../numero.js";
export function calcularLimiteAgregadoDeducoes({ rendimentoPorQuociente, numDependentes, tabela, regime }) {
  const config = tabela.limitesDeducoes?.limiteAgregado;
  if (!config || rendimentoPorQuociente == null) return null;
  const primeiroLimite = tabela.escaloes[0].limite;
  const limiar = tabela.taxaSolidariedade?.[0]?.desde ?? 80000;
  let limite;
  if (rendimentoPorQuociente <= primeiroLimite) limite = Infinity;
  else if (rendimentoPorQuociente >= limiar) limite = config.minimo;
  else limite = config.minimo + (config.maximo - config.minimo) * (limiar - rendimentoPorQuociente) / (limiar - primeiroLimite);
  if (limite !== Infinity && numDependentes >= config.numDependentesParaMajoracao) {
    limite *= 1 + config.majoracaoPorDependentePercentagem * numDependentes;
  }
  if (regime === "separada" && limite !== Infinity) limite /= 2;
  return limite === Infinity ? Infinity : round2(limite);
}
