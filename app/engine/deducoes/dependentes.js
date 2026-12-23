// engine/deducoes/dependentes.js
// Dedução por dependente (art.º 78.º-A CIRS), corrigida na auditoria
// P0: 600 € base; 726 € para dependente com idade ≤3 a 31/12 quando é
// o primeiro na ordenação por idade; 900 € para o segundo e seguintes
// com idade ≤6. Os suplementos (+126/+300) não são cumulativos e a
// atribuição ordena por idade crescente, pelo que o resultado não
// depende da ordem de registo. Residência alternada (ou o campo
// legado guarda="partilhada") reduz a dedução a metade.

import { round2, sum } from "../numero.js";
import { idadeNoAno } from "../idade.js";

export function valorDeducaoPorDependente(dependente, posicao, anoFiscal, limites) {
  const idade = idadeNoAno(dependente?.dataNascimento, anoFiscal);
  let valor;
  if (posicao === 0) {
    valor = idade !== null && idade <= 3 ? limites.dependentes.primeiroComMajoracaoAte3Anos : limites.dependentes.primeiro;
  } else {
    valor = idade !== null && idade <= 6 ? limites.dependentes.segundoEmDianteAte6Anos : limites.dependentes.primeiro;
  }
  const metade = dependente?.residenciaAlternada || dependente?.guarda === "partilhada";
  return metade ? round2(valor / 2) : valor;
}

// Valores por dependente (mesma ordem da lista recebida), com a
// atribuição feita por idade crescente.
export function valoresDeducaoDependentes(dependentes = [], anoFiscal, limites) {
  const ordenados = dependentes
    .map((d, i) => ({ d, i, idade: idadeNoAno(d?.dataNascimento, anoFiscal) ?? 999 }))
    .sort((a, b) => a.idade - b.idade || a.i - b.i);
  const valores = new Array(dependentes.length).fill(0);
  ordenados.forEach(({ d, i }, posicao) => {
    valores[i] = valorDeducaoPorDependente(d, posicao, anoFiscal, limites);
  });
  return valores;
}

export function calcularDeducaoDependentes({ dependentes = [], anoFiscal, limites }) {
  const valores = valoresDeducaoDependentes(dependentes, anoFiscal, limites);
  return { total: round2(sum(valores)), valores, referenciaLegal: "art.º 78.º-A CIRS" };
}
