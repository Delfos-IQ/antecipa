// Despesas gerais e familiares (art.º 78.º-B CIRS): 35% até 250 € por
// titular (500 € conjunta); família monoparental 45% até 335 €. Em
// separada: despesas próprias a 100% e dos dependentes a 50% da base.
import { round2, baseMapaPorRegime, clampEur, eur } from "../numero.js";
const clamp = clampEur;
export function calcularDespesasGerais({ deducoesColeta, limites, regime, monoparental, pessoaPropriaId }) {
  const cfg = limites.despesasGeraisFamiliares;
  let base;
  if (regime === "separada") {
    base = eur(deducoesColeta.despesasGerais) / 2
      + eur(deducoesColeta.despesasGeraisDependentes) / 2
      + baseMapaPorRegime(deducoesColeta.despesasGeraisPorPessoa, { regime, pessoaPropriaId });
  } else {
    base = eur(deducoesColeta.despesasGerais)
      + eur(deducoesColeta.despesasGeraisDependentes)
      + baseMapaPorRegime(deducoesColeta.despesasGeraisPorPessoa, { regime, pessoaPropriaId });
  }
  let percentagem = cfg.percentagem;
  let teto = regime === "conjunta" ? cfg.limiteCasal : cfg.limiteSolteiro;
  if (monoparental) {
    percentagem = cfg.percentagemMonoparental ?? 0.45;
    teto = cfg.limiteMonoparental ?? 335;
  }
  return { valor: clamp(base * percentagem, teto), teto, referenciaLegal: "art.º 78.º-B CIRS" };
}
