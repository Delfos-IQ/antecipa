// PPR (art.º 21.º EBF): 20% das entregas, teto por titular conforme a
// idade — <35: 400 €; 35–50: 350 €; >50: 300 €. PRESSUPOSTO: idade a
// 31 de dezembro do ano fiscal (data de referência não confirmada em
// fonte oficial). Sem data de nascimento assume-se o teto mais alto,
// com aviso devolvido ao chamador.
import { round2 } from "../numero.js";
import { idadeNoAno } from "../idade.js";
const clamp = (v, l) => round2(Math.min(Math.max(v, 0), l));

export function tetoPprPorIdade(pessoa, anoFiscal, limites) {
  const idade = idadeNoAno(pessoa?.dataNascimento, anoFiscal);
  if (idade === null) return { teto: limites.ppr.limiteAte35Anos, idade: null };
  if (idade < 35) return { teto: limites.ppr.limiteAte35Anos, idade };
  if (idade <= 50) return { teto: limites.ppr.limite35a50Anos, idade };
  return { teto: limites.ppr.limiteMais50Anos, idade };
}

export function calcularDeducaoPPR({ deducoesColeta, pessoas = [], limites, anoFiscal }) {
  const mapa = deducoesColeta.pprPorPessoa || {};
  const usaLegado = Object.keys(mapa).length === 0 && (deducoesColeta.ppr || 0) > 0;
  const titulares = pessoas.length ? pessoas : [{ id: "household" }];
  const pprDetalhePorPessoa = {};
  const avisos = [];
  let total = 0;
  let tetoTotal = 0;
  titulares.forEach((titular, indice) => {
    const contributo = usaLegado && indice === 0 ? deducoesColeta.ppr || 0 : mapa[titular.id] || 0;
    const { teto, idade } = tetoPprPorIdade(titular, anoFiscal, limites);
    if (idade === null && contributo > 0) {
      avisos.push("PPR: sem data de nascimento do titular, assumiu-se o teto mais alto (400 €). Confirme a idade no Perfil.");
    }
    const deducao = clamp(contributo * limites.ppr.percentagem, teto);
    pprDetalhePorPessoa[titular.id] = { contributo: round2(contributo), deducao, teto, idade };
    total = round2(total + deducao);
    tetoTotal = round2(tetoTotal + teto);
  });
  return { total, pprDetalhePorPessoa, teto: tetoTotal, avisos, referenciaLegal: "art.º 21.º EBF" };
}
