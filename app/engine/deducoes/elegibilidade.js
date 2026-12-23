// engine/deducoes/elegibilidade.js
// Elegibilidade de dependentes/ascendentes para dedução fixa e
// quociente familiar. Devolve avisos em
// português para a UI; nunca inventa elegibilidade em silêncio quando
// os dados contradizem a lei, mas mantém o comportamento anterior
// (com aviso) quando falta apenas a data de nascimento.

import { idadeNoAno, dataNascimentoValida } from "../idade.js";
import { eur } from "../numero.js";

export function avaliarDependentes(dependentes = [], anoFiscal, tabela) {
  const limiteRendimento = tabela?.minimoExistencia?.valorAnual ?? 12880;
  const elegiveis = [];
  const avisos = [];
  for (const d of dependentes) {
    const idade = idadeNoAno(d?.dataNascimento, anoFiscal);
    let elegivel = true;
    if (!d?.dataNascimento) {
      avisos.push("Dependente sem data de nascimento válida: idade e majorações por idade não verificadas.");
    } else if (!dataNascimentoValida(d.dataNascimento) || idade === null) {
      // Data impossível ou posterior ao ano fiscal: não inventar idade
      // nem elegibilidade a partir de um dado contraditório.
      elegivel = false;
      avisos.push("Dependente com data de nascimento inválida ou futura: excluído da dedução e do quociente.");
    } else if (idade > 25 && !d.incapazTrabalhar) {
      elegivel = false;
      avisos.push("Dependente com mais de 25 anos a 31 de dezembro: excluído (salvo incapacidade para trabalhar, a assinalar no Perfil).");
    }
    if (d?.emancipado && idade !== null && idade < 18) {
      elegivel = false;
      avisos.push("Dependente menor emancipado: excluído do agregado para efeitos desta simulação.");
    }
    if (eur(d?.rendimentoProprioAnual) > limiteRendimento) {
      elegivel = false;
      avisos.push(`Dependente com rendimento próprio anual acima de ${limiteRendimento} €: excluído da dedução e do quociente.`);
    }
    if (elegivel) elegiveis.push(d);
  }
  return { elegiveis, avisos };
}

export function avaliarAscendentes(ascendentes = []) {
  const elegiveis = [];
  const avisos = [];
  for (const a of ascendentes) {
    if (a?.comunhaoHabitacao === false) {
      avisos.push("Ascendente sem comunhão de habitação assinalada: excluído da dedução e do quociente.");
      continue;
    }
    if (a?.rendimentoDentroLimite === false) {
      avisos.push("Ascendente com rendimento acima da pensão mínima do regime geral: excluído da dedução e do quociente.");
      continue;
    }
    if (a?.comunhaoHabitacao === undefined || a?.rendimentoDentroLimite === undefined) {
      avisos.push("Ascendente: comunhão de habitação e limite de rendimento não confirmados no Perfil — assumidos cumpridos.");
    }
    elegiveis.push(a);
  }
  return { elegiveis, avisos };
}
