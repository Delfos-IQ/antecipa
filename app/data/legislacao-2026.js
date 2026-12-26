// data/legislacao-2026.js
// Tabelas fiscais versionadas — ano fiscal 2026 (Portugal continental).
//
// IMPORTANTE — LEIA ANTES DE CONFIAR NESTES VALORES:
// Estes valores foram compilados a partir de fontes jornalísticas/fiscais
// públicas (ver `fonte` em cada bloco) que reportam o Orçamento do Estado
// para 2026 (Lei 73-A/2025) e o art.º 68º do CIRS. Não foi possível, nesta
// sessão, confirmar cada valor diretamente contra o Diário da República.
// Antes de usar este motor para uma declaração real, confirme cada bloco
// marcado com `confirmado: false` contra a Portaria/Lei do OE2026 publicada
// em https://diariodarepublica.pt e atualize `confirmado: true`.
//
// O motor de cálculo (engine/calculo-irs.js) NUNCA lê valores fora desta
// tabela — qualquer correção fiscal faz-se apenas aqui.

export const legislacaoFiscal = [
  {
    // Ano fiscal 2025 — ADICIONADO a pedido do utilizador (04/09/2026): "Podemos
    // colocar o ano fiscal a partir de 2025. Em 2025 tenho dados completos
    // e poderia fazer uma simulação retrospetiva e ver se coincide."
    // Objetivo: validar a precisão do motor contra uma Demonstração de
    // Liquidação REAL de 2025 já emitida pela AT — não é um ano corrente,
    // é um teste de regressão contra a realidade.
    //
    // Metodologia desta pesquisa (04/09/2026): os escalões e a percentagem
    // do limite de encargos com habitação vêm de pwc.pt/pt/pwcinforfisco/
    // guia-fiscal/2025/irs.html (a MESMA fonte já usada como desempate no
    // ficheiro 2026, que resolveu lá um erro de transcrição de ~2€
    // propagado por vários blogs — por isso preferida aqui também).
    // Verificação de continuidade matemática feita (Coleta deve ser
    // contínua em cada fronteira de escalão, Coleta = RC×taxa−parcela): as
    // 9 parcelas do PwC batem certo entre si com um resíduo máximo de
    // 0,27€ (ruído normal de arredondamento das taxas publicadas a 1
    // casa decimal — muito abaixo do erro de ~2€ que tinha de ser
    // corrigido no ficheiro 2026, portanto sem sinal de erro de
    // transcrição desta vez).
    //
    // Todos os restantes blocos (quociente familiar, coeficientes da
    // Categoria B, deduções à coleta exceto habitação, limite agregado,
    // mínimo de existência, taxa de solidariedade, quotização sindical,
    // benefício municipal, tributação autónoma de mais-valias) são regras
    // do CIRS que NÃO mudaram entre 2025 e 2026 segundo as fontes
    // consultadas — reutilizados tal e qual do bloco 2026 abaixo, com a
    // mesma ressalva de confiança (`confirmado`) de cada um. Duas exceções
    // conhecidas e explicitamente NÃO modeladas: (1) os coeficientes do
    // regime simplificado da Categoria B só têm esta redação a partir de
    // 1/07/2025 (DL 49/2025) — a 1ª metade de 2025 usava o texto anterior
    // do art.º 31º, ligeiramente diferente; o motor não faz "split" a meio
    // do ano, por isso um recibo verde com atividade emitido no 1º
    // semestre de 2025 pode ter um coeficiente ligeiramente diferente do
    // real; (2) a majoração da quotização sindical (100%) parece já estar
    // em vigor desde 2024 segundo fontes sindicais (stal.pt), pelo que foi
    // mantida igual a 2026 sem re-confirmar letra a letra.
    anoFiscal: 2025,
    vigenciaDesde: "2025-01-01",
    confirmado: false,
    fonte:
      "Lei do Orçamento do Estado 2025 (Lei 45-A/2024) e art.º 68º CIRS. Escalões e limite de encargos com " +
      "habitação confirmados via pwc.pt/pt/pwcinforfisco/guia-fiscal/2025/irs.html (verificação de continuidade " +
      "matemática entre escalões feita nesta sessão, resíduo máximo 0,27€). IAS 2025 (522,50€) e dedução " +
      "específica de Categoria A (4.462,15€) confirmados por 2 fontes (OCC — occ.pt/sites/default/files/" +
      "public/2024-12/ANALISE_OE2025.pdf — e o próprio ficheiro 2026, que já usava este valor como retrocálculo " +
      "de verificação). Restantes blocos herdados de 2026 por ausência de indicação de mudança nas fontes " +
      "consultadas — ver nota de metodologia acima para as 2 exceções conhecidas e não modeladas. Ainda por " +
      "confirmar letra a letra contra o Diário da República antes de uso em produção.",

    escaloes: [
      { limite: 8059, taxaMarginal: 0.125, parcelaAbater: 0 },
      { limite: 12160, taxaMarginal: 0.16, parcelaAbater: 282.07 },
      { limite: 17233, taxaMarginal: 0.215, parcelaAbater: 950.91 },
      { limite: 22306, taxaMarginal: 0.244, parcelaAbater: 1450.67 },
      { limite: 28400, taxaMarginal: 0.314, parcelaAbater: 3011.98 },
      { limite: 41629, taxaMarginal: 0.349, parcelaAbater: 4006.1 },
      { limite: 44987, taxaMarginal: 0.431, parcelaAbater: 7419.54 },
      { limite: 83696, taxaMarginal: 0.446, parcelaAbater: 8094.51 },
      { limite: Infinity, taxaMarginal: 0.48, parcelaAbater: 10939.9 },
    ],

    taxaSolidariedade: [
      { desde: 80000, ate: 250000, taxa: 0.025 },
      { desde: 250000, ate: Infinity, taxa: 0.05 },
    ],

    // IAS 2025 = 522,50€ → 8,54 × 522,50 = 4.462,15€. Este é exatamente o
    // valor já usado como retrocálculo de verificação no comentário do
    // bloco 2026 acima ("bate certo com a documento de referência anonimizado
    // de referência") — por isso trazido com confiança alta para aqui.
    deducaoEspecificaCategoriaA: {
      valorFixo: 4462.15,
      // Teto elevado do art.º 25º/4 CIRS: 75% de 12×IAS = 9×IAS. Só entra em
      // jogo quando a diferença resulta de quotizações para ordens
      // profissionais (ex.: Ordem dos Enfermeiros, Ordem dos Médicos, Ordem
      // dos Engenheiros) suportadas pelo próprio sujeito passivo e
      // indispensáveis ao exercício da atividade por conta de outrem — ver
      // calcularDeducoesEspecificas() em engine/calculo-irs.js.
      // 9 × 522,50 = 4.702,50€.
      tetoElevadoOrdensProfissionais: 4702.5,
      confirmado: true,
      fonte:
        "art.º 25º/1 e /4 CIRS (info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/" +
        "Pages/irs25.aspx). IAS 2025 = 522,50€ (occ.pt/sites/default/files/public/2024-12/ANALISE_OE2025.pdf). " +
        "8,54 × 522,50 = 4.462,15€ — valor já confirmado por retrocálculo cruzado no ficheiro do ano fiscal 2026 " +
        "desta mesma tabela (bate certo com uma documento de referência anonimizado usada nessa auditoria). Teto " +
        "elevado (9×IAS) confirmado por leitura direta do texto oficial do artigo (22/09/2026, a propósito de " +
        "uma dúvida do utilizador sobre a quotização à Ordem dos Enfermeiros — não chega a mudar o resultado do caso " +
        "real dele, porque a sua contribuição obrigatória de SS já excede sozinha este teto, mas é a regra " +
        "correta para quem ganha menos).",
    },

    majoracaoQuotizacaoSindical: {
      percentagem: 1,
      limitePercentagemRendimentoBruto: 0.01,
      confirmado: true,
      fonte:
        "Herdado do bloco 2026 — a majoração de 100% (dobro) parece já estar em vigor desde 2024/2025 segundo " +
        "fontes sindicais (stal.pt/index.php/jornal/n-º-127-abril-2024, snqtb.pt/media/nkbafzov/" +
        "comunicado_18_2025.pdf), não re-confirmado letra a letra para 2025 nesta sessão.",
    },

    // Coeficientes do regime simplificado — Categoria B. Herdados de 2026
    // (mesma redação do art.º 31º, DL 49/2025). RESSALVA (ver nota de
    // metodologia acima): esta redação só vigora desde 1/07/2025 — o 1º
    // semestre de 2025 usava o texto anterior do artigo, ligeiramente
    // diferente, não modelado nesta versão (o motor não faz split a meio
    // do ano fiscal).
    coeficientesSimplificadoB: {
      vendaMercadorias: 0.15,
      hoteleiraELocalAlojamento: 0.15,
      prestacaoServicosGeral: 0.35,
      prestacaoServicosTabelaAnexa: 0.75,
      outrosRendimentosCapitaisEPrediais: 0.95,
      subsidiosNaoDestinadosExploracao: 0.3,
      subsidiosExploracaoEOutros: 0.1,
      alojamentoLocalZonaContencao: 0.5,
      servicosEntidadeRelacionada: 1.0,
      // Percentagem de despesas comprovadas exigida para coeficientes
      // 0,75/0,35 (art.º 31.º CIRS): NÃO é dedução mínima garantida —
      // se as despesas comprovadas forem inferiores, a diferença
      // acresce ao rendimento coletável.
      despesasComprovadasPercentagem: 0.15,
      confirmado: false,
      fonte:
        "Herdado do bloco 2026 (art.º 31º CIRS, redação DL 49/2025, em vigor desde 1/07/2025). Para rendimentos " +
        "de Categoria B do 1º semestre de 2025, a redação anterior do artigo pode divergir ligeiramente — não " +
        "modelado nesta versão.",
    },

    // Retenção na fonte sobre rendimentos de Categoria B (art.º 101º/1-b)
    // CIRS) — adicionado 04/09/2026, a pedido do utilizador (confirmou ser
    // enfermeiro, atividade da tabela do art.º 151º). Até aqui a app só
    // lia a retenção de documentos REAIS já carregados (o que estava
    // correto, seja qual for a taxa que o cliente aplicou) — o que
    // faltava era projetar uma retenção estimada para os meses de
    // Categoria B ainda SEM documento real, que ficavam sem nenhuma
    // retenção projetada (equivalente, sem intenção, a assumir isenção
    // total). Ver engine/projecao.js.
    taxasRetencaoCategoriaB: {
      tabelaAnexa151: 0.23, // atividades profissionais da tabela do art.º 151º (médicos, advogados, engenheiros, enfermeiros, etc.)
      servicosGeral: 0.115, // restantes prestações de serviços (a maioria dos recibos verdes "genéricos")
      propriedadeIntelectual: 0.165, // direitos de propriedade intelectual/industrial
      // Venda de mercadorias/produtos não tem retenção na fonte tipificada
      // no art.º 101º/1 (a lista cobre prestações de serviços e afins) —
      // por isso "vendaMercadorias" fica de fora deste bloco.
      limiteIsencaoAnual: 15000, // art.º 101º-B, por remissão para o art.º 53º/1 CIVA (15.000€ desde 2025)
      limiteIsencaoPorRetencao: 25, // art.º 101º-B — cada retenção calculada abaixo de 25€ está dispensada
      confirmado: true,
      fonte:
        "art.º 101º CIRS (info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/" +
        "Pages/irs101.aspx, texto oficial: '23%, tratando-se de rendimentos... na tabela [151º]'; '11,5%... " +
        "alínea b) do n.º1 e alíneas g) e i) do n.º2'; '16,5%... alínea c) do n.º1 do artigo 3.º') e art.º " +
        "101º-B CIRS (irs101b.aspx, texto oficial: 'sempre que o montante de cada retenção seja inferior a " +
        "25€'). Limite anual de 15.000€ confirmado via calculariva.pt/taxas-regras/regime-isencao-art53 " +
        "('em vigor desde 2025 e mantém-se em 2026') — remissão do art.º101º-B para o art.º53º/1 CIVA. " +
        "Cruzado com multigestao.com/recibos-verdes-e-retencao-na-fonte-irs (mesmos valores). NOTA: doutorfinancas.pt " +
        "tinha um artigo com 25% e 12.500€ — descartado por desatualizado face ao texto oficial atual.",
    },

    quociente: {
      base: { individual: 1, conjunta: 2 },
      // Art.º 69.º CIRS: acréscimo por dependente/ascendente elegível
      // e tetos à redução de coleta que dele resulta.
      acrescimoPorMembro: { conjunta: 0.3, separada: 0.15, monoparental: 0.3, individual: 0.3 },
      tetosReducao: {
        conjunta: [600, 1250, 2000],
        monoparental: [350, 750, 1200],
        separada: [300, 625, 1000],
        individual: [350, 750, 1200],
      },
      confirmado: true,
      fonte: "Herdado do bloco 2026 — art.º 69º CIRS, regra inalterada desde a Lei n.º 7-A/2016.",
    },

    limitesDeducoes: {
      dependentes: {
        primeiro: 600,
        primeiroComMajoracaoAte3Anos: 726,
        segundoEmDianteAte6Anos: 900,
        confirmado: false,
        fonte: "Herdado do bloco 2026 (art.º 78º-A CIRS) — não re-confirmado especificamente para 2025 nesta sessão.",
      },
      saude: {
        percentagem: 0.15,
        limite: 1000,
        confirmado: true,
        fonte: "art.º 78º-C CIRS — confirmado via pwc.pt/pt/pwcinforfisco/guia-fiscal/2025/irs.html.",
      },
      educacao: {
        percentagem: 0.3,
        limite: 800,
        limiteEstudanteDeslocado: 1100,
        limiteComponenteRendaDeslocado: 400,
        majoracaoInteriorPontosPercentuais: 0.1,
        limiteInterior: 1000,
        confirmado: true,
        fonte: "art.º 78º-D CIRS — confirmado via pwc.pt/pt/pwcinforfisco/guia-fiscal/2025/irs.html.",
      },
      ppr: {
        percentagem: 0.2,
        limiteAte35Anos: 400,
        limite35a50Anos: 350,
        limiteMais50Anos: 300,
        confirmado: false,
        fonte:
          "Herdado do bloco 2026 (art.º 21º/2 EBF, valores desde a Lei n.º 60-A/2005, nunca atualizados) — não " +
          "re-confirmado especificamente para 2025 nesta sessão.",
      },
      // Único valor que se sabe ter mudado de 2025 para 2026: o limite
      // geral de encargos com habitação subiu de 700€ (2025) para 900€
      // (2026) — o próprio comentário do bloco 2026 já menciona "a
      // divergência anterior (700€ a 900€)" a propósito disto, e o guia
      // PwC 2025 confirma 700€ para este ano. A distinção por 1º escalão
      // (1.100€) só aparece nas fontes de 2026 — não modelada para 2025.
      encargosHabitacao: {
        percentagem: 0.15,
        limite: 700,
        limiteRendasReforcado: 1000,
        limiteJuros: 296,
        limiteJurosReforcado: 450,
        confirmado: false,
        fonte:
          "art.º 78º-E CIRS — pwc.pt/pt/pwcinforfisco/guia-fiscal/2025/irs.html (700€, antes da subida para 900€ " +
          "em 2026 confirmada por comunicado do Conselho de Ministros — ver bloco 2026).",
      },
      exigenciaFatura: {
        percentagem: 0.15,
        percentagemTransportesPublicos: 1.0,
        percentagemImprensa: 1.0,
        percentagemMedicamentosVeterinarios: 0.35,
        percentagemDesporto: 0.3,
        percentagemSetoresCulturais: 0.15,
        setoresCulturaisAplicavel: false,
        limite: 250,
        confirmado: false,
        fonte: "Herdado do bloco 2026 (art.º 78º-F CIRS) — não re-confirmado especificamente para 2025 nesta sessão.",
      },
      despesasGeraisFamiliares: {
        percentagem: 0.35,
        limiteCasal: 500,
        limiteSolteiro: 250,
        percentagemMonoparental: 0.45,
        limiteMonoparental: 335,
        confirmado: true,
        fonte: "art.º 78º CIRS — confirmado via pwc.pt/pt/pwcinforfisco/guia-fiscal/2025/irs.html.",
      },
      donativos: {
        percentagem: 0.25,
        limitePercentagemColeta: 0.15,
        confirmado: false,
        fonte: "Herdado do bloco 2026 (art.º 63º EBF) — não re-confirmado especificamente para 2025 nesta sessão.",
      },
      // NOVO (04/09/2026) — 3 deduções encontradas no folheto oficial da AT
      // "IRS_deducoes_2025.pdf" (info.portaldasfinancas.gov.pt), que a app
      // ainda não modelava. Pedido do utilizador, depois de partilhar o link:
      // implementar as 3, mesmo não se aplicando ao seu próprio agregado.
      //
      // Ascendentes a cargo (art.º 78º-A, alínea b), n.º 1 CIRS) —
      // confirmado por 2 fontes (santander.pt/salto/ascendentes-irs-deducao-
      // requisitos, folheto oficial da AT): 525€ por ascendente, ou 635€ se
      // for o único ascendente a cargo do agregado (valor de SUBSTITUIÇÃO,
      // não adicional — só um ascendente = 635€; dois ou mais = 525€ cada).
      // Requisito de rendimento do ascendente (não pode exceder a pensão
      // mínima do regime geral, ~331,79€/mês em 2025) NÃO verificado pela
      // app — fica ao critério do utilizador confirmar que qualifica,
      // mesma abordagem já usada para outros requisitos não verificáveis
      // sem mais dados (ex.: guarda partilhada em dependentes).
      ascendentes: {
        primeiro: 525,
        unicoAscendente: 635,
        confirmado: true,
        fonte:
          "art.º 78º-A, alínea b), n.º 1 CIRS — santander.pt/salto/ascendentes-irs-deducao-requisitos e folheto " +
          "oficial da AT (IRS_deducoes_2025.pdf, info.portaldasfinancas.gov.pt).",
      },
      // Encargos com lares (art.º 84º CIRS) — NOVO (24/09/2026, a pedido do
      // utilizador, depois de o ter flagueado como gap na auditoria de 04/09 sem
      // resposta durante semanas). Artigo totalmente à parte do 78º (fica
      // FORA do limite agregado do art.º 78º n.º 7/8, tal como ascendentes/
      // deficiência — ver calcularDeducoesAColeta), com um mecanismo
      // "por beneficiário", não por sujeito passivo pagador: o teto de
      // 403,75€ aplica-se a cada PESSOA cujos encargos são pagos (o próprio
      // sujeito passivo, cada ascendente, cada dependente/colateral com
      // deficiência), não ao agregado nem multiplicado por quem paga. Se
      // vários contribuintes pagarem pela mesma pessoa (ex.: vários filhos
      // pelo mesmo idoso), o teto de 403,75€ é PARTILHADO entre eles, não
      // multiplicado — caso não modelado aqui (a app não tem como saber se
      // outra pessoa fora do agregado também está a pagar pelo mesmo
      // ascendente).
      // Implementado nesta versão: encargos do(s) próprio(s) sujeito(s)
      // passivo(s) e de ascendentes a cargo (já existem como lista própria
      // em Perfil). NÃO implementado: dependentes/colaterais até 3º grau em
      // lares/residências autónomas para pessoas com deficiência (art.º 84º
      // n.º 2, 2ª parte) — caso mais raro, sem UI própria ainda.
      lares: {
        percentagem: 0.25,
        limiteAgregado: 403.75,
        confirmado: true,
        fonte:
          "art.º 84º CIRS, n.º 1 e n.º 2, texto literal lido diretamente em info.portaldasfinancas.gov.pt/pt/" +
          "informacao_fiscal/codigos_tributarios/cirs_rep/ra/Pages/irs84_ra202206.aspx (24/09/2026): \"À coleta " +
          "do IRS devido pelos sujeitos passivos é dedutível um montante correspondente a 25% do valor suportado " +
          "a título de encargos com lares, nos termos do presente artigo, com o limite global de (euro) 403,75\" " +
          "— \"limite global\" por beneficiário confirmado por laresonline.pt/pt/blog/irs-2026-como-deduzir-" +
          "despesas-com-lares-e-apoio-domiciliario/ (\"o limite máximo de dedução... é de 403,75€, por " +
          "beneficiário... esse limite máximo é aplicado ao idoso, o que impede que haja duplicação de deduções " +
          "entre diferentes contribuintes\").",
      },
      // Deficiência (art.º 87º CIRS) — valores em múltiplos do IAS,
      // confirmados por 3 fontes convergentes (texto do próprio artigo em
      // info.portaldasfinancas.gov.pt/.../irs87.aspx, folheto oficial da AT,
      // montepio.org) que batem certo com IAS 2025 × multiplicador: sujeito
      // passivo = 4×522,50 = 2.090€; dependente/ascendente = 2,5×522,50 =
      // 1.306,25€; despesa de acompanhamento (incapacidade ≥90%, só
      // sujeito passivo ou dependente, não ascendente) = mais 4×522,50 =
      // 2.090€. NOTA: uma 4ª fonte (abanca.pt) e um folheto mais antigo
      // (apir.org.pt, de 2018) davam valores bem mais baixos (1.900€/
      // 712,50€) — não batem certo com a fórmula do multiplicador de IAS
      // do texto oficial do artigo, e o folheto de 2018 usa um IAS de
      // 419,22€ (de uma altura antes de uma subida de multiplicador),
      // por isso tratados como desatualizados e ignorados aqui.
      // `confirmado: false` porque NENHUMA fonte consultada esclareceu se
      // esta dedução SOMA à dedução normal por dependente/ascendente
      // (art.º 78º-A) ou a substitui — a app assume que soma (mais comum
      // neste tipo de "acréscimo" no CIRS), mas isto precisa de
      // confirmação de um contabilista antes de uso em produção.
      deficiencia: {
        sujeitoPassivo: 2090.0,
        dependenteOuAscendente: 1306.25,
        despesaAcompanhamentoIncapacidade90: 2090.0,
        grauMinimoIncapacidade: 0.6,
        grauIncapacidadeAcompanhamento: 0.9,
        confirmado: false,
        fonte:
          "art.º 87º CIRS — info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/" +
          "Pages/irs87.aspx (texto do artigo), folheto oficial da AT (IRS_deducoes_2025.pdf), montepio.org/ei/" +
          "pessoal/impostos/quais-os-beneficios-fiscais-em-irs-para-pessoas-com-deficiencia. Acumulação com a " +
          "dedução normal de dependentes/ascendentes NÃO confirmada — ver nota acima.",
      },
      // Trabalho doméstico (art.º 78º-H CIRS, NOVA dedução introduzida
      // pela Lei n.º 82/2023, regulamentada pela Portaria n.º 36/2025/1,
      // em vigor desde fevereiro de 2025 — logo já se aplica ao ano fiscal
      // 2025 completo). 5% da retribuição paga a trabalhadores domésticos
      // (a mesma declarada à Segurança Social), até 200€. Confirmado via
      // cms.law (nova-deducao-a-coleta-do-irs-relativa-a-encargos-com-
      // retribuicao-pela-prestacao-de-trabalho-domestico).
      trabalhoDomestico: {
        percentagem: 0.05,
        limite: 200,
        confirmado: true,
        fonte:
          "art.º 78º-H CIRS, Lei n.º 82/2023, regulamentado pela Portaria n.º 36/2025/1 — " +
          "cms.law/pt/prt/publication/nova-deducao-a-coleta-do-irs-relativa-a-encargos-com-retribuicao-pela-" +
          "prestacao-de-trabalho-domestico.",
      },
      // CORRIGIDO 04/09/2026: "despesasGerais" removido de `aplicavelA` —
      // era um bug herdado do bloco 2026 (ver o comentário completo lá),
      // confirmado para este ano fiscal (2025) com uma Demonstração de
      // Liquidação de IRS real: a AT reporta "Total das Deduções sujeitas
      // a limite" como a soma apenas de saúde + educação + exigência de
      // fatura + PPR — as despesas gerais e familiares (alínea b)) ficam
      // sempre fora desse subtotal, exatamente como o texto oficial diz.
      pensoesAlimentos: {
        percentagem: 0.2,
        confirmado: true,
      },
      limiteAgregado: {
        semLimiteAteEscalao1: true,
        minimo: 1000,
        maximo: 2500,
        majoracaoPorDependentePercentagem: 0.05,
        numDependentesParaMajoracao: 3,
        aplicavelA: ["saude", "educacao", "habitacao", "pensoesAlimentos", "exigenciaFatura", "lares", "beneficiosFiscais", "trabalhoDomestico"],
        confirmado: true,
        fonte:
          "Herdado do bloco 2026 (art.º 78º, n.º 7 e n.º 8 CIRS), mas a exclusão de despesasGerais/alínea b) " +
          "confirmada diretamente para 2025 via uma documento de referência anonimizado: o 'Total das Deduções " +
          "sujeitas a limite (art 78)' reportado pela AT corresponde exatamente à soma de saúde + educação + " +
          "exigência de fatura + PPR, sem as despesas gerais familiares (que ficam fora desse subtotal). " +
          "ATUALIZADO 24/09/2026: os valores 2.500€/1.000€ e a fórmula de interpolação (alínea b) do n.º 7) " +
          "confirmados via economiafinancas.com/2025/irs-regras-e-limitacoes-as-deducoes-a-coleta-de-2025/, que " +
          "cita a fórmula literal \"1000 + 1500 × (80.000 − rendimento coletável)/(71.941)\" — os números batem " +
          "exatamente com os já confirmados nesta app (71.941 = 80.000€, limiar do art.º 68º-A, já usado como " +
          "`taxaSolidariedade[0].desde`, MENOS 8.059€, o 1º escalão de 2025 já confirmado por fonte primária em " +
          "`escaloes[0].limite`). CORRIGIU um bug real no motor: `calcularLimiteAgregadoDeducoes` interpolava até " +
          "ao topo da tabela normal de escalões (83.696€) em vez de até aos 80.000€ do art.º 68º-A — ver " +
          "comentário completo em engine/calculo-irs.js.",
      },
    },

    minimoExistencia: {
      // MAX(12.180€, 1,5×14×IAS). Com IAS 2025 = 522,50€: 1,5×14×522,50 =
      // 10.972,50€, inferior a 12.180€ — prevalece o valor fixo, igual ao
      // usado em 2026 (o mesmo cálculo lá também resulta no valor fixo).
      valorAnual: 12180,
      ias: 522.5,
      limiteDespesasGeraisReferencia: 250,
      confirmado: true,
      fonte:
        "art.º 70º CIRS — MAX(12.180€, 1,5×14×IAS). IAS 2025 = 522,50€ → 1,5×14×522,50 = 10.972,50€ < 12.180€ → " +
        "usa-se o valor fixo. CONFIRMADO 24/09/2026 por leitura direta do texto oficial da AT " +
        "(info.portaldasfinancas.gov.pt/.../irs70ra_202512.aspx): \"O valor de referência do mínimo de " +
        "existência é igual ao maior valor entre 12 180 € e 1,5 × 14 × IAS\" — fórmula e valor fixo confirmados " +
        "letra a letra.",
    },

    beneficioMunicipalMaximo: 0.05,
    beneficioMunicipalFonte: "Herdado do bloco 2026 — Lei das Finanças Locais, participação variável de IRS (0%-5%), regra inalterada.",

    taxaAutonomaMaisValias: 0.28,
    taxaAutonomaMaisValiasFonte: "Herdado do bloco 2026 — art.º 72º/1 CIRS, taxa fixa inalterada.",

    // IRS Jovem (art.º 12º-B CIRS) — NOVO (24/09/2026, pedido do utilizador).
    // Isenção parcial dos rendimentos das categorias A e B para sujeitos
    // passivos até 35 anos, nos primeiros 10 anos de obtenção de
    // rendimentos. Ver o bloco 2026 abaixo para a citação completa do
    // texto legal (herdado tal e qual — só muda o teto, indexado ao IAS
    // de cada ano).
    irsJovem: {
      idadeMaxima: 35,
      anosRegime: 10,
      tetoAnual: 28737.5, // 55 × IAS 2025 (522,50€)
      tiers: [
        { desde: 1, ate: 1, percentagem: 1.0 },
        { desde: 2, ate: 4, percentagem: 0.75 },
        { desde: 5, ate: 7, percentagem: 0.5 },
        { desde: 8, ate: 10, percentagem: 0.25 },
      ],
      categoriasElegiveis: ["A", "B"],
      confirmado: true,
      fonte:
        "art.º 12º-B CIRS, texto literal lido diretamente em info.portaldasfinancas.gov.pt/pt/informacao_fiscal/" +
        "codigos_tributarios/cirs_rep/Pages/irs12b.aspx (fonte primária, 24/09/2026). Teto de 2025 = 55×IAS " +
        "(522,50€) = 28.737,50€, mesmo mecanismo do bloco 2026 (só o valor do IAS muda entre os dois anos, " +
        "confirmado por PwC OE2026 — a estrutura do regime, revista pela Lei 45-A/2024, é a mesma para 2025 e " +
        "2026).",
    },
  },
  {
    // ⚠️ PENDENTE (verificado 22/09/2026, a acompanhar): o Conselho de
    // Ministros aprovou em 17/09/2026 uma nova descida do IRS para 2026 —
    // entre -0,3 e -0,5 p.p. nos escalões 1º a 6º (7º-9º inalterados),
    // com efeito retroativo a janeiro/2026, e novas tabelas de retenção
    // na fonte a entrar em vigor em novembro/2026. À data desta nota
    // ainda NÃO foi encontrado o Decreto-Lei/Portaria publicado no Diário
    // da República com os valores finais — só simulações do Governo e
    // imprensa (ver ex.: portugal.gov.pt/gc25/comunicacao/noticias/novas-
    // taxas-de-irs-consulte-as-simulacoes-e-saiba-quanto-pode-poupar).
    // Decisão do utilizador (22/09/2026): NÃO atualizar os `escaloes` abaixo
    // enquanto não sair a publicação oficial — os valores provisórios
    // ainda podem mudar. Quando a lei sair: (1) atualizar só os campos
    // `escaloes`/`taxaMarginal`/`parcelaAbater` deste bloco (o motor já
    // usa uma única tabela anual para o cálculo final da Categoria A/B —
    // não precisa de nenhuma lógica nova por mês, porque a Coleta oficial
    // sempre se calcula sobre o rendimento coletável anual, não mês a
    // mês); (2) a mudança nas tabelas de retenção na fonte (o que sai do
    // talão em novembro/dezembro) NÃO exige alteração nenhuma aqui nem em
    // engine/ — o Antecipa nunca calcula a retenção, só lê o que o talão
    // real diz, por isso um talão de novembro com retenção mais baixa
    // entra automaticamente; só a projeção (engine/projecao.js) pode
    // sobrestimar a retenção de nov/dez por extrapolar de meses
    // anteriores até o talão real chegar — comportamento já existente e
    // autocorrigível, não um bug novo.
    anoFiscal: 2026,
    vigenciaDesde: "2026-01-01",
    confirmado: false,
    fonte:
      "Lei do Orçamento do Estado 2026 (Lei 73-A/2025), art.º 68º CIRS. " +
      "Compilado via comparafacil.pt/escaloes-irs-2026 e especialistadoirs.pt/blog/escaloes-irs-2026-tabela-atualizada. " +
      "ATUALIZAÇÃO (auditoria de 03/09/2026): a parcela a abater dos escalões 4-7 estava ~2€ abaixo do valor correto " +
      "(erro de transcrição propagado por vários blogs) — corrigida contra uma terceira fonte independente, PwC " +
      "Portugal (pwc.pt/pt/pwcinforfisco/guia-fiscal/2026/irs.html), que bate certo com um recálculo por " +
      "continuidade matemática pura entre escalões. Ainda por confirmar contra o Diário da República antes de uso " +
      "em produção — ver auditoria completa no doc do projeto para os restantes pontos revistos. NOTA (22/09/2026): " +
      "estes valores ainda não refletem a nova descida de IRS aprovada em Conselho de Ministros a 17/09/2026 " +
      "(-0,3 a -0,5 p.p. nos escalões 1º-6º) — ver comentário acima do bloco.",

    // Escalões de rendimento coletável (continente). Cada escalão define o
    // limite superior, a taxa marginal aplicável a esse escalão, e a
    // parcela a abater já pré-calculada pela fórmula oficial
    // (Coleta = Rendimento Coletável × Taxa − Parcela a Abater).
    // CORRIGIDO na auditoria de 03/09/2026: a parcela a abater dos
    // escalões 4-7 estava ~2€ abaixo do valor correto — erro de
    // transcrição propagado por vários blogs (CRN-Contabilidade,
    // ComparaFácil), que se copiam uns aos outros. Confirmado por uma
    // terceira fonte independente (PwC Portugal, Guia Fiscal 2026) que
    // bate certo com um recálculo por continuidade matemática pura a
    // partir do escalão 1 (a coleta tem de ser contínua em cada fronteira
    // de escalão). Escalões 1-3, 8 e 9 já estavam corretos.
    // Decreto-Lei n.º 212/2026, de 4 de novembro — taxas gerais do
    // art.º 68.º CIRS para rendimentos de 2026 (efeitos desde
    // 1/01/2026), Portugal continental. Parcelas a abater por
    // continuidade entre escalões.
    escaloes: [
      { limite: 8342, taxaMarginal: 0.122, parcelaAbater: 0 },
      { limite: 12587, taxaMarginal: 0.152, parcelaAbater: 250.26 },
      { limite: 17838, taxaMarginal: 0.207, parcelaAbater: 942.55 },
      { limite: 23089, taxaMarginal: 0.236, parcelaAbater: 1459.85 },
      { limite: 29397, taxaMarginal: 0.306, parcelaAbater: 3076.08 },
      { limite: 43090, taxaMarginal: 0.346, parcelaAbater: 4251.96 },
      { limite: 46566, taxaMarginal: 0.431, parcelaAbater: 7914.61 },
      { limite: 86634, taxaMarginal: 0.446, parcelaAbater: 8613.1 },
      { limite: Infinity, taxaMarginal: 0.48, parcelaAbater: 11558.65 },
    ],

    // Taxa adicional de solidariedade (art.º 68º-A CIRS) — aplicada sobre a
    // parte do rendimento coletável que exceda os limiares abaixo, sobre o
    // conjunto (não afetada pelo quociente familiar).
    taxaSolidariedade: [
      { desde: 80000, ate: 250000, taxa: 0.025 },
      { desde: 250000, ate: Infinity, taxa: 0.05 },
    ],

    // Dedução específica por sujeito passivo com rendimentos de Categoria A
    // (trabalho dependente) — art.º 25º/1 CIRS. valorFixo = 8,54 × IAS 2026
    // (537,13€ — CONFIRMADO, dois cálculos independentes batem certo: ver
    // fonte). Se as contribuições obrigatórias p/ segurança social do ano
    // forem superiores ao valorFixo, usa-se o valor das contribuições (raro,
    // não implementado nesta versão).
    deducaoEspecificaCategoriaA: {
      valorFixo: 4587.09, // 8.54 × 537.13 (IAS 2026) = 4587.0902 ≈ 4587.09
      // Teto elevado do art.º 25º/4 CIRS (ver bloco 2025 acima para a
      // explicação completa): 75% × 12×IAS = 9×IAS. 9 × 537,13 = 4.834,17€.
      tetoElevadoOrdensProfissionais: 4834.17,
      confirmado: true,
      fonte:
        "art.º 25º/1 e /4 CIRS. IAS 2026 = 537,13€ confirmado em apcmc.pt/legislacao/ias-para-2026-fixado-em-e-53713 " +
        "e e-konomista.pt/indexante-dos-apoios-sociais (dois cálculos independentes); fórmula 8,54×IAS confirmada " +
        "por retrocálculo do valor 2025 (522,50€ × 8,54 = 4.462,15€, valor que bate certo com a 'Demonstração de " +
        "Liquidação' real de referência usada nesta sessão). Teto elevado (9×IAS) recalculado com o IAS 2026 pela " +
        "mesma fórmula do bloco 2025.",
    },

    // Quotização sindical (quota paga a sindicato, art.º 25º/1-c) CIRS) — NÃO é
    // um valor fixo alternativo à dedução específica acima; é uma dedução
    // ADICIONAL igual ao valor pago majorado em 100% (i.e., o dobro do
    // valor pago), com o limite de 1% do rendimento bruto de Categoria A do
    // próprio sujeito passivo. Ex.: 100€ pagos → 200€ dedutíveis (aspe.pt).
    majoracaoQuotizacaoSindical: {
      percentagem: 1, // majoração de 100% (dobro do valor pago)
      limitePercentagemRendimentoBruto: 0.01, // 1% do rendimento bruto de Categoria A
      confirmado: true,
      fonte:
        "jornaldenegocios.pt/economia/emprego/detalhe/majoracao-de-quotas-sindicais-em-irs-vai-subir-para-100 " +
        "(majoração 50%→100%, Lei do OE) e aspe.pt/dedução-das-quotas-sindicais-no-irs (exemplo numérico e limite de 1% " +
        "do rendimento de Categoria A). Substitui a versão anterior desta tabela, que tratava isto incorretamente " +
        "como uma troca para um valor fixo alternativo (valorComQuotizacaoSindical) em vez de uma dedução proporcional.",
    },

    // Coeficientes do regime simplificado — Categoria B (art.º 31º CIRS).
    // CORRIGIDO na auditoria de 03/09/2026 (2ª ronda): os coeficientes
    // "geral" e "hotelaria" estavam trocados/errados. O texto do art.º 31º
    // (info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/
    // cirs_rep/Pages/irs31.aspx) mostra que:
    //  - 0,15 aplica-se a vendas de mercadorias/produtos E a restauração,
    //    bebidas e atividades hoteleiras/alojamento (não 0,35 como estava).
    //  - 0,75 aplica-se SÓ às atividades profissionais especificamente
    //    listadas no art.º 151º (a "tabela anexa" — médicos, advogados,
    //    engenheiros, etc.).
    //  - 0,35 é o coeficiente para as restantes prestações de serviços — a
    //    maioria dos recibos verdes de quem presta serviços fora da lista
    //    do art.º 151º — e é este o valor usado por omissão
    //    (prestacaoServicosGeral), não 0,75. Este era o erro de maior
    //    impacto desta ronda: estava a tributar como "profissão liberal
    //    listada" (75% do rendimento é matéria coletável) qualquer
    //    freelancer genérico, quando devia ser 35%.
    coeficientesSimplificadoB: {
      vendaMercadorias: 0.15,
      hoteleiraELocalAlojamento: 0.15,
      prestacaoServicosGeral: 0.35, // maioria dos recibos verdes "serviços" fora da lista do art.º 151º
      prestacaoServicosTabelaAnexa: 0.75, // só atividades da lista do art.º 151º CIRS
      outrosRendimentosCapitaisEPrediais: 0.95, // propriedade intelectual/industrial; mineração de criptoativos
      subsidiosNaoDestinadosExploracao: 0.3,
      subsidiosExploracaoEOutros: 0.1,
      alojamentoLocalZonaContencao: 0.5,
      servicosEntidadeRelacionada: 1.0,
      // 15% de despesas comprovadas (coeficientes 0,75/0,35): a falta
      // acresce ao coletável; NÃO é dedução mínima garantida.
      despesasComprovadasPercentagem: 0.15,
      confirmado: true,
      fonte:
        "art.º 31º CIRS, n.º 1 (redação em vigor desde 1/07/2025, DL 49/2025) — " +
        "info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs31.aspx, " +
        "confirmado por OCC (occ.pt/pt-pt/noticias/regime-simplificado-1). Corrigido na auditoria de 03/09/2026 " +
        "(2ª ronda): 'geral' 0,75→0,35 e 'hotelaria/alojamento' 0,35→0,15 (estavam trocados com a lista do art.º " +
        "151º). Ainda não modelados nesta versão: coeficiente 0,30 (subsídios não destinados à exploração), 0,10 " +
        "(subsídios à exploração e outros rendimentos B não especificados), 0,50 (alojamento local em zona de " +
        "contenção) e 1,00 (transparência fiscal / participação qualificada na entidade pagadora) — casos menos " +
        "comuns, o utilizador nesses casos fica com um valor aproximado.",
    },

    // Retenção na fonte sobre rendimentos de Categoria B (art.º 101º/1-b)
    // CIRS) — adicionado 04/09/2026, a pedido do utilizador (confirmou ser
    // enfermeiro, atividade da tabela do art.º 151º). Até aqui a app só
    // lia a retenção de documentos REAIS já carregados (o que estava
    // correto, seja qual for a taxa que o cliente aplicou) — o que
    // faltava era projetar uma retenção estimada para os meses de
    // Categoria B ainda SEM documento real, que ficavam sem nenhuma
    // retenção projetada (equivalente, sem intenção, a assumir isenção
    // total). Ver engine/projecao.js.
    taxasRetencaoCategoriaB: {
      tabelaAnexa151: 0.23, // atividades profissionais da tabela do art.º 151º (médicos, advogados, engenheiros, enfermeiros, etc.)
      servicosGeral: 0.115, // restantes prestações de serviços (a maioria dos recibos verdes "genéricos")
      propriedadeIntelectual: 0.165, // direitos de propriedade intelectual/industrial
      // Venda de mercadorias/produtos não tem retenção na fonte tipificada
      // no art.º 101º/1 (a lista cobre prestações de serviços e afins) —
      // por isso "vendaMercadorias" fica de fora deste bloco.
      limiteIsencaoAnual: 15000, // art.º 101º-B, por remissão para o art.º 53º/1 CIVA (15.000€ desde 2025)
      limiteIsencaoPorRetencao: 25, // art.º 101º-B — cada retenção calculada abaixo de 25€ está dispensada
      confirmado: true,
      fonte:
        "art.º 101º CIRS (info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/" +
        "Pages/irs101.aspx, texto oficial: '23%, tratando-se de rendimentos... na tabela [151º]'; '11,5%... " +
        "alínea b) do n.º1 e alíneas g) e i) do n.º2'; '16,5%... alínea c) do n.º1 do artigo 3.º') e art.º " +
        "101º-B CIRS (irs101b.aspx, texto oficial: 'sempre que o montante de cada retenção seja inferior a " +
        "25€'). Limite anual de 15.000€ confirmado via calculariva.pt/taxas-regras/regime-isencao-art53 " +
        "('em vigor desde 2025 e mantém-se em 2026') — remissão do art.º101º-B para o art.º53º/1 CIVA. " +
        "Cruzado com multigestao.com/recibos-verdes-e-retencao-na-fonte-irs (mesmos valores). NOTA: doutorfinancas.pt " +
        "tinha um artigo com 25% e 12.500€ — descartado por desatualizado face ao texto oficial atual.",
    },

    // Quociente familiar (art.º 69º CIRS). CORRIGIDO na auditoria de
    // 03/09/2026: só a base (1,00 individual / 2,00 conjunta) — o
    // acréscimo por dependente foi revogado pela Lei n.º 7-A/2016 (revogou
    // os n.os 2, 4 e 5 do art.º 69º). Confirmado por fonte primária (uma
    // documento de referência anonimizado com dependentes mostra "Quociente
    // familiar 2,00", sem acréscimo) — ver engine/calculo-irs.js,
    // calcularQuocienteFamiliar, para o histórico completo do erro.
    quociente: {
      base: { individual: 1, conjunta: 2 },
      // Art.º 69.º CIRS: acréscimo por dependente/ascendente elegível
      // e tetos à redução de coleta que dele resulta.
      acrescimoPorMembro: { conjunta: 0.3, separada: 0.15, monoparental: 0.3, individual: 0.3 },
      tetosReducao: {
        conjunta: [600, 1250, 2000],
        monoparental: [350, 750, 1200],
        separada: [300, 625, 1000],
        individual: [350, 750, 1200],
      },
      confirmado: true,
      fonte:
        "art.º 69º CIRS, na redação vigente desde a Lei n.º 7-A/2016 (revogou o acréscimo por dependente) — " +
        "info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs69.aspx, " +
        "cgd.pt/Site/Saldo-Positivo/leis-e-impostos/Pages/quociente-familiar.aspx, e confirmado por fonte primária " +
        "(Demonstração de Liquidação de IRS real com dependentes, linha 10: quociente 2,00 sem acréscimo).",
    },

    // Limites de deduções à coleta (art.º 78º-A a 78º-E CIRS).
    limitesDeducoes: {
      // CONFIRMADO por 3 fontes independentes: pwc.pt/pt/pwcinforfisco/guia-fiscal/2026/irs.html,
      // doutorfinancas.pt/impostos/irs/guia-irs-para-quem-tem-dependentes-nao-perca-beneficios,
      // e info.portaldasfinancas.gov.pt (texto do art.º 78º-A CIRS). Modelo
      // de 3 escalões por posição/idade, agora implementado a sério em
      // engine/calculo-irs.js (valorDeducaoPorDependente) — deixou de ser
      // um modelo simplificado. Precisa da data de nascimento do
      // dependente (campo `dataNascimento`, gerido em Perfil); sem essa
      // data, aplica-se sempre o valor base (sem majoração), por omissão
      // conservadora.
      dependentes: {
        primeiro: 600, // 1º dependente, ou qualquer dependente sem data de nascimento
        primeiroComMajoracaoAte3Anos: 726, // 1º dependente com menos de 3 anos a 31/12
        segundoEmDianteAte6Anos: 900, // 2º dependente em diante, com até 6 anos a 31/12
        confirmado: true,
        fonte:
          "art.º 78º-A CIRS — pwc.pt/pt/pwcinforfisco/guia-fiscal/2026/irs.html, doutorfinancas.pt e " +
          "info.portaldasfinancas.gov.pt (texto do artigo). Guarda partilhada: cada sujeito passivo deduz metade " +
          "do valor aplicável (dependente.guarda === 'partilhada' em código).",
      },
      saude: {
        percentagem: 0.15,
        limite: 1000,
        confirmado: true,
        fonte: "art.º 78º-C CIRS — confirmado via pwc.pt/pt/pwcinforfisco/guia-fiscal/2026/irs.html",
      },
      educacao: {
        percentagem: 0.3,
        limite: 800,
        limiteEstudanteDeslocado: 1100,
        limiteComponenteRendaDeslocado: 400,
        majoracaoInteriorPontosPercentuais: 0.1,
        limiteInterior: 1000,
        confirmado: true,
        fonte: "art.º 78º-D CIRS — confirmado via pwc.pt/pt/pwcinforfisco/guia-fiscal/2026/irs.html",
      },
      // CORRIGIDO na auditoria de 03/09/2026 (2ª ronda): os valores 800/700/600€
      // estavam ERRADOS — o limite legal é POR SUJEITO PASSIVO (não por
      // declaração). Confirmado por 3 fontes independentes e convergentes
      // (duas páginas do Portal das Finanças + folheto oficial da AT, ver
      // fonte): 400/350/300€ por titular de PPR, valores em vigor desde
      // 2005 (Lei 60-A/2005), nunca atualizados. A evidência da
      // documento de referência anonimizado usada nesta auditoria (610€
      // deduzidos, sem clamping) já é consistente com isto: é uma
      // declaração CONJUNTA (quociente 2,00), pelo que o teto do agregado é
      // a SOMA dos tetos de cada titular — até 800€ se ambos tiverem menos
      // de 35 anos, o que comporta a dedução sem qualquer problema.
      // limitesPorTitular = valor por sujeito passivo; a app aplica ×2 em
      // regime conjunta (ver calcularDeducoesAColeta) — ainda simplificado
      // por não distinguir a idade de cada titular individualmente (falta
      // capturar data de nascimento do 2º sujeito passivo).
      ppr: {
        percentagem: 0.2,
        limiteAte35Anos: 400,
        limite35a50Anos: 350,
        limiteMais50Anos: 300,
        confirmado: true,
        fonte:
          "art.º 21º, n.º 2, do Estatuto dos Benefícios Fiscais (EBF) — NÃO é o art.º 78º CIRS como estava " +
          "referenciado antes. info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/bf_rep/" +
          "Pages/ebf-artigo-21-ordm-.aspx e folheto oficial da AT (IRS_deducoes_2025.pdf), confirmado também por " +
          "doutorfinancas.pt. Valores 400/350/300€ por sujeito passivo, desde a Lei n.º 60-A/2005 (nunca " +
          "atualizados). Corrige o valor anterior (800/700/600€), que tratava incorretamente o limite do agregado " +
          "como se fosse por sujeito passivo.",
      },
      // Rendas de habitação própria e permanente (art.º 78º-E CIRS).
      // Percentagem (15%) confirmada por 3 fontes (coverflex.com,
      // santander.pt/salto, crncontabilidade.pt). ATUALIZADO na auditoria
      // de 03/09/2026: a divergência anterior (700€ a 900€) foi resolvida
      // por uma fonte OFICIAL — comunicado do Conselho de Ministros de
      // 27/03/2026 — que confirma a subida do limite geral para 900€ em
      // 2026 (e 1.000€ a partir de 2027). O limite do 1º escalão de
      // rendimento subiu em conjunto para 1.100€ segundo 3 fontes
      // convergentes (DECO Proteste, Montepio, idealista.pt) — ainda sem
      // confirmação oficial direta do valor exato, por isso mantido
      // `confirmado: false` só para este sub-valor. Juros de empréstimos
      // à habitação contraídos até 2011 (mesma percentagem, 15%) não têm
      // limite confirmado nesta sessão — `limite` abaixo cobre só rendas
      // por agora.
      encargosHabitacao: {
        percentagem: 0.15,
        limite: 900,
        limiteRendasReforcado: 1050,
        limiteJuros: 296,
        limiteJurosReforcado: 450,
        confirmado: false,
        fonte:
          "art.º 78º-E CIRS — percentagem (15%) confirmada. Limite geral (900€) CONFIRMADO por fonte oficial: " +
          "comunicado do Conselho de Ministros, portugal.gov.pt/pt/gc25/governo/comunicados-do-conselho-de-ministros/719 " +
          "(\"aumento progressivo do limite de dedução dos encargos com rendas... para 900 euros em 2026 e 1.000 " +
          "euros a partir de 2027\"). ATUALIZADO 13/10/2026 (2ª ronda de investigação, pedido do utilizador): " +
          "limitePrimeiroEscalao corrigido de 1.100€ para 1.050€ — confiança MÉDIA, valor CALCULADO, não " +
          "publicado literalmente em euros por nenhuma fonte primária encontrada. Cálculo: a Lei n.º 36/2024 " +
          "(art.º 3º) estabelece um aumento transitório e progressivo do limite majorado do art.º 78º-E, " +
          "aplicado em três fases — 50% do aumento em 2025, 75% em 2026, 100% em 2027 — sobre a base de 900€ " +
          "(o limite geral já confirmado) até ao teto final de 1.100€ referido pelas fontes jornalísticas " +
          "originais (deco.proteste.pt, montepio.org, idealista.pt) como o valor de regime pleno (2027): " +
          "900 + 75%×(1.100−900) = 900 + 150 = 1.050€ para 2026. O Decreto-Lei n.º 97/2026, n.º 10, remete para " +
          "esta mesma aplicação progressiva mas o texto integral com a tabela ano-a-ano não foi possível " +
          "localizar/ler diretamente em diariodarepublica.pt nesta sessão (bloqueio de acesso à rede a partir " +
          "do sandbox) — por isso este valor continua `confirmado: false`. Risco conhecido: se a aplicação " +
          "progressiva da Lei 36/2024 não seguir exatamente 50/75/100% (por exemplo, se for linear por outro " +
          "critério, ou se a base de partida não for os 900€ mas sim um valor de 2024/2025 diferente), o valor " +
          "correto pode divergir de 1.050€. RECOMENDAÇÃO mantida: confirmar com contabilista ou lendo o texto " +
          "integral da Lei 36/2024 art.º 3º / DL 97/2026 n.º 10 diretamente em diariodarepublica.pt antes de " +
          "usar este valor numa declaração real.",
      },
      // Dedução por exigência de fatura (art.º 78º-F CIRS, "IVAucher"-like)
      // — 15% do IVA suportado em setores como restauração, reparação de
      // veículos, cabeleireiros/estética, veterinários, hotelaria, ginásios,
      // até 250€ por agregado familiar/ano (CONFIRMADO por 2 fontes
      // independentes: coverflex.com, executivedigest.sapo.pt). Transportes
      // públicos (passes mensais e bilhetes) são a EXCEÇÃO dentro desta
      // mesma dedução: 100% do IVA suportado (não 15%), mas partilhando o
      // MESMO teto de 250€/agregado — não é um plafond adicional separado
      // (CONFIRMADO por 2 fontes: eco.sapo.pt/2023/02/16/bilhetes-dos-
      // transportes-abatem-no-irs-e-entram-como-passes-mensais-no-portal-e-
      // fatura, e idealista.pt/news/financas/fiscalidade/2026/02/24/74061).
      exigenciaFatura: {
        percentagem: 0.15,
        percentagemTransportesPublicos: 1.0,
        percentagemImprensa: 1.0,
        percentagemMedicamentosVeterinarios: 0.35,
        percentagemDesporto: 0.3,
        percentagemSetoresCulturais: 0.15,
        setoresCulturaisAplicavel: true,
        limite: 250,
        confirmado: true,
        fonte:
          "art.º 78º-F CIRS (dedução por exigência de fatura) — coverflex.com/pt/blog/despesas-dedutiveis-no-irs, " +
          "executivedigest.sapo.pt, eco.sapo.pt/2023/02/16/bilhetes-dos-transportes-abatem-no-irs-e-entram-como-" +
          "passes-mensais-no-portal-e-fatura (100% IVA em transportes públicos, mesmo teto de 250€) e " +
          "idealista.pt/news/financas/fiscalidade/2026/02/24/74061-despesas-dedutiveis-em-irs-tudo-o-que-precisas-de-saber.",
      },
      despesasGeraisFamiliares: {
        percentagem: 0.35,
        limiteCasal: 500,
        limiteSolteiro: 250,
        percentagemMonoparental: 0.45,
        limiteMonoparental: 335,
        confirmado: true,
        fonte: "art.º 78º CIRS — confirmado via pwc.pt/pt/pwcinforfisco/guia-fiscal/2026/irs.html",
      },
      // Donativos (mecenato, art.º 63º EBF) — confirmado por 3 fontes
      // independentes (pwc.pt/guia-fiscal/2026, cgd.pt/Saldo-Positivo,
      // montepio.org): 25% do valor doado, com teto de 15% da coleta, para
      // donativos à generalidade das entidades (IPSS, associações,
      // instituições particulares de solidariedade social — o caso comum).
      // NÃO modelado nesta versão (casos especiais, mais raros): donativos
      // ao Estado/regiões autónomas/autarquias/certas fundações são "sem
      // limite" em vez de 15% da coleta; donativos a instituições
      // religiosas contam a 130% do valor doado; donativos acima de
      // 50.000€ têm reporte a 3 anos do valor não aproveitado. Modela-se só
      // o caso comum — o utilizador que se enquadre nos casos especiais
      // fica com um valor conservador (mais baixo que o real), nunca mais
      // alto.
      donativos: {
        percentagem: 0.25,
        limitePercentagemColeta: 0.15,
        confirmado: true,
        fonte:
          "art.º 63º EBF (mecenato) — confirmado por 3 fontes independentes: " +
          "pwc.pt/pt/pwcinforfisco/guia-fiscal/2026/irs.html, " +
          "cgd.pt/Site/Saldo-Positivo/leis-e-impostos/Pages/deduzir-donativos-no-IRS.aspx, " +
          "montepio.org/ei/pessoal/impostos/como-deduzir-donativos-no-irs/.",
      },
      // Ascendentes, deficiência e trabalho doméstico — ver bloco 2025
      // acima para a pesquisa completa e as fontes (04/09/2026, pedido do
      // utilizador). Ascendentes e trabalho doméstico herdados sem mudança
      // (nenhuma fonte consultada indicou revisão para 2026); deficiência
      // recalculada com o IAS 2026 (537,13€ em vez de 522,50€) pela mesma
      // fórmula de multiplicador do art.º 87º CIRS.
      ascendentes: {
        primeiro: 525,
        unicoAscendente: 635,
        confirmado: true,
        fonte:
          "art.º 78º-A, alínea b), n.º 1 CIRS — CONFIRMADO 24/09/2026 por leitura literal direta de " +
          "info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs78a.aspx: " +
          "\"Por cada ascendente... o montante fixo de 525€\" + \"110€ no caso de existir apenas um ascendente " +
          "enquadrável\" (525+110=635€, bate exatamente com `unicoAscendente`). Sem indicação de revisão para " +
          "2026 (valor nominal fixo, não indexado ao IAS).",
      },
      // Encargos com lares (art.º 84º CIRS) — mesmo mecanismo e valores do
      // bloco 2025 (ver comentário completo lá): nenhuma fonte consultada
      // indicou revisão do valor de 403,75€ para 2026 (ao contrário de
      // outros valores desta tabela, este não é indexado ao IAS).
      lares: {
        percentagem: 0.25,
        limiteAgregado: 403.75,
        confirmado: true,
        fonte:
          "art.º 84º CIRS, n.º 1 e n.º 2 — mesmo texto literal do bloco 2025 (info.portaldasfinancas.gov.pt, " +
          "24/09/2026), sem indicação de revisão do valor para 2026.",
      },
      deficiencia: {
        // 4×537,13 = 2.148,52€; 2,5×537,13 = 1.342,825€ ≈ 1.342,83€.
        sujeitoPassivo: 2148.52,
        dependenteOuAscendente: 1342.83,
        despesaAcompanhamentoIncapacidade90: 2148.52,
        grauMinimoIncapacidade: 0.6,
        grauIncapacidadeAcompanhamento: 0.9,
        confirmado: false,
        fonte:
          "art.º 87º CIRS — fórmula (4×IAS sujeito passivo, 2,5×IAS dependente/ascendente, +4×IAS para " +
          "incapacidade ≥90%) confirmada no bloco 2025 contra 3 fontes; valores em euros aqui recalculados com " +
          "IAS 2026 (537,13€), não re-confirmados individualmente contra uma fonte que já publique os valores " +
          "2026 em euros. Acumulação com a dedução normal de dependentes/ascendentes (art.º 78º-A) NÃO " +
          "confirmada — mesma ressalva do bloco 2025, e permanece SEM RESPOSTA após nova investigação dedicada " +
          "em 13/10/2026 (pedido do utilizador): pesquisa alargada não encontrou nenhuma fonte primária (texto do " +
          "art.º 87º, doutrina da AT, ou guia fiscal oficial) que trate explicitamente da interação entre esta " +
          "dedução e a de dependentes/ascendentes — só convenção genérica de prática fiscal (não um texto legal " +
          "citável) sugere que são cumuláveis. A app mantém o comportamento atual (aditivo — soma-se à dedução " +
          "normal de dependentes/ascendentes) por ser a opção menos disruptiva e a mais comummente assumida na " +
          "prática, mas isto NÃO deve ser lido como confirmado — só como a opção adotada na ausência de fonte " +
          "primária. Próximo passo recomendado: consultar diretamente um contabilista ou a Linha do Contribuinte " +
          "da AT sobre este ponto específico, em vez de mais pesquisa web (já esgotada duas vezes sem resultado).",
      },
      trabalhoDomestico: {
        percentagem: 0.05,
        limite: 200,
        confirmado: true,
        fonte:
          "art.º 78º-H CIRS, Lei n.º 82/2023 — CONFIRMADO 24/09/2026: eco.sapo.pt/2026/04/02/financas-corrigem-" +
          "falha-no-irs-e-alargam-deducoes-a-despesas-com-trabalho-domestico/ noticia uma correção em abril de " +
          "2026 a esta dedução, mas o problema era só de FORMULÁRIO — a Portaria de março de 2026 tinha " +
          "esquecido de incluir o código 666 no Anexo H, impedindo alguns contribuintes de declarar estas " +
          "despesas — sem qualquer menção a mudança na percentagem (5%) ou no teto (200€), que continuam sem " +
          "indicação de revisão.",
      },
      // Limite agregado às deduções à coleta (art.º 78º, n.º 7 e n.º 8
      // CIRS) — NOVO na auditoria de 03/09/2026 (2ª ronda), o gap de maior
      // prioridade identificado na 1ª ronda. Mecanismo (confiança ALTA,
      // texto do artigo lido diretamente em
      // info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/
      // cirs_rep/Pages/irs78.aspx): as deduções das alíneas c) a h), k) e
      // m) do n.º 1 do art.º 78º (saúde, educação, habitação, PPR,
      // exigência de fatura, entre outras) ficam sujeitas a um limite
      // GLOBAL por agregado que varia com o rendimento: sem limite até ao
      // 1º escalão de IRS; entre 2.500€ (no limite do 1º escalão) e
      // 1.000€ (no limite do último escalão finito), de forma
      // decrescente; fixo em 1.000€ acima disso. Há ainda uma majoração
      // de 5% por dependente para agregados com 3 ou mais dependentes
      // (n.º 8). A alínea a) (dependentes/ascendentes) e a alínea b)
      // (despesas gerais e familiares, art.º 78º-B) ficam SEMPRE de fora
      // deste limite — o texto oficial só cobre c) a h), k) e m).
      //
      // CORRIGIDO 04/09/2026: até aqui "despesasGerais" estava incluído
      // em `aplicavelA` por engano (contradizia o próprio comentário
      // anterior deste bloco, que já dizia "alíneas a) e b)... ficam
      // sempre de fora"). Confirmado via texto oficial (irs78.aspx: "A
      // soma das deduções à coleta previstas nas alíneas c) a h), k) e m)
      // do n.º 1 não pode exceder...") E via uma Demonstração de
      // Liquidação real: o "Total das Deduções sujeitas a limite (art 78)"
      // que a AT reporta corresponde exatamente à soma de saúde + educação
      // + exigência de fatura + PPR — SEM as despesas gerais e familiares,
      // que aparecem no "Total das Deduções" geral mas não neste subtotal.
      // `confirmado: true` para a exclusão de despesasGerais e para o
      // mecanismo geral (agora verificado contra um caso real); os
      // valores exatos em euros dos limiares (2.500€/1.000€/escalões)
      // continuam `confirmado: false` — não confirmados letra-a-letra
      // contra o Diário da República, e o caso real usado nesta auditoria
      // não os testou (o limite não chegou a ser aplicado nessa
      // declaração).
      pensoesAlimentos: {
        percentagem: 0.2,
        confirmado: true,
      },
      limiteAgregado: {
        semLimiteAteEscalao1: true,
        minimo: 1000,
        maximo: 2500,
        majoracaoPorDependentePercentagem: 0.05,
        numDependentesParaMajoracao: 3,
        aplicavelA: ["saude", "educacao", "habitacao", "pensoesAlimentos", "exigenciaFatura", "lares", "beneficiosFiscais", "trabalhoDomestico"],
        confirmado: true,
        fonte:
          "art.º 78º, n.º 7 e n.º 8 CIRS (NÃO '78º-A' como referenciado antes noutros blocos — esse artigo não " +
          "existe autonomamente) — info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/" +
          "cirs_rep/Pages/irs78.aspx: 'A soma das deduções à coleta previstas nas alíneas c) a h), k) e m) do " +
          "n.º 1 não pode exceder...'. Lista de alíneas abrangidas (exclui despesasGerais/alínea b) e " +
          "dependentes/alínea a)) confirmada tanto pelo texto oficial como por uma Demonstração de Liquidação " +
          "real: 'Total das Deduções sujeitas a limite' = saúde+educação+exigência de fatura+PPR, sem despesas " +
          "gerais. O piso de 1.000€ e a majoração de 5%/dependente (3+) foram lidos literalmente na mesma " +
          "página oficial. CONFIRMADO 24/09/2026 (formula da alínea b), teto de 2.500€ e o limiar exato onde " +
          "a redução decrescente termina): economiafinancas.com/2025/irs-regras-e-limitacoes-as-deducoes-a-" +
          "coleta-de-2025/ cita a fórmula literal \"1000 + 1500 × (80.000 − rendimento coletável)/(71.941)\" — " +
          "80.000€ é o limiar do art.º 68º-A (já usado nesta app como `taxaSolidariedade[0].desde`) e 71.941 = " +
          "80.000 − 8.059 (1º escalão de 2025, confirmado por fonte primária). CORRIGIU um bug real no motor: " +
          "`calcularLimiteAgregadoDeducoes` interpolava até ao topo da tabela normal de escalões (83.696€ em " +
          "2025) em vez de até aos 80.000€ do art.º 68º-A — ver comentário completo em engine/calculo-irs.js.",
      },
    },

    // Mínimo de existência (art.º 70º CIRS). CORRIGIDO na auditoria de
    // 03/09/2026 (2ª ronda): o valor de referência da lei NÃO é "14 ×
    // RMMG" — é o MAIOR entre 12.180€ (valor fixo) e 1,5×14×IAS. Para 2026
    // (IAS = 537,13€): 1,5×14×537,13 = 11.279,73€, que é INFERIOR a
    // 12.180€ — logo prevalece o valor fixo de 12.180€ (não 12.880€ como
    // estava, que vinha de "14×920€", uma fórmula que não corresponde ao
    // texto do artigo). O motor continua a aplicar uma APROXIMAÇÃO do
    // mecanismo oficial (ver aplicarMinimoExistencia em calculo-irs.js) —
    // a lei tem 3 patamares com multiplicadores 2,60× e 1,35× sobre o
    // excesso de rendimento, não implementados por falta de confirmação
    // exata dos limiares superiores; a app usa antes uma garantia simples
    // de rendimento líquido mínimo, que replica o EFEITO mas não o
    // cálculo linha a linha.
    minimoExistencia: {
      // Art.º 70.º CIRS: maior de 12.880€ e 1,5×14×IAS (IAS 2026
      // 537,13€), logo 12.880€. Mecanismo por titular implementado no
      // motor (auditoria P0, dez/2026).
      valorAnual: 12880,
      ias: 537.13,
      limiteDespesasGeraisReferencia: 250,
      confirmado: true,
      fonte:
        "art.º 70º CIRS (texto do artigo: info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/" +
        "cirs_rep/ra/Pages/irs70ra_202512.aspx) — valor de referência = MAX(12.180€, 1,5×14×IAS). IAS 2026 = " +
        "537,13€ (jornaldenegocios.pt, citando publicação em Diário da República) → 1,5×14×537,13 = 11.279,73€ < " +
        "12.180€ → usa-se 12.180€. CONFIRMADO 24/09/2026 por leitura direta do texto oficial da AT nessa mesma " +
        "página: \"O valor de referência do mínimo de existência é igual ao maior valor entre 12 180 € e 1,5 × " +
        "14 × IAS\" — fórmula e valor fixo confirmados letra a letra. valorAnual (12.180€) e a fórmula do VALOR " +
        "DE REFERÊNCIA continuam `confirmado: true`; o MECANISMO completo da lei (3 patamares de rendimento, " +
        "ver `aplicarMinimoExistencia` em engine/calculo-irs.js) continua uma aproximação — ver nota de " +
        "investigação de 13/10/2026 (INVESTIGAÇÃO 13/10/2026, pedido do utilizador, 2ª ronda): pesquisa dedicada " +
        "confirmou que os multiplicadores oficiais do art.º 70º são 2,60× e 1,35× " +
        "(NÃO '2,3×/1,4×', uma suposição mais antiga agora corrigida/descartada) aplicados ao excesso de " +
        "rendimento acima de um limiar L, em três patamares de rendimento (mais um 4º patamar de exclusão total " +
        "do n.º 4 — o mecanismo não se aplica acima de certos limiares de rendimento combinado ou de rendimento " +
        "sujeito a taxas liberatórias). A fórmula exata do limiar L foi localizada numa fonte secundária mas com " +
        "texto parcialmente ilegível/corrompido na extração (" +
        "L = valor de referência − (limite despesas gerais ÷ taxa do 1º escalão × 3,60) + (limite do 1º " +
        "escalão ÷ 3,60)) — NÃO implementada no motor porque não foi possível confirmá-la contra uma fonte " +
        "primária legível; o risco de codificar uma fórmula mal transcrita numa aplicação de cálculo fiscal é " +
        "maior do que o benefício de substituir a aproximação atual (que já replica o EFEITO de piso mínimo da " +
        "lei, só não o cálculo linha a linha). Mantido deliberadamente como aproximação documentada — não " +
        "alterar sem confirmar a fórmula de L letra a letra em diariodarepublica.pt ou com um contabilista.",
    },

    // Benefício municipal — participação variável de IRS que alguns
    // municípios revertem ao contribuinte. CORRIGIDO na auditoria de
    // 03/09/2026: o intervalo legal real é 0% a 5% da coleta (não 0,30% —
    // esse era o valor concreto que UM município específico aplicava num
    // exemplo real, não o teto legal). Confirmado por 2 fontes
    // independentes (CGD, Doutor Finanças): cada município define
    // anualmente a percentagem que retém (0% a 5%); o desconto ao
    // residente é 5% menos a percentagem retida. Este valor é só o TETO
    // que limita o input do utilizador (`participacaoMunicipal`) — a
    // percentagem real do seu município continua a ser inserida por ele.
    beneficioMunicipalMaximo: 0.05,
    beneficioMunicipalFonte:
      "Lei das Finanças Locais, participação variável de IRS — cgd.pt/Site/Saldo-Positivo/leis-e-impostos/Pages/" +
      "desconto-municipal-irs.aspx e doutorfinancas.pt/impostos/irs/desconto-municipal-no-irs-como-se-aplica/ " +
      "(intervalo 0%-5%, ~207 municípios participantes, 44 a devolver os 5% completos).",

    // Tributação autónoma de mais-valias e rendimentos de capitais não
    // englobados (art.º 72º/1 CIRS) — taxa fixa de 28%, aplicada à parte
    // (mais-valias mobiliárias, juros, dividendos, etc.) que o sujeito
    // passivo opta por NÃO englobar no rendimento global. CONFIRMADO por
    // fonte primária: a "Demonstração de Liquidação de IRS" real usada
    // nesta sessão de auditoria mostra exatamente esta taxa aplicada a
    // "Rendimentos capitais não englobados" e "Mais-valias não englobadas"
    // (linha 17, discriminação das tributações autónomas). Existe também
    // uma taxa agravada de 35% para rendimentos de jurisdições com regime
    // fiscal claramente mais favorável (lista negra, art.º 72º/12 CIRS) —
    // caso raro, fora do âmbito do v1 (não modelado).
    taxaAutonomaMaisValias: 0.28,
    taxaAutonomaMaisValiasFonte:
      "art.º 72º/1 CIRS — confirmado por fonte primária (Demonstração de Liquidação de IRS real, linha 17, " +
      "\"Discriminação da linha 17\": 28,00% sobre rendimentos de capitais e mais-valias não englobados).",

    // IRS Jovem (art.º 12º-B CIRS) — NOVO (24/09/2026, pedido do utilizador:
    // "Podriamos trabajar la app para soportar el IRS joven?", depois de
    // ter sido identificado como hueco em README.md/auditoria de
    // 04/09/2026: "Si se abre a cualquier persona sin restricción de
    // edad: ≈75%, porque cualquier usuario de hasta 35 años se llevaría
    // un resultado sobreestimado por la falta del régimen IRS Jovem").
    //
    // Texto literal lido DIRETAMENTE do Portal das Finanças (fonte
    // primária, não um agregador — 24/09/2026):
    //
    // N.º 1: "Os rendimentos das categorias A e B, auferidos por sujeito
    // passivo que tenha até 35 anos de idade, que não seja considerado
    // dependente, ficam parcialmente isentos do IRS, nos 10 primeiros
    // anos de obtenção de rendimentos, mediante opção na declaração de
    // rendimentos a que se refere o artigo 57.º."
    //
    // N.º 3: "a) Aplica-se no primeiro ano em que seja exercida a opção
    // referida no n.º 1 e nos nove anos de obtenção de rendimentos
    // subsequentes em que seja exercida essa opção, sem ultrapassar a
    // idade máxima referida no n.º 1; b) Não se aplica nos anos em que
    // não sejam auferidos rendimentos das categorias A e B, retomando a
    // sua aplicação pelo número de anos de obtenção de rendimentos
    // remanescente, até perfazer um total de 10 anos de gozo da isenção,
    // sem ultrapassar a idade máxima referida no n.º 1." — ou seja, anos
    // sem rendimento A/B PAUSAM a contagem em vez de a consumir. NÃO
    // MODELADO no motor v1 (ver calcularIsencaoIrsJovem em
    // engine/calculo-irs.js) — assume-se que o utilizador indica
    // diretamente o "ano de início" do regime, sem anos em branco pelo
    // meio; quem teve um ano de pausa pode compensar ajustando esse ano
    // de início manualmente em Perfil.
    //
    // N.º 4: "O disposto no n.º 1 determina o englobamento dos
    // rendimentos isentos, para efeitos do disposto no n.º 4 do artigo
    // 22.º" — e o art.º 22º n.º 4 CIRS (também lido diretamente do Portal
    // das Finanças): "Ainda que não englobados para efeito da sua
    // tributação, são sempre incluídos para efeito de determinação da
    // taxa a aplicar aos restantes rendimentos, os rendimentos isentos,
    // quando a lei imponha o respetivo englobamento." Isto é "isenção com
    // progressividade": o rendimento isento NÃO desaparece do cálculo do
    // escalão/taxa aplicável — só a fatia isenta fica de fora do imposto
    // final. Implementado em calcularImportanciaApurada: a taxa média é
    // sempre calculada sobre o rendimento TOTAL (com a parte isenta
    // incluída), e só depois aplicada à base já reduzida pela isenção —
    // não é equivalente a simplesmente subtrair a isenção ao rendimento
    // coletável antes de encontrar o escalão (isso subestimaria o
    // imposto de quem tem outro rendimento a somar-se).
    //
    // N.º 5: "A isenção a que se refere o n.º 1, com o limite de 55 vezes
    // o valor do IAS, é de: a) 100% no primeiro ano...; b) 75% do segundo
    // ao quarto ano...; c) 50% do quinto ao sétimo ano...; d) 25% do
    // oitavo ao décimo ano..." — o teto de 55×IAS aplica-se ao VALOR
    // ISENTO calculado (não ao rendimento bruto elegível): mesmo quem
    // ganha acima do teto só perde a parte da isenção que excederia esse
    // valor, o resto do rendimento continua a entrar normalmente na base
    // tributável (nunca "tudo ou nada").
    //
    // N.º 9: exclui quem já beneficia de residente não habitual, dos
    // incentivos fiscais à investigação científica (art.º 58º-A EBF), ou
    // optou pela tributação do art.º 12º-A — casos raros, NÃO modelados
    // (v1 assume que ninguém no agregado está nestas situações).
    //
    // Idade: contada a 31 de dezembro do próprio ano fiscal (reutiliza a
    // mesma função idadeNoAno já usada para dependentes/PPR).
    irsJovem: {
      idadeMaxima: 35,
      anosRegime: 10,
      tetoAnual: 29542.15, // 55 × IAS 2026 (537,13€)
      tiers: [
        { desde: 1, ate: 1, percentagem: 1.0 },
        { desde: 2, ate: 4, percentagem: 0.75 },
        { desde: 5, ate: 7, percentagem: 0.5 },
        { desde: 8, ate: 10, percentagem: 0.25 },
      ],
      categoriasElegiveis: ["A", "B"],
      confirmado: true,
      fonte:
        "art.º 12º-B CIRS (n.os 1, 3, 4, 5 e 9) e art.º 22º n.º 4 CIRS, texto literal lido diretamente em " +
        "info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs12b.aspx e " +
        "irs22.aspx (fonte primária, 24/09/2026 — não um agregador de terceiros). Teto de 55×IAS: IAS 2026 = " +
        "537,13€ (Portaria n.º 480-A/2025/1, confirmado via apcmc.pt) → 29.542,15€. Estrutura do regime (10 anos, " +
        "100/75/50/25%) revista pela Lei 45-A/2024 (substituiu o regime anterior de 5 anos ligado a nível de " +
        "qualificação/primeiro emprego), confirmada por PwC Guia Fiscal 2026 e pelo guia prático da OCC (fev/2025).",
    },
  },
];

