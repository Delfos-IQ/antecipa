// Encargos com lares/apoio domiciliário (art.º 84.º CIRS): 25% das
// despesas, teto de 403,75 € POR AGREGADO (metade em separada), dentro
// do limite global do art.º 78.º n.º 7. Beneficiários: titulares,
// dependentes, ascendentes e colaterais até ao 3.º grau (campo do
// agregado `encargosLaresColaterais`).
import { round2, sum, eur } from "../numero.js";

// Pré-visualização por beneficiário no Perfil (sem teto do agregado).
export function valorDeducaoLares(encargosLarAnual, limites) {
  const config = limites.lares;
  if (!config || eur(encargosLarAnual) <= 0) return 0;
  return round2(Math.min(eur(encargosLarAnual) * config.percentagem, config.limiteAgregado ?? 403.75));
}

export function calcularDeducaoLares({ pessoas = [], dependentes = [], ascendentes = [], deducoesColeta = {}, limites, regime }) {
  const config = limites.lares;
  if (!config) return { total: 0, referenciaLegal: "art.º 84.º CIRS" };
  const fator = regime === "separada" ? 0.5 : 1;
  const encargosTitulares = sum(pessoas, (p) => eur(p?.encargosLarAnual));
  const encargosDependentes = sum(dependentes, (d) => eur(d?.encargosLarAnual));
  const encargosAscendentes = sum(ascendentes, (a) => eur(a?.encargosLarAnual));
  const encargosColaterais = eur(deducoesColeta.encargosLaresColaterais);
  const base = (encargosTitulares + encargosDependentes + encargosAscendentes + encargosColaterais) * fator;
  const teto = (config.limiteAgregado ?? 403.75) * fator;
  const total = round2(Math.min(base * config.percentagem, teto));
  return {
    total,
    teto: round2(teto),
    baseEncargos: round2(base),
    laresSujeitosPassivos: round2(Math.min(encargosTitulares * fator * config.percentagem, teto)),
    laresAscendentes: round2(Math.min(encargosAscendentes * fator * config.percentagem, teto)),
    referenciaLegal: "art.º 84.º CIRS",
  };
}
