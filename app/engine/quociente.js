// engine/quociente.js
// Pré-visualização leve do quociente (art.º 69.º CIRS) para o onboarding:
// 2 em tributação conjunta, 1 nos restantes casos. Os dependentes não
// alteram o quociente (Lei n.º 7-A/2016).
import { obterTabelaFiscal } from "../data/legislacao-2026.js";

export function quocienteEstimado({ regime, anoFiscal = new Date().getFullYear() }) {
  const { base } = obterTabelaFiscal(anoFiscal).quociente;
  return regime === "conjunta" ? base.conjunta : base.individual;
}