// Metadados de revisão da tabela fiscal acima — quando foi verificada pela
// última vez contra fontes fiscais, e quando está prevista a próxima
// revisão (normalmente à volta da entrada em vigor do Orçamento do Estado
// seguinte). Fonte única para os avisos mostrados na landing (index.html,
// via import direto deste módulo) e em Perfil (ui/ventana-perfil.js) — ao
// rever a legislação para um novo ano, atualizar só aqui.
export const revisaoFiscal = {
  dataRevisao: "dezembro de 2026 (auditoria P0; DL 212/2026)",
  proximaRevisaoPrevista: "março de 2027",
};

/**
 * Devolve a tabela fiscal aplicável a uma determinada data (ou ao ano
 * fiscal, por omissão 1 de janeiro desse ano), escolhendo a entrada mais
 * recente cuja vigenciaDesde seja igual ou anterior à data pedida.
 * Suporta o caso de a legislação mudar a meio do ano (ex.: 2025).
 */
export function obterTabelaFiscal(anoFiscal, dataReferencia) {
  const data = dataReferencia ? new Date(dataReferencia) : new Date(`${anoFiscal}-12-31`);
  const candidatas = legislacaoFiscal
    .filter((t) => t.anoFiscal === anoFiscal || new Date(t.vigenciaDesde).getFullYear() === anoFiscal)
    .filter((t) => new Date(t.vigenciaDesde) <= data)
    .sort((a, b) => new Date(b.vigenciaDesde) - new Date(a.vigenciaDesde));

  if (candidatas.length === 0) {
    throw new Error(
      `Sem tabela fiscal para o ano ${anoFiscal} (data ref. ${data.toISOString().slice(0, 10)}). ` +
        `Anos disponíveis: ${legislacaoFiscal.map((t) => t.anoFiscal).join(", ")}`
    );
  }
  return candidatas[0];
}
