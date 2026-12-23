// Saúde (art.º 78.º-C CIRS): 15%, teto do agregado; metade em
// tributação separada, com base própria a 100% e dos dependentes a 50%.
import { round2, baseMapaPorRegime, clampEur, eur } from "../numero.js";
const clamp = clampEur;
export function calcularDeducaoSaude({ deducoesColeta, limites, regime, pessoaPropriaId }) {
  const fator = regime === "separada" ? 0.5 : 1;
  const legado = regime === "separada"
    ? (eur(deducoesColeta.saude) + eur(deducoesColeta.saudeDependentes)) / 2
    : eur(deducoesColeta.saude) + eur(deducoesColeta.saudeDependentes);
  const base = legado + baseMapaPorRegime(deducoesColeta.saudePorPessoa, { regime, pessoaPropriaId });
  const teto = limites.saude.limite * fator;
  return { valor: clamp(base * limites.saude.percentagem, teto), teto, referenciaLegal: "art.º 78.º-C CIRS" };
}
