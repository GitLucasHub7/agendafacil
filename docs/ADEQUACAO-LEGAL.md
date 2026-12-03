# Adequação do AgendaFácil — 03/12/2026

Status: preparação técnica e levantamento de pendências, não certificado de conformidade nem parecer jurídico. Não anunciar o produto como “100% legal”. A intenção de operar como pessoa física depende da confirmação do enquadramento da atividade; receber pelo CPF no Mercado Pago não resolve as obrigações fiscais.

## Alterações preparadas

- Cadastro mostra termos e privacidade antes da criação da conta e esclarece que cadastrar não inicia cobrança.
- Escolha de pagamento apresenta resumo do serviço, preço já existente, renovação, limites, correção da escolha e caminho para arrependimento/reembolso.
- Suporte tem link com assunto para solicitar reembolso, deixando claro que abrir o e-mail não envia nem protocola automaticamente a solicitação.
- Privacidade esclarece os papéis da plataforma/estabelecimento e que substituir identificadores financeiros não garante anonimização irreversível.
- Não foi criado consentimento genérico de LGPD: ciência da política, concordância contratual e consentimento para uma finalidade opcional são conceitos diferentes.

## Pendências antes de considerar concluída a adequação

1. **Identificação do fornecedor:** confirmar nome civil completo, inscrição fiscal aplicável e endereço físico de contato adequado. As páginas atuais só têm nome abreviado e e-mail. Não inserir dados inventados; não colocar CPF/endereço residencial em repositório público. Preparar divulgação exigível em configuração de produção após confirmação expressa do titular. O dado publicado no site será público mesmo fora do GitHub.
2. **Fiscal:** consultar Finanças de Santos Dumont e contador sobre assinatura de software/plataforma, possibilidade de atuação autônoma, inscrição municipal, ISS, IR, notas e eventual equiparação a pessoa jurídica. Não presumir enquadramento no MEI. Conferir transição de NFS-e/IBS/CBS em 2027 para a situação concreta.
3. **Contratação:** implementar e testar registro no servidor da versão dos termos, modalidade, preço, site, usuário e data da aceitação; preservar versão reproduzível e confirmação ao contratante. Os avisos adicionados não implementam esse registro e não devem ser apresentados como prova de aceite. Mudanças materiais para clientes existentes precisam de análise e comunicação.
4. **Atendimento:** implementar confirmação de recebimento e protocolo de pedidos, inclusive no próprio painel, com rastreabilidade. O mailto atual é um canal de contato, não uma central com confirmação imediata. Validar direito de arrependimento, cancelamento e reembolso ponta a ponta; o Decreto 7.962 prevê obrigações específicas de atendimento e exercício pela ferramenta de contratação.
5. **LGPD:** completar inventário por finalidade com base legal, dados, responsáveis, destinatários, prazo/critério de retenção e mecanismo de exclusão. Validar uso de legítimo interesse quando aplicável, sem presumir que todo tratamento exige consentimento.
6. **Fornecedores:** conferir contratos de tratamento com Google/Firebase e Mercado Pago, suboperadores e mecanismos efetivos de transferência internacional. Uma frase sobre servidores no exterior não substitui o mecanismo jurídico exigível.
7. **Segurança e retenção:** testar exportação/correção/exclusão, backups/restauração, restrição de acessos, registros e resposta a incidentes. A rotina de exclusão de conta bloqueia acesso pago vigente: manter via humana para avaliar pedidos sem exigir perda de direitos. Não apagar dados em massa nem impor retenção arbitrária sem avaliação das obrigações legais.
8. **Conteúdo e público:** revisar dados de menores, uso por atividades reguladas, serviços que possam revelar dados sensíveis, licenças de imagens/fontes/código e disponibilidade da marca. Não afirmar que o nome está liberado sem busca e análise no INPI.
9. **Validação comercial:** pagamento real, publicação, reserva, cancelamento e reembolso ainda não estão homologados como ciclo completo. Testes emulando o provedor não comprovam liquidação real.

## Procedimento proposto de atendimento — validar e colocar em operação

Responsável operacional: titular do AgendaFácil. Canal atual: agendafacilaf@gmail.com. Não há automação de confirmação configurada nesta alteração.

1. Ao receber: registrar identificador interno, data, canal, categoria, conta/site envolvidos e responsável, em armazenamento privado. Confirmar recebimento sem repetir dados sensíveis.
2. Verificar identidade proporcionalmente ao pedido; nunca solicitar senha ou token. Não entregar reservas de terceiros a quem não demonstrou autorização.
3. Separar cancelamento de renovação, arrependimento/reembolso e exclusão de dados. Não condicionar um pedido ao outro. Registrar prazo aplicável; nas demandas de consumo do Decreto 7.962, organizar resposta em até cinco dias e confirmação imediata de recebimento.
4. Para arrependimento: verificar contratação e incidência legal, incluindo art. 49 do CDC; encaminhar restituição integral quando devida, sem criar renúncia automática por uso. A execução financeira fica com o titular autorizado e deve ser conciliada com Mercado Pago e assinatura.
5. Para dados: localizar todas as coleções/fornecedores relevantes; responder e cumprir acesso/correção/exclusão quando cabível. Se houver conservação obrigatória, explicar finalidade, fundamento e limite; não prometer apagar tudo indiscriminadamente.
6. Em incidente: conter acesso, preservar evidências de forma restrita, documentar descoberta/impacto, avisar os estabelecimentos afetados e avaliar comunicações obrigatórias com orientação especializada. Não presumir que todo incidente tem o mesmo prazo ou dispensa.
7. Encerrar com resposta clara e evidência da execução. Guardar apenas o necessário, conforme política validada. Nunca publicar protocolos com dados pessoais no GitHub.

## Perguntas para Finanças/contador

“Pretendo operar uma plataforma online que cobra assinatura mensal por site com agenda, hospedada no Firebase e recebida pelo Mercado Pago. Estou em Santos Dumont/MG. Posso exercer essa atividade como autônomo? Qual classificação, cadastro, documento fiscal e tributação se aplicam? Há equiparação a pessoa jurídica? Quais mudanças de 2027 se aplicam ao meu caso?”

## Fontes consultadas em 03/12/2026

- Comércio eletrônico, especialmente arts. 2, 4 e 5: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm
- CDC, incluindo art. 49: https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm
- Direitos dos titulares: https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares
- Transferências internacionais: https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados
- Cadastro municipal (orientação histórica; confirmar requisitos atuais): https://www.santosdumont.mg.gov.br/noticiasInterna/formulario-de-requerimento
- Comunicado municipal de NFS-e: https://www.santosdumont.mg.gov.br/noticiasInterna/obrigatoriedade-de-emissao-de-nota-fiscal-de-servico-nfs-e-
- Equiparação fiscal, art. 162 e exceções: https://www2.camara.leg.br/legin/fed/decret/2018/decreto-9580-22-novembro-2018-787360-normaatualizada-pe.html

Esta lista distingue tarefas propostas de controles já existentes. Não prova que a operação está regularizada e deve ser atualizada com evidências das próximas etapas.
