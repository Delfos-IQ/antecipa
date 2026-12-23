// Educação (art.º 78.º-D CIRS): 30%, teto 800 €/agregado (metade em
// separada). Majorações (auditoria P0): estudante deslocado — renda
// conta como despesa de educação, componente da renda até 400 € de
// dedução e teto 1.100 €; despesas no interior/regiões autónomas
// +10 p.p. sobre essas despesas, teto 1.000 €. Se ambas se aplicarem,
// usa-se o teto maior (1.100 €) sem acumular tetos — pressuposto
// documentado por falta de confirmação oficial da acumulação.
import { round2, baseMapaPorRegime } from "../numero.js";
const clamp = (v, l) => round2(Math.min(Math.max(v, 0), l));
export function calcularDeducaoEducacao({ deducoesColeta, limites, regime, pessoaPropriaId }) {
  const fator = regime === "separada" ? 0.5 : 1;
  const legado = regime === "separada"
    ? ((deducoesColeta.educacao || 0) + (deducoesColeta.educacaoDependentes || 0)) / 2
    : (deducoesColeta.educacao || 0) + (deducoesColeta.educacaoDependentes || 0);
  const base = legado + baseMapaPorRegime(deducoesColeta.educacaoPorPessoa, { regime, pessoaPropriaId });
  const cfg = limites.educacao;
  let valor = base * cfg.percentagem;
  let teto = cfg.limite * fator;
  const despesaInterior = (deducoesColeta.educacaoInterior || 0) * fator;
  if (despesaInterior > 0) {
    valor += despesaInterior * (cfg.majoracaoInteriorPontosPercentuais ?? 0.1);
    teto = Math.max(teto, (cfg.limiteInterior ?? 1000) * fator);
  }
  if (deducoesColeta.educacaoEstudanteDeslocado) {
    const renda = (deducoesColeta.educacaoRendaEstudanteDeslocado || 0) * fator;
    valor += Math.min(renda * cfg.percentagem, (cfg.limiteComponenteRendaDeslocado ?? 400) * fator);
    teto = Math.max(teto, (cfg.limiteEstudanteDeslocado ?? 1100) * fator);
  }
  return { valor: clamp(valor, teto), teto: round2(teto), referenciaLegal: "art.º 78.º-D CIRS" };
}
