# Evolução

## Equipe e identidade visual — 2026-11-28

- Reserva por profissional, controle de conflitos separado e proteção das reservas anteriores.
- Acesso individual limitado, com e-mail confirmado, revogação e limpeza dos vínculos na exclusão de conta.
- Oito opções adicionais de logo e explicações atualizadas em suporte, privacidade e termos.
- Validação local: 252 testes unitários (incluindo duas adições verificadas separadamente), 21 de regras/integração e 2 do ambiente local.
- Pix permanece pendente de diagnóstico do provedor; nenhuma cobrança real foi realizada nesta etapa.

## Demonstração gratuita publicada — 2026-11-09

- Publicação apenas de Hosting e regras de rascunhos, sem habilitar faturamento ou Functions.
- Confirmação do modo Spark e comparação dos 18 recursos servidos com a cópia validada.
- Cadastro, login, criação, edição e exclusão de rascunho testados no Firebase com contas temporárias removidas ao final.
- Confirmação de isolamento entre contas e bloqueio de publicação direta pelo navegador.
- Referência da versão anterior e regras anteriores preservadas fora do repositório público.

O teste publicado não inclui pagamento, entrega real de e-mail ou reservas de horários.

## Preparação do repositório — 2026-11-09

- Versão de apresentação com configuração demo e sem histórico interno.
- README, arquitetura, roteiro de lançamento e checklist de segurança.
- Pipeline de validação sem credenciais de serviços ou deploy automático.

## Preparação local — 2026-11-08

- Integração da correção de rascunhos no modo Spark.
- Recuperação de criação de assinatura após timeout e proteção contra duplicidade.
- Tratamento de cancelamento pendente, webhook repetido e estorno com índice atrasado.
- Prévia local com Authentication, Firestore e Hosting emulados.
- Limites iniciais de execução das Functions preparados em código.
- 230 testes aprovados na cópia de desenvolvimento; dependências auditadas sem vulnerabilidades conhecidas naquela execução.

As datas acima descrevem quando o trabalho foi preparado. Não representam datas de publicação em produção ou pagamentos homologados.

## Folgas e feriados — 2026-11-28

- Substituída a lista manual de datas por calendário, botão Adicionar dia e remoção individual, com datas exibidas em dia/mês/ano.
- Preservação das folgas existentes, prevenção de duplicatas e orientação explícita para salvar e tratar reservas já marcadas.
- Validação: 18 testes de agenda e interface; revisão visual em computador e celular.

## Cores de fundo — 2026-11-29

- Paleta ampliada de 4 para 12 fundos: Areia, Rosé, Lavanda, Céu, Sálvia, Terracota, Vinho e Oceano complementam os existentes.
- Grade responsiva e foco de teclado visível. Contraste de texto continua automático conforme o fundo escolhido.
- 28 testes de renderização e interface passaram.

## Validação integrada de lançamento — 2026-11-29

- Testado no Firestore Emulator o fluxo de aprovação simulada, publicação, reserva por profissional, restrições do funcionário e revogação, incluindo bloqueios de sobreposição e feriado.
- 22 testes de regras e integração passaram. Nenhuma cobrança real foi executada; o provedor de pagamento é simulado nessa suíte.
- Permanecem pendentes a confirmação do ciclo financeiro real e a conferência com uma segunda conta verificada no ambiente publicado.

## E-mails em português — 2026-11-30

- Idioma de autenticação fixado em pt-BR antes de enviar confirmação de e-mail ou recuperação de senha, independentemente do idioma do navegador.
- No projeto publicado, o idioma padrão das notificações também foi atualizado e os assuntos traduzidos pelo Firebase foram conferidos. A personalização adicional de texto/remetente foi recusada pela API; não foi aplicada.
- 22 testes de interface passaram. E-mails já recebidos não são alterados.

## Conferência de acesso da equipe — 2026-11-30

- Validado no ambiente publicado o vínculo autorizado de uma segunda conta com e-mail confirmado e a abertura da agenda individual pela seção Minhas equipes.
- Após carregar as permissões, os controles de serviços e equipe ficaram ocultos; o editor não carregou os dados do site de outro proprietário.
- Conferência realizada em site não publicado, com agenda pausada e sem reservas na data consultada. Consulta de reservas existentes, cancelamento e revogação continuam validados pela suíte local, sem nova execução desses cenários no ambiente publicado.
- Nenhum pagamento real foi realizado. O ciclo financeiro real permanece pendente.
