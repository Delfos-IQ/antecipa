// Exigência de fatura (art.º 78.º-F CIRS): teto comum 250 €/agregado
// (metade em separada). Taxas sobre o IVA suportado: 15% setores
// gerais; 100% transportes públicos e assinaturas de imprensa; 35%
// medicamentos veterinários; 30% desporto/ginásios; 15% setores
// culturais apenas quando a tabela do ano o prevê (2026).
import { round2, baseMapaPorRegime } from "../numero.js";
const clamp = (v, l) => round2(Math.min(Math.max(v, 0), l));
export function calcularExigenciaFatura({ deducoesColeta, limites, regime, pessoaPropriaId }) {
  const cfg = limites.exigenciaFatura;
  const fator = regime === "separada" ? 0.5 : 1;
  const baseDe = (campo, mapa) =>
    (deducoesColeta[campo] || 0) * fator + baseMapaPorRegime(deducoesColeta[mapa], { regime, pessoaPropriaId });
  let calculado =
    (baseDe("exigenciaFaturaRestauracao", "exigenciaFaturaRestauracaoPorPessoa")
      + baseDe("exigenciaFaturaReparacaoAutomovel", "exigenciaFaturaReparacaoAutomovelPorPessoa")
      + baseDe("exigenciaFaturaOutras", "exigenciaFaturaOutrasPorPessoa")) * (cfg.percentagem ?? 0.15)
    + baseDe("exigenciaFaturaPassesMensais", "exigenciaFaturaPassesMensaisPorPessoa") * (cfg.percentagemTransportesPublicos ?? 1)
    + baseDe("exigenciaFaturaImprensa", "exigenciaFaturaImprensaPorPessoa") * (cfg.percentagemImprensa ?? 1)
    + baseDe("exigenciaFaturaMedicamentosVeterinarios", "exigenciaFaturaMedicamentosVeterinariosPorPessoa") * (cfg.percentagemMedicamentosVeterinarios ?? 0.35)
    + baseDe("exigenciaFaturaDesporto", "exigenciaFaturaDesportoPorPessoa") * (cfg.percentagemDesporto ?? 0.3);
  if (cfg.setoresCulturaisAplicavel) {
    calculado += baseDe("exigenciaFaturaCultura", "exigenciaFaturaCulturaPorPessoa") * (cfg.percentagemSetoresCulturais ?? 0.15);
  }
  const legado = (deducoesColeta.exigenciaFatura || 0) * fator;
  const teto = cfg.limite * fator;
  return { valor: clamp(calculado + legado, teto), teto, referenciaLegal: "art.º 78.º-F CIRS" };
}
