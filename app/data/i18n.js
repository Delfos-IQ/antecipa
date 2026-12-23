// data/i18n.js
// Idioma único no v1: português europeu. Ficheiro isolado desde já para
// que uma futura expansão multi-idioma não implique reescrever a UI —
// todas as strings de interface devem vir daqui, nunca hardcoded.

export const pt = {
  app: { nome: "Antecipa", tagline: "O seu IRS, um ano antes da hora." },

  onboarding: {
    boasVindas: {
      titulo: "Antecipa",
      tagline: "O seu IRS, um ano antes da hora.",
      // Missão, visão e valores tecidos numa única frase — nunca uma
      // secção "Missão/Visão/Valores" à parte (ver BRAND.md §5, voz da
      // marca: direta, específica, sem eufemismo). Missão: ninguém
      // descobrir o que deve só em abril. Valor: a fórmula oficial linha
      // a linha, não uma média redonda. Valor: os dados nunca saem do
      // dispositivo.
      promessa:
        "Achamos que ninguém devia descobrir o que deve ao Estado só em abril. Por isso simulamos o seu IRS mês a mês, com a conta aberta — e os seus dados nunca saem deste dispositivo.",
      cta: "Começar",
    },
    privacidade: {
      titulo: "Os seus dados ficam aqui",
      corpo:
        "Tudo o que carregar — talões, recibos verdes, valores — fica guardado apenas neste dispositivo. Nada é enviado para servidores externos, exceto se decidir exportar um PDF e partilhá-lo você mesmo.",
      // Checkbox de confirmação obrigatória — pedido de revisão de
      // 03/09/2026 (utilizador: "os disclaimers bem claros e que não se possam
      // obviar"). Antes disto o botão "Entendido" já vinha sempre ativo;
      // agora só avança depois de marcar esta caixa, para garantir que o
      // aviso legal (não substitui a declaração oficial nem aconselhamento
      // certificado) é mesmo confirmado, não só mostrado.
      confirmacao: "Li e compreendi este aviso — o Antecipa é uma simulação e não substitui a declaração oficial de IRS nem aconselhamento fiscal certificado.",
      cta: "Entendido",
    },
    agregado: {
      titulo: "O seu agregado familiar",
      pergunta: "Qual é a sua situação?",
      opcoes: {
        solteiro: { titulo: "Sozinho(a)", desc: "Um sujeito passivo, com ou sem dependentes." },
        casal: { titulo: "Casado(a) ou em união de facto", desc: "Dois sujeitos passivos — escolhe depois o regime de tributação." },
        divorciado_dependentes: { titulo: "Divorciado(a), com dependentes", desc: "Um sujeito passivo, com dependentes em guarda exclusiva ou partilhada." },
      },
      regimeTitulo: "Regime de tributação",
      regimes: {
        conjunta: { titulo: "Declaração conjunta", desc: "Os dois sujeitos passivos numa só declaração." },
        separada: { titulo: "Declarações separadas", desc: "Cada sujeito passivo entrega a sua." },
        comparar_ambos: { titulo: "Comparar os dois", desc: "O Antecipa calcula ambos os cenários e mostra o mais vantajoso." },
      },
      quocienteLabel: "Quociente familiar estimado",
    },
    sujeitosPassivos: {
      titulo: "Quem são os sujeitos passivos",
      nome: "Nome",
      nif: "NIF",
      adicionarDepois: "Adicionar a segunda pessoa depois",
    },
    fontesRendimento: {
      titulo: "Fontes de rendimento",
      pergunta: "Que tipo de rendimento vai carregar?",
      opcoes: {
        trabalhoDependente: "Trabalho dependente (Categoria A)",
        recibosVerdes: "Recibos verdes (Categoria B)",
        capitaisMaisValias: "Capitais e mais-valias (Categoria E/G)",
      },
    },
    primeiroDocumento: {
      titulo: "O primeiro documento",
      corpo: "Carregue o primeiro talão ou recibo verde para começar a antecipar o seu IRS — ou explore a app sem carregar nada ainda.",
      ctaCarregar: "Carregar o primeiro talão",
      ctaExplorar: "Explorar sem carregar",
    },
    voltar: "Voltar",
    seguinte: "Seguinte",
  },

  meses: [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ],

  mensal: {
    semDocumentos: "Ainda sem documentos este mês. Carregue o primeiro para começar a antecipar.",
    adicionarDocumento: "Carregar talão ou recibo verde",
    tipoTalao: "Talão",
    tipoReciboVerde: "Recibo verde",
    editarDocumento: "Editar",
    reatribuirLabel: "É de:",
    removerDocumento: "Remover",
    confirmarRemoverDocumento: "Tem a certeza que quer remover este documento? Esta ação não pode ser desfeita.",
    origemReal: "Real",
    origemProjetado: "Projetado",
    origemProjetadoAjustado: "Projetado (ajustado)",
  },

  ventana13: {
    titulo: "Dashboard",
    irsRetido: "IRS retido acumulado",
    segurancaSocial: "Segurança Social",
    taxaEfetiva: "Taxa de desconto efetiva",
    rendimentoIliquido: "Rendimento ilíquido acumulado",
    sindicato: "Quotização sindical",
    adse: "ADSE",
    liquidoAcumulado: "Líquido acumulado",
    descontosTitulo: "Como se reparte o que foi descontado",
    porMesTitulo: "Rendimento líquido por mês",
    evolucaoIrsTitulo: "IRS retido acumulado, mês a mês",
    semDados: "Ainda sem dados este ano. Carregue documentos nos Meses para ver o acumulado.",
    mesesComDados: "meses com dados reais",
    coberturaLabel: "Cobertura do ano",
    de12: "de 12",
    plafondsTitulo: "Uso dos tetos de dedução",
    plafondsCorpo: "Com base no que já preencheu em Deduções. Ajuste lá os valores para ver isto mudar.",
    plafondsVazio: "Ainda sem valores em Deduções — os tetos aparecem aqui assim que preencher algo lá.",
    plafondSaude: "Saúde",
    plafondEducacao: "Educação",
    plafondExigenciaFatura: "Exigência de fatura",
    plafondDespesasGerais: "Despesas gerais familiares",
  },

  ventana14: {
    titulo: "Simulação",
    aDevolver: "Com o que já sabemos, o Estado deve-lhe dinheiro.",
    aPagar: "Vai faltar pagar. Ainda tem tempo para se preparar.",
    confiancaPrefixo: "Já sabemos",
    confiancaSufixo: "deste ano com números reais — o resto é a nossa melhor projeção.",
    // Alternativa ao par acima, usada quando modoCalculo === "somenteReal"
    // (ver comentário junto a `modoCalculo` em ui/ventana-14.js).
    confiancaSomenteRealPrefixo: "Baseado só nos",
    confiancaSomenteRealSufixo: "do ano já confirmados por documento — os meses em falta não entram nesta conta.",

    // Alternar entre incluir a projeção dos meses em falta ou olhar só
    // para os meses com documento real carregado — NOVO (21/09/2026, a
    // pedido do utilizador: "como sé que es la mejor proyección si yo no
    // participo"). Ver ui/ventana-14.js, `modoCalculo`.
    modoCalculoTitulo: "O que contar nesta simulação",
    modoCalculoProjetado: "Com projeção",
    modoCalculoSomenteReal: "Só dados reais",
    modoCalculoAjudaProjetado:
      "Estima os meses ainda sem documento carregado repetindo o seu último salário/recibo conhecido. Reveja e corrija essa estimativa em \"Ver detalhe mês a mês\", abaixo.",
    modoCalculoAjudaSomenteReal:
      "Ignora os meses sem documento — mostra só o que já está confirmado. As deduções anuais que registou em Deduções continuam a ser usadas por inteiro, mesmo faltando meses.",

    verDetalheProjecao: "Ver detalhe mês a mês",
    fecharDetalheProjecao: "Fechar detalhe mês a mês",
    detalheProjecaoIntro:
      "Mês a mês, o que é real (já tem documento) e o que estamos a assumir para o resto do ano. Se uma estimativa não bater certo com o que espera receber, corrija-a aqui — a simulação recalcula logo a seguir.",
    detalheMesTagReal: "Real",
    detalheMesTagProjetado: "Projetado",
    detalheMesTagProjetadoEditado: "Projetado — editado por si",
    // "Vencimento bruto", não "Remuneração base" — tem de bater certo com
    // o nome usado nos meses reais (ver engine/projecao.js, 21/09/2026).
    detalheCampoBase: "Vencimento bruto",
    // Editável desde 22/09/2026 (pedido do utilizador) — deixou de "seguir
    // sempre o último valor real" sem alternativa: quem tem o subsídio
    // pago por duodécimos (já embutido no vencimento mensal) precisa de
    // poder pôr isto a 0€, e quem sai da empresa antes do pagamento
    // precisa de poder ajustar o valor real esperado.
    detalheCampoSubsidioFerias: "Subsídio de férias",
    detalheCampoSubsidioNatal: "Subsídio de Natal",
    detalheCampoCategoriaB: "Recibo verde (Categoria B)",
    detalheCampoVencimentoBrutoReal: "Vencimento bruto",
    detalheReporAutomatico: "Repor estimativa automática",
    detalheSemCategoriaBEsteMes: "Sem recibo verde estimado para este mês.",
    // 21/09/2026: descontos de Categoria A (IRS/SS/sindicato/ADSE) passaram
    // a ser projetados também (antes só o bruto era estimado) — ver
    // engine/projecao.js e ui/ventana-14.js, renderDetalheMes.
    detalheSemDescontosCatA: "Sem nenhum desconto observado nos meses reais (0% de taxa efetiva) — nada estimado aqui.",
    vazioTitulo: "Ainda não há nada para simular",
    vazioCorpo: "Carregue o primeiro talão ou recibo verde num dos meses — ou indique rendimentos anuais manuais em Deduções — para o Antecipa começar a calcular o seu IRS.",
    ambitoTitulo: "Âmbito desta simulação",
    ambitoCorpo:
      "Portugal continental, residentes fiscais. Não cobre Madeira/Açores, pensões (Categoria H), rendimentos prediais (Categoria F), rendimentos do estrangeiro, regimes especiais, não residentes nem contabilidade organizada da Categoria B. É uma simulação orientativa, não uma réplica exata da liquidação da AT.",
    avisosTitulo: "Avisos desta simulação",
    semCobrancaMinimo: "Sem cobrança (mínimo legal)",
    semReembolsoMinimo: "Sem reembolso (mínimo legal)",
    semValor: "Sem valor a pagar nem a devolver",
    vazioCta: "Carregar o primeiro documento",
    verCalculoCompleto: "Ver cálculo completo",
    fecharCalculoCompleto: "Fechar cálculo completo",
    maisVantajoso: "Mais vantajoso",
    selecionada: "Selecionada",
    escolherComparacaoDica: "Toque num cartão para explorar o cálculo completo e os PDFs desse regime.",
    diferenca: "Diferença",
    disclaimer:
      "Simulação orientativa com base nos documentos carregados. Não substitui a declaração oficial de IRS nem aconselhamento fiscal certificado.",
    exportarPdf: "Exportar PDF",
    exportarPessoal: "Versão pessoal",
    exportarContabilista: "Versão para contabilista",
    oportunidadesTitulo: "Oportunidades de poupança",
    oportunidadesAviso: "Isto é uma simulação com os seus próprios dados, não é aconselhamento financeiro.",
    // Dois títulos diferentes consoante já haja ou não um valor de PPR
    // registado (ver ui/ventana-14.js, renderOportunidadePPR) — corrigido
    // 03/09/2026: o título antigo ("Ainda não tem PPR registado") aparecia
    // sempre, mesmo para quem já tinha entregue PPR e só tinha mais alguma
    // margem até ao teto, dando a entender (incorretamente) que a app não
    // via o valor já registado.
    oportunidadePprTitulo: "Ainda não tem PPR registado",
    oportunidadePprTituloComPpr: "Ainda tem margem no seu PPR",
    oportunidadePprCorpo:
      "Um Plano Poupança-Reforma dá direito a deduzir 20% do valor entregue, até um teto anual (art.º 78º CIRS). " +
      "Com os seus números atuais, entregar",
    oportunidadePprCorpoComPpr:
      "Já tem um Plano Poupança-Reforma registado, mas ainda não chegou ao teto anual de dedução (art.º 78º CIRS). " +
      "Com os seus números atuais, entregar mais",
    oportunidadePprLigacao: "este ano pouparia até",
    oportunidadePprIrParaPerfil: "Registar entrega de PPR",
    oportunidadeMaisValiasTitulo: "As suas mais-valias podiam sair mais baratas",
    oportunidadeMaisValiasCorpo:
      "Está a pagar 28% de taxa autónoma sobre",
    oportunidadeMaisValiasLigacao: "de mais-valias/rendimentos de capitais. Optando pelo englobamento (juntar ao rendimento normal), com os seus números atuais pouparia até",
    oportunidadeMaisValiasAviso: "Esta comparação é simplificada — não considera englobamento obrigatório nem exclusões parciais que possam aplicar-se ao seu caso. Vale a pena confirmar com um contabilista antes de optar.",

    // Painel "Sugestões para pagar menos" — pedido do utilizador
    // (03/09/2026), só aparece quando o resultado é "a pagar". Ao
    // contrário das Oportunidades acima, a maioria destas sugestões são
    // pistas gerais (não têm um valor de poupança calculado) — ver
    // detectarSugestoesPagamento em engine/calculo-irs.js.
    sugestoesPagamentoTitulo: "Sugestões para pagar menos",
    sugestoesPagamentoAviso: "Estas são pistas gerais, não aconselhamento fiscal certificado — confirme sempre com um contabilista antes de decidir.",
    sugestaoRetencaoSuperiorTitulo: "Peça uma retenção na fonte mais alta",
    sugestaoRetencaoSuperiorCorpo:
      "A lei (art.º 99º-F do CIRS) permite pedir à entidade empregadora para reter mais IRS por mês do que a tabela padrão indica — formaliza-se com uma declaração ao departamento de RH. Descontar um pouco mais todos os meses evita o valor elevado a pagar de uma vez na declaração.",
    // Variante com valor calculado (04/09/2026) — só aparece quando ainda
    // há meses do ano por carregar (ver mesesRestantes em
    // detectarSugestoesPagamento). Não é o valor exato da tabela oficial
    // de retenção da AT (essa não está modelada na app) — é uma divisão
    // simples do valor a pagar pelos meses restantes, deliberadamente
    // aproximada, para dar uma ordem de grandeza a pedir ao RH.
    sugestaoRetencaoSuperiorCorpoComValor:
      "A lei (art.º 99º-F do CIRS) permite pedir à entidade empregadora para reter mais IRS por mês do que a tabela padrão indica — formaliza-se com uma declaração ao departamento de RH. Com base no valor a pagar e nos meses que ainda faltam este ano, pedir cerca de {valor} a mais por mês evitaria a maior parte desse valor na declaração final (estimativa aproximada, não é o cálculo oficial da tabela de retenção).",
    sugestaoCompararRegimesTitulo: "Compare declaração conjunta vs. separada",
    sugestaoCompararRegimesCorpo:
      "O seu agregado ainda não está a comparar os dois regimes tributários. Em Perfil, mude o regime de tributação para \"comparar ambos\" e veja qual sai mais vantajoso.",
    sugestaoCompararRegimesIrParaPerfil: "Ir a Perfil",
    sugestaoDonativosTitulo: "Donativos com recibo",
    sugestaoDonativosCorpo:
      "Donativos a instituições certificadas são dedutíveis à coleta, normalmente 25% do valor entregue, com teto (art.º 63º EBF). Ainda não tem nenhum valor registado em Deduções — se fez algum donativo este ano, vale a pena adicionar.",
    sugestaoDonativosIrParaDeducoes: "Ir a Deduções",
    sugestaoDuplaRendaTitulo: "Porque é que um casal com dois ordenados paga tanto",
    sugestaoDuplaRendaCorpo:
      "As tabelas de retenção na fonte são calculadas por titular, sem saber que o outro também trabalha — por isso, um casal com dois ordenados semelhantes é sistematicamente sub-retido durante o ano face ao escalão de IRS que atinge em conjunto. É uma característica conhecida do sistema, não um erro seu — mas explica boa parte de um valor elevado a pagar.",
    sugestaoHorasExtraTitulo: "Horas extraordinárias: menos retenção agora, mais imposto depois",
    sugestaoHorasExtraCorpo:
      "Desde 2025, a retenção na fonte sobre horas extraordinárias tem uma redução de 50% logo desde a primeira hora — mas o valor total continua a contar por inteiro para o seu escalão de IRS na declaração final. Ou seja: mais dinheiro líquido todos os meses, mas uma conta final maior. Vale a pena ter isto em conta se fizer muitas horas extra.",
  },

  nav: { mensal: "Meses", acumulado: "Dashboard", deducoes: "Deduções", simulacao: "Simulação", perfil: "Perfil", definicoes: "Definições" },

  bannerLegal: {
    texto:
      "O Antecipa é uma ferramenta de simulação e apoio à decisão. Não é aconselhamento fiscal certificado e não substitui a declaração oficial de IRS entregue no Portal das Finanças.",
  },

  updateToast: {
    texto: "Há uma nova versão do Antecipa.",
    botao: "Atualizar",
  },

  perfil: {
    titulo: "Perfil",
    agregadoTitulo: "O seu agregado",
    situacaoLabel: "Situação",
    agregadoNomePlaceholder: "Nome",
    agregadoNifPlaceholder: "NIF",
    adicionarConjuge: "+ Adicionar cônjuge / 2º titular",
    removerPessoa: "Remover",
    confirmarRemoverPessoa: "Tem a certeza que quer remover esta pessoa do agregado? Os documentos já carregados em nome dela mantêm-se, mas deixam de ter um titular associado.",
    dependentesTitulo: "Dependentes",
    // Corrigido na auditoria de 03/09/2026: dependentes já não afetam o
    // quociente familiar (ver nota em guardaPartilhadaAjuda, abaixo) — só a
    // dedução fixa à coleta.
    dependentesCorpo:
      "Cada dependente elegível dá direito a uma dedução à coleta (art.º 78º-A CIRS) e conta para o quociente familiar (art.º 69.º). O valor depende da idade a 31 de dezembro. Dependente adulto (mais de 25 anos) ou com rendimento próprio elevado pode deixar de ser elegível.",
    dependenteNomePlaceholder: "Nome",
    dataNascimentoLabel: "Data de nascimento",
    guardaPartilhada: "Guarda partilhada",
    // Corrigido na auditoria de 03/09/2026: o quociente familiar NÃO muda
    // com a guarda partilhada (o acréscimo por dependente ao quociente foi
    // revogado em 2016) — só a dedução fixa à coleta (art.º 78º-A) é
    // dividida a meio. Ver comentário em engine/calculo-irs.js,
    // calcularQuocienteFamiliar.
    guardaPartilhadaAjuda: "Residência alternada/guarda partilhada: a dedução fixa deste dependente fica dividida a meio. Confirme o regime comunicado à AT (percentagem de despesas e residência).",
    deducaoDependenteLabel: "Dedução deste dependente",
    remover: "Remover",
    idadeEm: "Idade em",
    anos: "anos",
    semDataNascimento: "Sem data de nascimento — aplicado o valor base, sem majoração por idade.",
    semDependentes: "Ainda sem dependentes registados.",
    adicionarDependente: "+ Adicionar dependente",
    // Deficiência (art.º 87º CIRS) — NOVO (04/09/2026, a pedido do utilizador a
    // partir do folheto oficial de deduções da AT). Checkbox em pessoas e
    // dependentes; "incapacidade ≥90%" só aparece quando "deficiência" já
    // está marcado, para não sugerir que se pode ter uma sem a outra.
    deficienciaLabel: "Pessoa com deficiência (grau de incapacidade ≥ 60%)",
    deficienciaAjuda: "Dá direito a uma dedução adicional à coleta (art.º 87º CIRS), comprovada por atestado médico de incapacidade multiúso.",
    incapacidade90Label: "Incapacidade ≥ 90% (despesa de acompanhamento)",
    atividadeCategoriaBLabel: "Atividade (recibos verdes / Categoria B)",
    atividadeCategoriaBAjuda: "Só relevante se tiver rendimentos de Categoria B (recibos verdes). Define o coeficiente do regime simplificado (art.º 31º CIRS) e a taxa de retenção na fonte (art.º 101º CIRS) usados na Simulação.",
    quotizacaoOrdemLabel: "Quotização anual à ordem profissional (€)",
    quotizacaoOrdemAjuda: "Só se pertencer a uma ordem profissional (ex.: Ordem dos Enfermeiros, Ordem dos Médicos, Ordem dos Engenheiros) e pagar essa quotização diretamente — não é a mesma coisa que a ADSE nem a quotização sindical, e normalmente não aparece no talão de vencimento. Eleva o teto da dedução específica de Categoria A (art.º 25º/4 CIRS). Deixe em branco se não se aplicar.",

    // Encargos com lares (art.º 84º CIRS) — NOVO (24/09/2026, pedido do
    // utilizador). Ver o texto legal completo citado em data/legislacao-2026.js.
    encargosLarLabel: "Encargos anuais com lar/apoio domiciliário (€)",
    encargosLarAjuda: "Apoio domiciliário, lar ou instituição de apoio à terceira idade — para esta pessoa. Dedução de 25%, com teto único de 403,75€ por agregado (não por beneficiário). Confirme o requisito de rendimento do beneficiário. Deixe em branco se não se aplicar.",
    deducaoLaresLabel: "Dedução (lares)",

    // IRS Jovem (art.º 12º-B CIRS) — NOVO (24/09/2026, pedido do utilizador).
    // Ver o texto legal completo citado em data/legislacao-2026.js.
    irsJovemLabel: "Beneficia do regime IRS Jovem",
    irsJovemAjuda: "Isenção parcial de IRS para quem tem até 35 anos, nos primeiros 10 anos com rendimentos das categorias A (trabalho por conta de outrem) ou B (recibos verdes). Precisa de a ter assinalado na própria declaração de IRS (Modelo 3) para valer perante a AT — isto é só a simulação.",
    irsJovemAnoInicioLabel: "ano em que começou a usar o regime (1º ano com rendimentos)",
    irsJovemAnoDoRegime: "Ano do regime:",
    irsJovemIsento: "isento",
    irsJovemFaltaDataNascimento: "Falta a data de nascimento para confirmar a idade.",
    irsJovemForaDaIdade: "Já não é elegível — o limite legal é até aos 35 anos, à data de 31 de dezembro do ano fiscal.",
    irsJovemAnoInicioFuturo: "O ano de início ainda não chegou para o ano fiscal em simulação.",
    irsJovemRegimeEsgotado: "Os 10 anos do regime já foram usados para este ano fiscal.",
    atividadeCategoriaBOpcoes: {
      servicosGeral: "Prestação de serviços (geral)",
      tabelaAnexa151: "Atividade da tabela do art.º 151º (ex.: medicina, enfermagem, engenharia, advocacia...)",
      vendaMercadorias: "Venda de mercadorias / produtos, restauração ou alojamento",
      propriedadeIntelectual: "Propriedade intelectual/industrial / mineração de criptoativos",
      subsidiosNaoExploracao: "Subsídios não destinados à exploração (coeficiente 0,30)",
      subsidiosExploracaoOutros: "Subsídios à exploração e outros rendimentos B (coeficiente 0,10)",
      alojamentoLocalContencao: "Alojamento local em zona de contenção (coeficiente 0,50)",
      servicosEntidadeRelacionada: "Serviços a entidade relacionada/participação qualificada (coeficiente 1,00)",
    },
    despesasComprovadasBLabel: "Despesas comprovadas da atividade B (€/ano)",
    despesasComprovadasBAjuda: "Para coeficientes 0,75/0,35: se as despesas comprovadas ligadas à atividade forem inferiores a 15% do rendimento bruto de serviços, a diferença acresce ao rendimento coletável. Indique o total anual comprovado (faturas da atividade).",
    contribuicoesSsBLabel: "Contribuições obrigatórias SS da atividade B (€/ano)",
    contribuicoesSsBAjuda: "Para coeficientes 0,75/0,35, só a parte que excede 10% do rendimento bruto B deduz ao coletável. Deixe em branco se não se aplicar.",
    dependenteRendimentoLabel: "Rendimento próprio anual do dependente (€)",
    dependenteRendimentoAjuda: "Dependente adulto com rendimento próprio acima do limite legal deixa de ser elegível. Deixe em branco se não tiver rendimentos.",
    residenciaAlternada: "Residência alternada",
    incapazTrabalhar: "Incapaz de trabalhar/prover ao sustento",
    comunhaoHabitacao: "Vive em comunhão de habitação consigo",
    rendimentoDentroLimite: "Rendimento não excede a pensão mínima do regime geral",
    ascendentesTitulo: "Ascendentes a cargo",
    ascendentesCorpo:
      "Pais, avós ou outros ascendentes em comunhão de habitação e com rendimento até à pensão mínima do regime geral: 635€ se for o único ascendente elegível, 525€ cada se houver mais. Assinale as duas condições em cada ascendente; sem confirmação, a simulação assume-as cumpridas e avisa.",
    ascendenteNomePlaceholder: "Nome",
    semAscendentes: "Ainda sem ascendentes registados.",
    adicionarAscendente: "+ Adicionar ascendente",
    removerAscendente: "Remover",
    deducaoAscendenteLabel: "Dedução deste ascendente",
    anoFiscalTitulo: "Ano fiscal ativo",
    anoFiscalCorpo:
      "Os documentos, ajustes e simulações ficam sempre associados a um ano fiscal. Toque num ano para o tornar ativo, comece um novo exercício, ou remova um ano criado por engano.",
    anoAtivoLabel: "ativo",
    usarAno: "Usar",
    removerAno: "Remover",
    novoAno: "+ Começar novo ano",
    adicionarAnoAnteriorLabel: "Ou adicione um ano anterior, para simular retrospetivamente:",
    adicionarAnoAnteriorPlaceholder: "Ano",
    adicionarAnoAnteriorBotao: "Adicionar",
    anoFiscalSemSuporte: "Ainda não há tabela fiscal para esse ano. Anos disponíveis nesta versão",
    confirmarRemoverAno: "Tem a certeza que quer remover o ano",
    confirmarRemoverAnoCorpo: "Isto apaga todos os documentos, ajustes e simulações desse ano.",
    higieneTitulo: "Dados guardados neste dispositivo",
    higieneCorpo:
      "Todos os dados ficam só no seu dispositivo. Recomendamos exportar um backup antes de limpar qualquer coisa.",
    revisaoFiscalPrefixo: "Dados fiscais revistos em",
    revisaoFiscalProxima: "próxima revisão prevista",
    copyrightTexto: "utilizadorel Lanzas — Antecipa, simulador de IRS — todos os direitos reservados.",
    // Histórico de versões (03/09/2026) — pedido simples do utilizador
    // para saber se está na versão mais recente, sem detalhes técnicos.
    versaoAtualPrefixo: "Versão",
    historicoVersoesMostrar: "Ver histórico de versões",
    historicoVersoesEsconder: "Esconder histórico de versões",
    exportarTudo: "Exportar todos os dados (JSON)",
    importarTudo: "Importar dados de um ficheiro (JSON)",
    importarTudoConfirmar:
      "Isto SUBSTITUI todos os dados guardados neste dispositivo pelos do ficheiro escolhido. Não pode ser desfeito. Continuar?",
    importarTudoSucesso: "Dados importados com sucesso. A recarregar a app…",
    importarTudoErro: "Não foi possível importar este ficheiro",
    limparAno: "Limpar dados do ano ",
    limparTudo: "Limpar tudo e recomeçar do zero",
    confirmarLimparAno: "Tem a certeza que quer apagar todos os documentos, ajustes e simulações do ano",
    confirmarLimparTudo:
      "Tem a certeza que quer apagar TODOS os dados da app, incluindo o agregado e as pessoas? Vai ser pedido para configurar tudo de novo.",
    confirmarLimparAvisoBackup: "Esta ação não pode ser desfeita. Considere exportar um backup primeiro.",
    navegacaoTitulo: "Navegação",
    voltarBoasVindas: "Voltar ao ecrã de boas-vindas",

    deducoesTitulo: "Deduções e outros rendimentos",
    deducoesCorpo:
      "Valores anuais do agregado que aproximam a simulação da documento de referência anonimizado. Pode deixar em branco o que não se aplicar — não é preciso preencher tudo.",
    deducoesGuardar: "Os valores ficam gravados automaticamente ao sair de cada campo.",
    // Barra de progresso "dedução correspondente" por categoria
    // (22/09/2026) — mesma ideia do Portal das Finanças/e-Fatura, mas
    // calculada aqui a partir das mesmas regras do motor (ver
    // calcularDeducoesAColeta em engine/calculo-irs.js), atualizada em
    // tempo real enquanto se escreve.
    deducaoBarraLabel: "Dedução correspondente",
    deducaoBarraSemContexto:
      "Estimativa — o valor definitivo só fica confirmado na Simulação, onde já sabemos o escalão de IRS aplicável.",
    deducaoDonativosNota:
      "Dedução de 25%, até 15% da coleta total do ano — como ainda não sabemos a coleta, o valor exato só aparece na Simulação.",
    // Campo PPR por titular (24/09/2026) — ver comentário em
    // ui/ventana-deducoes.js: um input + barra por sujeito passivo, em vez
    // de um único campo do agregado.
    pprTitular1: "1º titular",
    pprTitular2: "2º titular",
    // Redesenho pessoa-primeiro (20/10/2026) — ver comentário no topo de
    // ui/ventana-deducoes.js. Nome genérico para uma tab de dependente
    // sem nome próprio preenchido no agregado (ex.: "Dependente 1").
    deducoesDependenteGenerico: "Dependente",
    deducoesSemPessoas: "Adicione pelo menos um titular em Perfil para começar a preencher as deduções.",
    deducoesAgregadoTitulo: "Do agregado",
    // Bug real corrigido (20/10/2026): o cartão de habitação na secção
    // "Do agregado" reaproveita o campo `habitacao`, que antes vivia
    // dentro de deducoesGrupos.saudeEducacao (quando essa secção incluía
    // saúde/educação do agregado inteiro) — mas assim herdava também o
    // TÍTULO dessa secção antiga ("Saúde, educação e PPR"), que já não
    // faz sentido aqui. Ver tituloChave em GRUPOS_AGREGADO/
    // renderGrupoAgregado (ui/ventana-deducoes.js).
    deducoesHabitacaoTitulo: "Habitação",
    deducoesAgregadoCorpo:
      "Estas categorias não têm um \"dono\" individual no e-Fatura — aplicam-se à casa ou ao agregado como um todo, não a uma pessoa em concreto.",
    deducoesGrupos: {
      // Categorias por pessoa (titular ou dependente) — tal como no
      // e-Fatura real, cada um tem o seu próprio espaço para Despesas
      // Gerais, Saúde e Educação. Os tetos legais continuam a ser do
      // agregado (ver barra, sempre a soma de todos).
      pessoa: {
        despesasGerais: {
          label: "Despesas gerais",
          hint: "Faturas desta pessoa (roupa, combustível, etc.), tal como aparecem no e-Fatura dela. Soma-se às dos restantes membros do agregado para o mesmo teto de 250€ (500€ em casal).",
        },
        saude: {
          label: "Despesas de saúde",
          hint: "Consultas, farmácia, dentista desta pessoa. Dedução de 15%, até 1.000€ no total do agregado.",
        },
        educacao: {
          label: "Despesas de educação",
          hint: "Propinas, livros, material escolar desta pessoa. Dedução de 30%, até 800€ no total do agregado.",
        },
      },
      saudeEducacao: {
        titulo: "Saúde, educação e PPR",
        saude: { label: "Despesas de saúde", hint: "Total anual em faturas de saúde (consultas, farmácia). Dedução de 15%, até 1.000€." },
        saudeDependentes: { label: "Despesas de saúde dos dependentes", hint: "Consultas, dentista, vacinas, farmácia — faturas emitidas com o NIF de um dependente também contam. Soma-se à mesma base e ao mesmo teto acima, não é um plafond à parte." },
        educacao: { label: "Despesas de educação", hint: "Propinas, livros, material escolar. Dedução de 30%, até 800€ (mais nas regiões do interior)." },
        educacaoDependentes: { label: "Despesas de educação dos dependentes", hint: "Propinas, material escolar, comparticipação de comedor escolar — faturas emitidas com o NIF de um dependente também contam. Soma-se à mesma base e ao mesmo teto acima, não é um plafond à parte." },
        ppr: { label: "Entregas para PPR", hint: "Valor entregue no ano para um Plano Poupança-Reforma, por titular. Dedução de 20%, até 300-400€ por titular conforme a idade a 31 de dezembro (pressuposto) — cada um tem o seu próprio teto, não é um valor partilhado do casal." },
        rendasHabitacao: { label: "Rendas de habitação permanente (€/ano)", hint: "Renda de casa própria e permanente (contrato RAU/NRAU ou direito real duradouro), líquida de subsídios. Dedução de 15%, teto geral 900€ em 2026 (reforçado até 1.050€ para baixos rendimentos, com transição estimada). Não acumula com juros." },
        jurosHabitacaoPre2012: { label: "Juros de crédito habitação anterior a 2012 (€/ano)", hint: "Só contratos celebrados até 31/12/2011, habitação própria e permanente. Dedução de 15%, teto 296€ (reforçado até 450€ para baixos rendimentos). Não acumula com rendas — aplica-se a maior dedução." },
        educacaoEstudanteDeslocado: { label: "Estudante deslocado (educação)", hint: "Estudante até 25 anos, instituição a mais de 50 km da residência permanente, arrendatário da habitação no local de estudo e comunicação no Portal até fim de fevereiro. Teto de educação sobe para 1.100€." },
        educacaoRendaEstudanteDeslocado: { label: "Renda do estudante deslocado (€/ano)", hint: "Renda paga pelo estudante deslocado; conta como despesa de educação, componente até 400€ de dedução." },
        educacaoInterior: { label: "Despesas de educação no interior/regiões autónomas (€/ano)", hint: "Parte das despesas de educação realizadas no interior ou regiões autónomas: +10 pontos percentuais, teto 1.000€." },
      },
      familia: {
        titulo: "Despesas gerais familiares",
        corpoHint: "Inclui as suas próprias faturas e as dos dependentes a seu cargo — o limite é por sujeito passivo, não por pessoa do agregado.",
        despesasGerais: { label: "As suas despesas", hint: "Base de incidência (35%) das suas próprias despesas gerais (roupa, combustível, etc.) — o valor que consta do Portal das Finanças, não já a dedução calculada. Até 250€ (500€ em casal)." },
        despesasGeraisDependentes: { label: "Despesas dos dependentes", hint: "Faturas emitidas com o NIF de um dependente também contam. Em guarda partilhada, indique só a sua parte (normalmente 50% — a percentagem acordada entre os dois progenitores). Soma-se ao mesmo limite acima, não é um plafond à parte." },
      },
      exigenciaFatura: {
        titulo: "Exigência de fatura (categorias do e-Fatura)",
        corpoHint:
          "Introduza o valor anual gasto em cada categoria (com IVA incluído), tal como aparece no Portal e-Fatura. O Antecipa aplica a percentagem legal e o teto de 250€/agregado (partilhado entre estas categorias).",
        exigenciaFaturaRestauracao: { label: "Restauração", hint: "Refeições em restaurantes, cafés. Dedução de 15% do IVA." },
        exigenciaFaturaReparacaoAutomovel: { label: "Reparação automóvel", hint: "Oficinas e reparação de veículos. Dedução de 15% do IVA." },
        exigenciaFaturaPassesMensais: { label: "Passes mensais / transportes públicos", hint: "Passes e bilhetes de transportes públicos. Dedução de 100% do IVA (mesmo teto de 250€)." },
        exigenciaFaturaOutras: { label: "Outras (cabeleireiros, hotelaria...)", hint: "Restantes categorias do e-Fatura sujeitas a esta dedução. Dedução de 15% do IVA." },
        exigenciaFaturaImprensa: { label: "Assinaturas de imprensa", hint: "Assinaturas de publicações periódicas. Dedução de 100% do IVA (mesmo teto de 250€)." },
        exigenciaFaturaMedicamentosVeterinarios: { label: "Medicamentos veterinários", hint: "Dedução de 35% do IVA (mesmo teto de 250€)." },
        exigenciaFaturaDesporto: { label: "Desporto / ginásios", hint: "Atividades desportivas e ginásios. Dedução de 30% do IVA (mesmo teto de 250€)." },
        exigenciaFaturaCultura: { label: "Setores culturais (2026)", hint: "Livrarias, teatro/música/dança, salas de espetáculo, bibliotecas/arquivos, museus e sítios históricos. Dedução de 15% do IVA em 2026 (mesmo teto de 250€)." },
      },
      capital: {
        titulo: "Ganhos de capital",
        maisValias: { label: "Mais-valias e rendimentos de capitais não englobados", hint: "Ganhos de capital (ex.: venda de ações) e rendimentos de capitais (juros, dividendos) que não engloba no rendimento global. Tributados à parte, a 28%." },
      },
      outras: {
        titulo: "Outras deduções",
        donativos: { label: "Donativos (mecenato)", hint: "Total anual doado a IPSS, associações ou instituições particulares de solidariedade social. Dedução de 25%, até 15% da coleta." },
        duplaTributacao: { label: "Crédito por dupla tributação internacional", hint: "Imposto pago no estrangeiro sobre rendimento também tributado em Portugal, dedutível nos termos de acordo ou convenção." },
        // NOVO (04/09/2026) — art.º 78º-H CIRS, dedução recente (desde
        // 2025), encontrada no folheto oficial de deduções da AT.
        trabalhoDomestico: {
          label: "Trabalho doméstico",
          hint: "Retribuição paga a trabalhadores domésticos, a mesma declarada à Segurança Social (art.º 78º-H CIRS). Dedução de 5%, até 200€.",
        },
        pensoesAlimentos: { label: "Pensões de alimentos pagas (€/ano)", hint: "Montantes pagos por sentença judicial ou acordo homologado (art.º 83.º-A CIRS). Dedução de 20%, dentro do limite global. O beneficiário não pode integrar o agregado nem gerar outras deduções." },
        encargosLaresColaterais: { label: "Encargos com lares de colaterais até 3.º grau (€/ano)", hint: "Despesas com lar/apoio domiciliário de colaterais até ao 3.º grau. Somam-se aos restantes encargos com lares, teto único de 403,75€ por agregado." },
        participacaoMunicipalPercentagem: { label: "Participação do município no IRS (%)", hint: "Percentagem que o município RETÉM (0% a 5%), não a que devolve. Benefício = (5% − participação) × coleta após deduções. Só com declaração entregue no prazo, pelo domicílio fiscal do 1.º titular. Deixe em branco se não souber (sem benefício)." },
        rendimentoLiberatorioNaoEnglobado: { label: "Rendimento não englobado a taxas liberatórias (€/ano)", hint: "Usado apenas para verificar a exclusão do mínimo de existência. Deixe em branco se não se aplicar." },
      },
      // Não é uma dedução — é um adiantamento de imposto já pago, tal como
      // a retenção na fonte, mas normalmente associado a Categoria B
      // (recibos verdes). Campo novo, confirmado como linha própria (23)
      // de uma documento de referência anonimizado (auditoria de 03/09/2026) —
      // até aqui só as retenções na fonte eram subtraídas ao calcular o
      // resultado final.
      pagamentos: {
        titulo: "Pagamentos por conta já efetuados",
        corpoHint: "Adiantamentos de IRS pagos ao longo do ano (comuns em recibos verdes/Categoria B) — não é uma dedução, reduz diretamente o valor a pagar no final, tal como a retenção na fonte.",
        pagamentosPorConta: { label: "Total de pagamentos por conta este ano", hint: "Soma de todos os adiantamentos de IRS já entregues à AT este ano (ex.: Categoria B, 3 prestações)." },
      },
    },
  },

  // Copy da landing pública (index.html na raiz do site — ver secção
  // "Landing pública" do BRAND.md). Vive aqui por coerência, ainda que a
  // landing seja HTML estático e não carregue este módulo diretamente.
  landing: {
    heroEyebrow: "Para quem já quer saber, não adivinhar",
    heroTitulo: "O seu IRS, um ano antes da hora.",
    heroCorpo:
      "Acompanhe o ano fiscal mês a mês: carregue cada talão e recibo verde assim que chega, e o Antecipa vai apurando o resultado — cada vez mais preciso — até ao que vai realmente pagar ou receber a 31 de dezembro.",
    heroCtaPrimario: "Começar a antecipar",
    heroCtaSecundario: "Ver como funciona",
    heroLegenda: "Simulação real de um agregado com 8 meses carregados",

    confiancaTitulo: "Não é uma média. É a conta aberta, linha a linha.",
    confiancaCorpo:
      "A maioria das calculadoras de IRS adivinha um valor redondo a partir do seu salário. O Antecipa faz o oposto: simula a cadeia de cálculo do IRS — rendimento global, deduções específicas, quociente familiar, deduções à coleta — e mostra-lhe cada linha, com a referência legal ao lado. Âmbito: Portugal continental, residentes; simulação orientativa, não a liquidação oficial.",

    passos: [
      {
        numero: "1",
        titulo: "Carregue o que já tem",
        corpo: "Um talão de vencimento, um recibo verde — o que for chegando, mês a mês. Cada valor fica guardado só no seu dispositivo.",
      },
      {
        numero: "2",
        titulo: "O Antecipa preenche o resto",
        corpo: "Os meses que ainda não chegaram são projetados a partir do que já sabe de si — nunca inventados, sempre etiquetados como projeção.",
      },
      {
        numero: "3",
        titulo: "Veja o resultado, com a conta aberta",
        corpo: "Um valor a pagar ou a devolver, com o desglose completo por trás — e a % do ano que já é real, não projeção.",
      },
    ],

    privacidadeTitulo: "Os seus dados não saem do telemóvel ou do computador",
    privacidadeCorpo:
      "Sem contas, sem servidor, sem terceiros. Tudo o que carregar fica no seu dispositivo — só sai de lá se for você a exportar um PDF e a decidir partilhá-lo.",

    vozTitulo: "Dois cenários. Uma resposta simples.",
    vozDevolver: "Com o que já sabemos, o Estado deve-lhe dinheiro.",
    vozPagar: "Vai faltar pagar. Ainda tem tempo para se preparar.",

    rodapeCta: "Comece a antecipar o seu IRS",
    rodapeCtaBotao: "Abrir o Antecipa",
    rodapeDisclaimer:
      "Simulação orientativa com base nos documentos carregados. Não substitui a declaração oficial de IRS nem aconselhamento fiscal certificado.",
  },
};
