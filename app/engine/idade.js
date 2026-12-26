// engine/idade.js
// Validação de datas de nascimento e idade a 31 de dezembro do ano
// fiscal — usada para dependentes/ascendentes (escalões etários do
// art.º 78.º-A CIRS) e sujeitos passivos (teto do PPR por idade,
// elegibilidade do IRS Jovem).

const REGEX_DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

// Data ISO estrita e real: rejeita formatos livres, dias impossíveis
// (ex.: 31 de fevereiro, que o Date normalizaria em silêncio) e anos
// fora de um intervalo plausível.
export function dataIsoValida(valor, { anoMin = 1900, anoMax = 2100 } = {}) {
  if (typeof valor !== "string") return false;
  const m = REGEX_DATA_ISO.exec(valor);
  if (!m) return false;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  if (ano < anoMin || ano > anoMax || mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

export function dataNascimentoValida(valor) {
  return dataIsoValida(valor, { anoMin: 1900, anoMax: 2100 });
}

// Idade a 31/12 do ano fiscal, ou null quando a data é inválida, futura
// em relação ao ano fiscal, ou implausível (>130 anos). Quem chama trata
// null como "idade desconhecida" e avisa — nunca inventa uma idade.
export function idadeNoAno(dataNascimento, anoFiscal) {
  if (!dataNascimentoValida(dataNascimento)) return null;
  if (typeof anoFiscal !== "number" || !Number.isInteger(anoFiscal) || anoFiscal < 1900 || anoFiscal > 2200) {
    return null;
  }
  const [ano, mes, dia] = dataNascimento.split("-").map(Number);
  // Nascimento depois de 31/12 do ano fiscal → ainda não nasceu nesse ano.
  if (ano > anoFiscal) return null;
  let idade = anoFiscal - ano;
  // A 31/12 já fez anos nesse ano civil, exceto quem nasceu a 31/12
  // (faz anos nesse dia) — na prática, idade = anoFiscal - ano para
  // qualquer data válida dentro do ano; mantém-se a comparação explícita
  // para o caso limite ser óbvio.
  if (mes === 12 && dia === 31) idade = anoFiscal - ano;
  if (idade < 0 || idade > 130) return null;
  return idade;
}
