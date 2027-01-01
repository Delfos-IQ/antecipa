// Deficiência (art.º 87.º CIRS): fora do limite global. Dependente em
// residência alternada/guarda partilhada: metade (pressuposto mantido).
import { round2, sum } from "../numero.js";
export function calcularDeducaoDeficiencia({ pessoas = [], dependentes = [], limites }) {
  const config = limites.deficiencia;
  if (!config) return { total: 0, referenciaLegal: "art.º 87.º CIRS" };
  const titulares = sum(pessoas, (p) => {
    if (!p?.deficiencia) return 0;
    return config.sujeitoPassivo + (p.incapacidadeIgualOuSuperior90 ? config.despesaAcompanhamentoIncapacidade90 : 0);
  });
  const deps = sum(dependentes, (d) => {
    if (!d?.deficiencia) return 0;
    let v = config.dependenteOuAscendente + (d.incapacidadeIgualOuSuperior90 ? config.despesaAcompanhamentoIncapacidade90 : 0);
    if (d.residenciaAlternada || d.guarda === "partilhada") v /= 2;
    if (d.repartidoEntreConjuges) v /= 2;
    return v;
  });
  return { total: round2(titulares + deps), referenciaLegal: "art.º 87.º CIRS" };
}
