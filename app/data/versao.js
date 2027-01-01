// data/versao.js — histórico de versões visível ao utilizador, em Perfil.
//
// pendiente (no lo tocamos aun)" — e retomado depois): "Algo simple, sin
// demasiados detalles. Que me ayude a saber en que version estamos y las
// que vamos colocando."
//
// MANUTENÇÃO: atualizar esta lista sempre que se faz um deploy, a par do
// bump de CACHE_NAME em sw.js — os dois números NÃO estão ligados
// automaticamente (sw.js não é um módulo ES, é registado como script
// clássico em app.js, por isso não pode importar daqui) — têm de ser
// mantidos em sincronia à mão, um a seguir ao outro. Manter cada resumo a
// uma linha curta, sem detalhes técnicos — isto é para o utilizador
// confirmar "estou na versão mais recente?", não um changelog técnico.
export const VERSAO_ATUAL = "2.84";

// Mais recente primeiro.
export const HISTORICO_VERSOES = [
  { versao: "2.84", resumo: "Novo, opcional e desativado por omissão: ligação ao AtlasCore (em Perfil) para enviar automaticamente o bruto, líquido e retenções de cada talão para outra app sua — nunca o nome, o NIF nem o ficheiro. Quem não o ativar não nota nenhuma diferença" },
  { versao: "2.83", resumo: "Correção importante de cálculo: os dependentes deixam de alterar o quociente (o IRS de quem tem filhos ou ascendentes aparecia abaixo do real); em separada, os filhos contam nas duas declarações; exigência de fatura calculada sobre o IVA. Reveja a sua simulação" },
  { versao: "2.82", resumo: "Auditoria de segurança e qualidade: reforço contra clickjacking também na página pública, contraste dos campos corrigido, ESLint com regras de segurança e atalho de acessibilidade para saltar para o conteúdo" },
  { versao: "2.80", resumo: "Segurança e confiança: dependências alojadas localmente, backup validado e pré-visualizado, limites em PDFs, arranque com recuperação (sem ecrãs em branco), entrada manual mensal, anti-duplicados, edição com desfazer, resultado com incerteza comunicada, oportunidades também na comparação de casal, acessibilidade e textos de privacidade exatos" },
  { versao: "2.81", resumo: "Limpeza de privacidade no histórico público do repositório — sem alterações visíveis na app" },
  { versao: "2.79", resumo: "Correções fiscais P0 (auditoria dez/2026): escalões 2026, quociente familiar, mínimo de existência, monoparental, limite global, habitação, PPR por idade, lares, Categoria B, benefício municipal e mínimos do art.º 95.º; âmbito continental/residentes visível" },
  { versao: "2.78", resumo: "Novo: botão para alternar entre modo claro e escuro, no cabeçalho — tanto na app como na página pública. A escolha fica guardada e é a mesma nos dois sítios" },
  { versao: "2.77", resumo: "Modo escuro redesenhado: paleta quase preta e quente com dourado/latão como único acento, em vez do azul de antes — mais sóbrio e com mais presença. Perfil reorganizado em cartões com ícone próprio por secção (Agregado, Dependentes, Ascendentes, Ano fiscal, Dados, Navegação), com uma pequena animação ao entrar e ao passar o rato" },
  { versao: "2.76", resumo: "Correção importante: no computador, o menu lateral por vezes sobrepunha-se ao cabeçalho — corrigido. Logótipo do computador reduzido (tinha ficado grande demais na v2.74). Os cartões de \"Oportunidades de poupança\", na Simulação, passam a aparecer dois a dois lado a lado; os botões por baixo (exportar PDF, ver detalhe) ganham mais destaque visual" },
  { versao: "2.75", resumo: "Ajustes de compatibilidade entre navegadores e dispositivos: ao adicionar a app ao ecrã principal do iPhone, passa a abrir em ecrã inteiro como uma app a sério (antes abria como uma aba normal do Safari); os controlos do sistema (setas de menus, etc.) seguem agora o tema claro/escuro da própria app; e vários campos numéricos mostram sempre o teclado correto no telemóvel" },
  { versao: "2.74", resumo: "Vários ajustes de aspeto pedidos depois de ver a app a sério: menu lateral e logótipo maiores no computador, cartões de Deduções em grelha (2-3 por linha, como o e-Fatura) com ícones maiores, modo escuro com mais contraste, os meses já carregados no Dashboard agora aparecem a azul escuro (antes eram quase iguais aos meses por carregar), e os botões de \"Sugestões para pagar menos\"/exportar PDF agrupados e alinhados" },
  { versao: "2.73", resumo: "Deduções redesenhado: agora organizado por pessoa (cada titular e cada dependente tem o seu próprio espaço para Despesas Gerais, Saúde, Educação e Exigência de Fatura, tal como no Portal das Finanças/e-Fatura), com novos ícones e as barras de \"dedução correspondente\" sempre visíveis. Quem já tinha valores preenchidos não perde nada — ficam atribuídos automaticamente ao 1º titular/1º dependente, e podem ser movidos para a pessoa certa" },
  { versao: "2.72", resumo: "Correção importante: linhas de correção/regularização num talão (valor negativo, ex.: acerto de IRS ou Segurança Social de um mês anterior) estavam a ser ignoradas ao ler o PDF — o líquido e as deduções ficavam sempre um pouco mais baixos do que deviam. Quem já carregou um talão com este tipo de linha deve apagá-lo e voltar a carregá-lo" },
  { versao: "2.71", resumo: "Correção: no Dashboard, a barra de uma dedução ao chegar ao teto máximo aparecia a vermelho, como se fosse um aviso — passa a verde, como já acontecia em Deduções, porque chegar ao teto é bom sinal" },
  { versao: "2.70", resumo: "Novo: o número do resultado ganha uma tipografia própria e conta a subir até ao valor final; os gráficos do Dashboard mostram o valor exato ao passar o rato, em computador" },
  { versao: "2.69", resumo: "Atualização grande: modo escuro, novo visual para o resultado e para o aviso legal, computador com menu lateral em vez de barra inferior, pequenas correções de contraste e de precisão fiscal (encargos com habitação e mínimo de existência)" },
  { versao: "2.68", resumo: "Novo: quando há uma versão nova da app, aparece um aviso discreto com um botão \"Atualizar\" — antes era preciso saber limpar a cache do browser à mão para ver as correções mais recentes" },
  { versao: "2.67", resumo: "Correção importante: as barras de \"uso dos tetos de dedução\" (Dashboard e Simulação) apareciam sempre cheias no Safari, independentemente do valor real; o gráfico de rendimento líquido por mês passa a verde, a condizer com o cartão \"Líquido acumulado\"" },
  { versao: "2.66", resumo: "Todos os campos de texto/número/data/select da app ficaram mais compactos — menos altura e menos espaço interno, mantendo o texto legível e sem provocar zoom automático no iPhone" },
  { versao: "2.65", resumo: "Correção urgente: os 3 campos de data de nascimento (v2.64) apareciam empilhados a ecrã inteiro em vez de lado a lado — voltam a caber numa linha só, compactos" },
  { versao: "2.64", resumo: "Revisão de design: data de nascimento com rótulo próprio e espaçamento consistente (Perfil, Onboarding), logótipo do cabeçalho sem sublinhado, e a landing pública menos \"vazia\" no telemóvel" },
  { versao: "2.63", resumo: "Mais espaço entre os cartões empilhados de Perfil e Deduções" },
  { versao: "2.62", resumo: "Unificadas as margens internas de todos os cartões principais da app (Perfil, Deduções, Simulação) — um único padding partilhado, em vez de cada ecrã ter o seu próprio valor" },
  { versao: "2.61", resumo: "Correção: os cartões de Perfil e Deduções passam a alinhar com o resto da app (antes acabavam numa borda diferente); mais margem à volta do texto dentro de cada cartão" },
  { versao: "2.60", resumo: "O cartão de Perfil e Deduções ficou bem mais largo em monitores grandes — menos margens brancas, mais espaço para o conteúdo" },
  { versao: "2.59", resumo: "O cartão único de Perfil e Deduções ficou mais largo — mais espaço à volta do texto, mais fácil de ler" },
  { versao: "2.58", resumo: "Perfil e Deduções voltam a uma única coluna (pedido registado — as tentativas de 2/3 colunas cortavam demasiado o texto); o resto da app continua a aproveitar o ecrã largo" },
  { versao: "2.57", resumo: "Correção importante: os gráficos de barras do Dashboard (rendimento por mês, IRS acumulado) ficavam invisíveis em Safari, mesmo com dados reais — bug de CSS específico do Safari, agora corrigido" },
  { versao: "2.56", resumo: "Correção: em monitores grandes (confirmado pelo utilizador), a app ainda deixava quase metade do ecrã em margens brancas — o conteúdo agora usa muito mais largura, em todos os ecrãs" },
  { versao: "2.55", resumo: "Correção: a grelha de 2 colunas de Perfil/Deduções (v2.54) deixava vazios grandes quando um cartão era muito mais curto que o vizinho — agora é um mosaico que se ajusta à altura real de cada cartão" },
  { versao: "2.54", resumo: "Correção: em ecrãs de computador largos, Perfil e Deduções ficavam numa coluna estreita ao centro — agora os cartões usam melhor o espaço" },
  { versao: "2.53", resumo: "Novo: dedução de encargos com lares (art.º 84º CIRS), por pessoa, em Perfil; correção de um bug real no limite agregado de deduções" },
  { versao: "2.52", resumo: "Reforço de segurança (política de conteúdo mais estrita) e confirmação de valores fiscais contra fontes oficiais" },
  { versao: "2.51", resumo: "Novo: suporte ao regime IRS Jovem (até 35 anos) — data de nascimento e ano de início em Perfil, por titular" },
  { versao: "2.50", resumo: "Novo: ícones em cada categoria de deduções, na mesma linha visual da marca" },
  { versao: "2.49", resumo: "Correção importante: o PPR era um único campo do casal — agora cada titular tem o seu próprio campo e o seu próprio teto de dedução, como manda a lei" },
  { versao: "2.48", resumo: "Novo: barras de \"dedução correspondente\" em Deduções e na Simulação, tal como no Portal das Finanças — mostra logo quanto cada despesa vale em dedução e quão perto está do teto" },
  { versao: "2.47", resumo: "Correção: a ADSE do talão volta a somar-se à Segurança Social na dedução específica; novo campo em Perfil para a quotização da ordem profissional (ex.: Ordem dos Enfermeiros)" },
  { versao: "2.46", resumo: "Correção: quotizações para ordens profissionais (ex.: Ordem dos Enfermeiros) passam a aumentar corretamente a dedução específica de quem ganha menos" },
  { versao: "2.45", resumo: "Novo: o subsídio de férias/Natal projetado passa a ser editável — útil para quem o recebe por duodécimos ou sai da empresa antes do pagamento" },
  { versao: "2.44", resumo: "Correção: pôr o vencimento bruto projetado a 0€ (\"não vou trabalhar este mês\") fazia esse mês desaparecer do detalhe, sem forma de o repor" },
  { versao: "2.43", resumo: "Correção: apagar por completo o valor de um recibo verde projetado, no detalhe mês a mês, não atualizava o resultado" },
  { versao: "2.42", resumo: "Correção importante: ao comparar declaração conjunta vs. separadas, as despesas de saúde/educação/PPR do casal estavam a contar em dobro em cada declaração separada" },
  { versao: "2.41", resumo: "No detalhe da projeção, o salário estimado passa a chamar-se \"Vencimento bruto\" — o mesmo nome usado nos meses reais, para não confundir" },
  { versao: "2.40", resumo: "Correção importante: os meses projetados passam a estimar também IRS retido, Segurança Social, sindicato e ADSE — antes só o salário bruto entrava na conta" },
  { versao: "2.39", resumo: "Novo: na Simulação, pode escolher \"só dados reais\" (sem projeção) e ver/corrigir mês a mês o que estamos a assumir para o resto do ano" },
  { versao: "2.38", resumo: "Correção grave: os meses sem documento carregado ficavam sempre com 0€ de salário na projeção, mesmo tendo talões anteriores" },
  { versao: "2.37", resumo: "Correção importante: quando havia mais de um documento no mesmo mês (ex. talão e recibo verde), só o primeiro contava para o cálculo real" },
  { versao: "2.36", resumo: "Novo: na comparação conjunta vs. separadas, pode tocar em cada cartão para explorar o cálculo completo e os PDFs desse regime" },
  { versao: "2.35", resumo: "Novo: importar dados de um ficheiro de backup — útil para levar a sua simulação para outro navegador" },
  { versao: "2.34", resumo: "Correção: dedução mínima garantida de 15% da Categoria B (recibos verdes) não estava a ser aplicada em algumas atividades" },
  { versao: "2.33", resumo: "Correção: ao comparar declaração conjunta vs. separadas, o desglose e os PDFs podiam mostrar números de um regime diferente do valor em destaque" },
  { versao: "2.32", resumo: "Segurança: corrige uma falha que permitia que um PDF carregado injetasse código na app" },
  { versao: "2.31", resumo: "Correções de precisão validadas com vetores de cálculo (taxa adicional, deduções, despesas gerais)" },
  { versao: "2.30", resumo: "Novo: escolher a atividade dos recibos verdes acerta o coeficiente e a retenção estimada" },
  { versao: "2.29", resumo: "Novo: deduções de ascendentes a cargo, deficiência e trabalho doméstico" },
  { versao: "2.28", resumo: "A sugestão de pedir mais retenção agora diz quanto, em euros/mês" },
  { versao: "2.27", resumo: "Novo: pode simular o ano fiscal de 2025, retrospetivamente" },
  { versao: "2.26", resumo: "Correção: quociente familiar estimado aparecia \"NaN\" no onboarding" },
  { versao: "2.25", resumo: "Correção: resumo de cada mês mostrava sempre 0,00€" },
  { versao: "2.24", resumo: "Novo: histórico de versões, em Perfil" },
  { versao: "2.23", resumo: "Correção: comparação conjunta vs. separadas mostrava reembolso como \"a pagar\"" },
  { versao: "2.22", resumo: "Novo: sugestões para pagar menos, na Simulação" },
  { versao: "2.21", resumo: "PDF pessoal com identidade visual e faixa de resultado a cor" },
  { versao: "2.20", resumo: "Correção: painel do 2º titular inacessível em ecrãs de computador" },
  { versao: "2.19", resumo: "Upload de documentos: opções de edição escondidas por omissão" },
  { versao: "2.18", resumo: "Editar/remover documentos já carregados + correção ao gravar" },
  { versao: "2.17", resumo: "Correção: data de nascimento e navegação por Tab no Perfil" },
  { versao: "2.16", resumo: "Onboarding de dependentes, upload por titular, deduções dos filhos, PPR" },
];
