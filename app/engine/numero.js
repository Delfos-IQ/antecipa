// engine/numero.js
// Helpers numéricos partilhados pelo motor de cálculo (engine/calculo-irs.js
// e os submódulos de engine/deducoes/) — extraídos para aqui (13/10/2026,
// split de calculo-irs.js) só para evitar duplicar `round2`/`sum` em cada
// submódulo de dedução sem criar um import circular com calculo-irs.js.
// Refatoração pura: o comportamento é byte-a-byte igual ao que já existia
// como consts privadas no topo de calculo-irs.js.

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// NOTA (herdada de calculo-irs.js): a versão anterior não passava o índice a
// `fn`, pelo que qualquer chamador que distinguisse "1º" de "2º e
// seguintes" por posição (ex.: calcularDeducoesAColeta/porDependentes)
// ficava sempre a tratar todos os itens como "2º e seguintes" — bug
// silencioso, nunca dava erro, só um valor errado.
export const sum = (arr, fn) => arr.reduce((acc, x, i) => acc + (fn ? fn(x, i) : x), 0);

// Soma os valores de um mapa pessoaId→valor (ex.: deducoesColeta.saudePorPessoa).
// 20/10/2026 (pedido do utilizador: ecrã de Deduções por pessoa, como no e-Fatura
// — ver ui/ventana-deducoes.js): saúde/educação/despesas gerais/exigência
// de fatura deixam de ter só um campo "próprio" + um campo "dependentes"
// (lumped, todos os filhos juntos) e passam a ter uma entrada por pessoa
// (titulares E dependentes, chave "p:<id>"/"d:<id>" — prefixo necessário
// porque pessoas e dependentes vêm de duas IndexedDB object stores
// distintas, cada uma com o seu próprio autoIncrement, por isso os ids
// podem colidir sem o prefixo). Os campos antigos (saude/saudeDependentes/
// etc.) mantêm-se no objeto só como fallback para dados ainda não
// migrados — ver a migração em ui/ventana-deducoes.js — por isso cada
// submódulo de dedução soma SEMPRE os dois: soma(mapa) + camposAntigos.
export const somaMapa = (mapa) => Object.values(mapa || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);

// Base de despesas por pessoa ponderada pelo regime (auditoria P0):
// conjunta/individual somam tudo; separada conta 100% das despesas do
// próprio titular (chave "p:<id>") e 50% das dos dependentes ("d:<id>"),
// excluindo as do outro titular — evita duplicar bases/tetos entre as
// duas declarações separadas.
export function baseMapaPorRegime(mapa, { regime, pessoaPropriaId } = {}) {
  let total = 0;
  for (const [chave, valor] of Object.entries(mapa || {})) {
    const v = Number(valor) || 0;
    if (regime !== "separada") total += v;
    else if (chave === `p:${pessoaPropriaId}`) total += v;
    else if (chave.startsWith("d:")) total += v / 2;
  }
  return total;
}
