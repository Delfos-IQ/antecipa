// Exigência de fatura (art.º 78.º-F CIRS): teto comum 250 €/agregado
// (metade em separada). Taxas sobre o IVA suportado: 15% setores
// gerais; 100% transportes públicos e assinaturas de imprensa; 35%
// medicamentos veterinários; 30% desporto/ginásios; 15% setores
// culturais apenas quando a tabela do ano o prevê (2026).
import { baseMapaPorRegime, clampEur, eur } from "../numero.js";
const clamp = clampEur;
// O utilizador introduz a despesa com IVA; a dedução incide sobre o IVA.
// Estimativa pela taxa habitual de cada setor no continente (uma fatura
// pode misturar taxas, ex.: bebidas alcoólicas num restaurante).
const TAXAS_IVA = {
  restauracao: 0.13, reparacao: 0.23, outras: 0.23, passes: 0.06,
  imprensa: 0.06, veterinarios: 0.06, desporto: 0.23, cultura: 0.06,
};
const ivaContido = (despesa, taxa) => (despesa * taxa) / (1 + taxa);
export function calcularExigenciaFatura({ deducoesColeta, limites, regime, pessoaPropriaId }) {
  const cfg = limites.exigenciaFatura;
  const fator = regime === "separada" ? 0.5 : 1;
  const baseDe = (campo, mapa) =>
    eur(deducoesColeta[campo]) * fator + baseMapaPorRegime(deducoesColeta[mapa], { regime, pessoaPropriaId });
  const iva = (nome, taxa) => ivaContido(baseDe(`exigenciaFatura${nome}`, `exigenciaFatura${nome}PorPessoa`), TAXAS_IVA[taxa]);
  let calculado =
    (iva("Restauracao", "restauracao") + iva("ReparacaoAutomovel", "reparacao") + iva("Outras", "outras")) * (cfg.percentagem ?? 0.15)
    + iva("PassesMensais", "passes") * (cfg.percentagemTransportesPublicos ?? 1)
    + iva("Imprensa", "imprensa") * (cfg.percentagemImprensa ?? 1)
    + iva("MedicamentosVeterinarios", "veterinarios") * (cfg.percentagemMedicamentosVeterinarios ?? 0.35)
    + iva("Desporto", "desporto") * (cfg.percentagemDesporto ?? 0.3);
  if (cfg.setoresCulturaisAplicavel) {
    calculado += iva("Cultura", "cultura") * (cfg.percentagemSetoresCulturais ?? 0.15);
  }
  const legado = eur(deducoesColeta.exigenciaFatura) * fator;
  const teto = cfg.limite * fator;
  return { valor: clamp(calculado + legado, teto), teto, referenciaLegal: "art.º 78.º-F CIRS" };
}
