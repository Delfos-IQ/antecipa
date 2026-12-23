// engine/quociente.js
// Pré-visualização leve do quociente familiar (art.º 69.º CIRS) para o
// onboarding: conjunta 2+0,3N; separada 1+0,15N; monoparental/outro
// titular único 1+0,3N. Os tetos à redução de coleta só se aplicam no
// motor principal.
import { obterTabelaFiscal } from "../data/legislacao-2026.js";
import { inteiroEntre } from "./numero.js";

export function quocienteEstimado({ regime, numDependentes = 0, monoparental = false, anoFiscal = new Date().getFullYear() }) {
  const tabela = obterTabelaFiscal(anoFiscal);
  const tipo = regime === "conjunta" ? "conjunta" : regime === "separada" ? "separada" : monoparental ? "monoparental" : "individual";
  const base = tipo === "conjunta" ? tabela.quociente.base.conjunta : tabela.quociente.base.individual;
  const acrescimo = (tabela.quociente.acrescimoPorMembro?.[tipo] ?? 0) * (inteiroEntre(numDependentes, 0, 50) ?? 0);
  return Math.round((base + acrescimo) * 100) / 100;
}
