# PASSAGEM — continuação entre IAs

Leia primeiro [AGENTS.md](AGENTS.md), [estado atual](docs/ESTADO-ATUAL.md), [decisões](docs/DECISOES.md) e [QA](docs/QA.md). Este arquivo reúne evidências de sessões; entradas antigas não são instruções vigentes quando o código ou as decisões atuais divergem. Não registre informações privadas aqui.

## 31/12/2026 — QA, dependências e ensaio de recuperação (branch isolada)

- Base da revisão: `de952ea46383445cd9754add0e97cf438c5efb0f`, branch `chore/memoria-ia-qa-20261231`. Alterações no lockfile de desenvolvimento e testes, sem atualizar SDKs das Functions, e melhorias de consistência de validações com regressões. Nenhuma mudança nos dados, campanhas ou configurações reais.
- Validação local Node 22.24.0, Java 21: **340/340** (312 unitários + 26 regras/integração + 2 integração local). Verificações de publicação, recursos e diffs passaram. `npm audit` raiz e Functions retornaram zero vulnerabilidades conhecidas nesta consulta; não é garantia de ausência de falhas.
- Chromium headless 152 instalado temporariamente fora do repositório: agenda responsiva aprovada nas larguras 320, 390, 430, 1280 e 1366; smoke de reserva, login, painel e acesso ao checkout fictício interceptado aprovado em 320, 390 e 1366. Rede externa bloqueada. Não houve WebKit confirmado nesta execução nem aparelho físico; registrar resultado do CI separadamente.
- Backup: `npm run test:restore` criou 11 documentos sintéticos, exportou o snapshot, importou em novo processo do emulador, comparou os 11 integralmente e confirmou permissões após restauração. A rotina remove a cópia temporária; não restaura arquivos de clientes ou serviços da nuvem.
- Workflow QA isolado preparado na branch, com validação, restauração sintética e Chromium/WebKit, sem deploy. [QA](docs/QA.md) contém os comandos.
- Próximos passos: conferir a execução do CI; repetir WebKit, revisar as mudanças em branch e validar separadamente as integrações e restauração gerenciada em ambiente autorizado, antes de eventual publicação.
- Sem deploy, merge, operações financeiras reais, gravações de produção ou alteração de contas. Os testes não equivalem a homologação do gateway, analytics ou recuperação gerenciada real.

## 31/12/2026 — memória compartilhada e preparo de QA

- Branch de trabalho: `chore/memoria-ia-qa-20261231`, baseada em `6a6319b09cbf92f937b0c662a41aece4752ec18c`. Não altera a lógica de produção.
- Adicionadas as regras comuns (AGENTS.md, CLAUDE.md), estado/decisões em docs/, instruções de QA, índice de continuidade e proteção das preferências locais do Obsidian. Histórico anterior preservado.
- Node 22.24.0 e Java 21: `npm test` passou (311 unitários + 24 regras/integração + 2 integração local = 337). Emuladores encerrados. Verificações de publicação e recursos passaram. A auditoria de dependências raiz ainda exige revisão; a das Functions passou. Tratar achados detalhados em canal privado antes de publicar.
- Playwright: preservado o teste de layout fictício existente, com opção explícita de motor e Chromium instalado. A instalação automatizada do Chromium não foi concluída neste ambiente; o WebKit baixado não iniciou por falta de dependências de sistema. Testes dos motores reais não confirmados. Consultar [QA](docs/QA.md) para repetir.
- Próximo passo: repetir os testes de navegador em ambiente preparado e revisar a integração ao CI. Sempre respeitar as autorizações de homologação e publicação; não inferir aprovação pelo resultado.
- Não houve deploy, merge, transações, acesso aos dados de clientes ou alterações no ambiente publicado.

## Modelo para a próxima sessão (novas entradas no topo)

- **Data e objetivo:**
- **Branch/base/commit e estado da árvore:**
- **O que mudou / arquivos:**
- **Decisões confirmadas (ou link em docs/DECISOES.md):**
- **Testes executados, ambiente e resultados:**
- **O que não pôde ser verificado / riscos:**
- **Próxima tarefa e bloqueadores reais:**
- **Ações externas/publicação:** informar se não houve. Autorização para uma versão específica não vale para futuras publicações.

Ao trocar de IA: indique este arquivo e peça à próxima IA que confirme a branch e o código, leia as regras e continue pela próxima tarefa. Não substitua o histórico anterior.

---

## Publicação aprovada — cancelamento e conta

Versão f4e9e1d na main e no AgendaFácil. Hosting 4b4f9a96efa7107c com 13 arquivos da revisão e 29 preservados. As cinco funções customerBooking, createBooking, manageBookings, getBookingAvailability e deleteAccount estão ativas com App Check habilitado. Os pacotes preservam os demais arquivos específicos de cada função em produção. A configuração de cancelamento online permanece desligada por padrão.

Conferidos os cinco pacotes publicados, a pré-verificação HTTP da nova função (204) e 19 arquivos do Hosting. Os fluxos de reservas e conta passaram com os arquivos conferidos em Chrome e WebKit a 320, 390, 430 e 1366 px com dados e operações simulados. Sem chamada de negócio real, movimentação financeira ou alteração de dados de clientes. A pré-verificação não comprova uma transação com App Check em aparelho físico. Permanecem os limites de retenção e concorrência da exclusão em etapas descritos abaixo. As orientações de pré-publicação a seguir são históricas.

## Revisão local — cancelamento pelo cliente e encerramento de conta

Base Git 5296c54. Alterações locais, sem deploy, push, transações reais ou mudanças nos dados publicados. As anotações de lançamento abaixo são históricas.

### Reservas

- Agenda e serviços → Serviços e disponibilidade → Dias, horários e cancelamento. Padrão desligado. Escolha de 1, 2, 6, 12, 24 ou 48 horas, com sugestão de 24 h. Cada nova reserva conserva a política apresentada na confirmação. Desligar bloqueia também links anteriores. Reservas antigas não recebem link retroativo.
- O navegador gera 32 bytes aleatórios via Web Crypto. Na criação, envia somente o resumo SHA-256, que o servidor vincula ao identificador da reserva e guarda como hash no registro privado. Não colocar links em logs, prints, analytics ou chamados. Quem receber o link pode usá-lo sem login. A página reserva.html remove o fragmento antes dos SDKs e usa no-referrer. O cliente precisa guardar o link original. Recarregar a página limpa não recupera a credencial.
- Nova callable customerBooking protegida pelo mesmo guard de App Check. Verifica token, slug, vínculo com dono e estabelecimento, status, prazo e configuração atual. Usa o mesmo horário de Brasília da agenda. Consulta expira 48 h após o início. Limite de 60 consultas ou ações com formato válido por IP por hora. Reutiliza bookingLimits e expiresAt, sem ativar TTL. O cancelamento e a liberação das células são transacionais. Mantém o histórico e a identificação do autor. Nenhuma alteração nas regras do Firestore, no modo de teste ou em envio de mensagens.
- Antes de eventual publicação autorizada, conferir App Check, domínio HTTPS, custos de leituras/escritas e retenção de bookingLimits. Publicar funções customerBooking, getBookingAvailability, createBooking e manageBookings antes da interface. Preservar configurações reais e testar com dados sintéticos em ambiente isolado. Não fazer deploy deste pacote sem autorização.

### Conta, suporte e renovação

- Painel com confirmação de cancelamento e exclusão, avisos visíveis e atalho de reembolso via chamado financeiro com site e motivo. É um pedido para análise humana. Não reembolsa nem cancela automaticamente. A interface ainda oferece o cancelamento já existente se uma assinatura suspensa continuar autorizada. Não foram alterados pagamentos, assinaturas, webhooks ou preços.
- deleteAccount bloqueia atendimento financeiro não resolvido e diferencia período avulso, cancelamento já solicitado e renovação. A exclusão completa continua sendo um processo em etapas. Antes de publicar, revisar a concorrência com abertura ou reabertura de chamados durante a exclusão e a política de retenção. Há risco de dados parcialmente removidos se uma etapa posterior falhar. O formulário de reembolso envia o site informado no texto do chamado. Conferir titularidade e transação antes de qualquer decisão financeira.
- Interface de conta em painel.html/js e auth.css, atendimento em chamados.html/js/css. Agenda em agenda.html/js, site.html, booking.css/js e reserva.html/js. Backend em functions/index.js e functions/lib/{account,bookings,customer-booking}.js.

### Validação desta revisão

- Node 22.24.0, node --test "tests/unit/*.test.js" com 301 aprovados. node --test --test-concurrency=1 --test-timeout=85000 "tests/rules/*.test.js" com 24 aprovados no Firestore local demo-agendafacil. Emulador Java 21 exigiu -Duser.language=en -Duser.country=US após falha de tradução pt_BR. Emulador encerrado.
- scripts/check-assets.js, scripts/check-publication.js e git diff --check aprovados. Testes novos ou ajustados em tests/unit/{account,bootstrap,customer-booking,spark-mode,ui}.test.js e tests/rules/payments-integration.test.js.
- Chrome e WebKit locais em 320, 390, 430 e 1366 px, com conexão externa bloqueada e funções ligadas a banco e provedor fictícios. Validados configuração, agendamento, cópia e download de link (clipboard simulado), desistência, cancelamento, liberação, histórico do dono e contato com a opção desativada. Na parte financeira, confirmação, desistência, acesso pago, sessão antiga, exclusão permitida, pedido de reembolso, estorno simulado e atendimento financeiro aberto. Nenhum teste em aparelho físico, Mercado Pago real ou App Check de produção. Não foi realizado teste de carga nem auditoria independente. Scripts auxiliares de navegador fora do Git, em AgendaFacil-Tools/qa-suporte-local/encerramento.

## Conferência de lançamento — 09/12/2026

- npm test concluído com sucesso: 257 unitários, 22 de regras Firestore e 2 de Auth/rascunhos locais (281 no total). Emuladores encerrados normalmente; nenhuma cobrança ou reserva real criada nesta etapa.
- Equipe: testes cobrem restrição de listagem/cancelamento por profissional, bloqueio de configurações/gestão e revogação de acesso. Isso não substitui navegação com duas contas reais em produção.
- Painel publicado autenticado carregou com dados. Medição DOM em Chromium nas larguras 320, 360, 390, 430 e 1280 px: sem sobreposição entre data e Atualizar e sem rolagem horizontal. Safari real não testado.
- Metadados atuais de produção: ENFORCE_APP_CHECK=true nas 14 funções; bookingLimits.expiresAt sem TTL. Não alterados esses recursos.
- Firestore: proteção de exclusão habilitada, recuperação pontual desabilitada, nenhuma agenda de backup ou backup listado em southamerica-east1. Sem restauração de dados testada e sem novo serviço pago ativado.
- Revisão do código de contratação/suporte: registro versionado de aceite e protocolo automático de atendimento continuam pendentes; links mailto não implementam esses controles. Não constitui parecer jurídico.
- Atualização sobre o histórico abaixo: reembolso integral do Pix foi confirmado na interface do Mercado Pago e site retirado do ar. Reserva real de teste de 10/12 às 12h cancelada e exibida como Cancelada. Não foi testada nova reserva no horário liberado porque o site estava fora do ar. Cartão e boleto continuam sem confirmação real.
- Prioridades: backup/restauração com orçamento autorizado, registro de contratação e protocolo de suporte, conferência no Safari e acesso de funcionário real. Não anunciar todos os meios de pagamento como homologados.

# Atualização da conferência local — ChatGPT

Este bloco complementa e corrige o registro recebido do Claude abaixo. Não contém credenciais.

- Base local conferida: agendafacil-integrado, commit anterior cf35c91; cópia pública df6c230. Árvore estava limpa antes da integração.
- Patch agenda-mobile-fix.patch aplicado sem conflitos em public/agenda.css. Comentário ajustado para não apresentar a hipótese sobre Safari como causa comprovada.
- functions/lib/bookings.js: resposta de listagem agora inclui somente campos de configuração usados pela tela, sem ownerUid e metadados internos. Correção cobre dono e funcionário; autorização e filtros de reservas preservados.
- tests/unit/teams.test.js: assegura ausência de ownerUid e manutenção dos campos necessários ao funcionário.
- 25 testes direcionados de reservas, equipe e interface passaram. Verificação de assets e git diff --check aprovados. Safari real e testes de regras não executados nesta etapa.
- Somente metadados de produção consultados: ENFORCE_APP_CHECK=true nas 14 funções listadas. A aplicação desse parâmetro deve ser interpretada conforme os wrappers no código: webhooks HTTP usam validação própria, não App Check do cliente.
- Resposta HTTPS real inclui Strict-Transport-Security: max-age=31556926; includeSubDomains; preload. Ausência no firebase.json não significa ausência do header servido.
- bookingLimits.expiresAt não tem ttlConfig na API consultada. Nenhuma política de exclusão foi criada. A ativação requer avaliação dos custos e do tipo de expiresAt; TTL não deve ser confundido com expiração lógica do limitador.
- Evidência operacional anterior nesta conversa: Mercado Pago confirmou devolução integral de R$ 21,90; site de teste ficou indisponível sem intervenção manual. Reserva de teste de 10/12 às 12h foi cancelada pelo painel, com estado Cancelada e zero reservas ativas. A liberação pública do horário não foi observada porque o site já estava fora do ar.
- Publicação autorizada pelo titular e concluída em 08/12/2026: Hosting e functions:manageBookings. CLI confirmou Successful update operation e Deploy complete; CSS mobile conferido por leitura HTTPS no site publicado. Safari/iPhone real continua pendente de conferência pelo titular.
- Próximos passos: conferir painel no iPhone; completar auditoria, retenção/TTL, cadastro legal, atendimento e teste real de outros meios de pagamento. Nome comercial no Mercado Pago permanece sem alteração.
- Na próxima troca, atualizar os oito itens, separar evidência de hipótese e pedir à próxima IA que repita o procedimento.

---

# PASSAGEM — AgendaFácil (atualizado em 08/12/2026, sessão Claude, 2º marco)

> Sem senhas, tokens ou credenciais. Última IA a trabalhar: Claude. Próxima IA: siga o procedimento abaixo.

## Procedimento (vale para toda troca)
Ao receber esta passagem: conferir o estado atual dos arquivos antes de editar; preservar as decisões abaixo; continuar pela próxima tarefa; perguntar só o que realmente bloquear. Quando o Lucas disser "preparar passagem", gerar nova mensagem com os 8 itens e pedir à próxima IA que repita este procedimento.

## 1. Objetivo
Revisão completa do AgendaFácil (construtor de sites + agenda para pequenos negócios; Firebase + Mercado Pago): segurança (prioridade máxima), layout mobile, acabamento visual, preparação jurídica/operacional e nome no Mercado Pago. Resultado esperado: achados com evidência, correções pequenas, testes, pendências priorizadas e avaliação clara "lançamento limitado ou bloqueadores", sem declarar "100% seguro/legal/pronto".

## 2. Decisões e requisitos confirmados (pelo Lucas, no briefing)
- A agenda é aberta pelo dono após revisar serviços/horários/contato; pagamento NÃO abre horários.
- Preservar personalização dos clientes; link "Agendar horário" sem seta de link externo.
- Endereço do site publicado é estável; só o nome pode mudar.
- Trabalhar em cópia/branch isolada; sem novos serviços pagos; sem testes ofensivos em produção; sem pagamentos, reservas, cancelamentos ou reembolsos reais sem autorização específica.
- Não inventar CPF/CNPJ/endereço/enquadramento tributário; não presumir MEI; não publicar dados pessoais do titular no GitHub.
- Antes de deploy: apresentar mudanças, resultados e riscos e pedir autorização.
- Backup de dados das reservas continua pendente (custo). Monitoramento e cópia do código não são backup.

## 3. Concluído nesta sessão
- Protocolo de passagem registrado.
- Repositório público clonado em cópia isolada (commit de partida df6c230); nada foi alterado nem enviado.
- ZIP enviado pelo Lucas (agendafacil-integrado.zip) inspecionado: é de 08/11/2026, ANTERIOR ao repo público (sem bookings.js, teams.js nem vários docs). Repo público (commit df6c230, dez/2026) é a base atual; o ZIP não foi usado. Nenhum .env/credencial no ZIP; `firebase-config.js` tem chave web pública do Firebase (esperado).
- Layout do painel Agenda: ajuste CSS aplicado e medido em Chromium headless.
- Leitura de: firestore.rules, functions/index.js, lib/bookings.js, lib/teams.js, lib/guards.js, lib/webhook-signature.js, trechos de lib/subscriptions.js, firebase.json, trechos de public/render-shared.js.

## 4. Arquivos alterados (só na cópia local da sessão; NADA enviado ao GitHub nem publicado)
- public/agenda.css: bloco acrescentado ao final (data + Atualizar): `min-width:0` no label; `appearance:none` e largura contida em `input[type=date]` do painel; botões sem encolher; abaixo de 420 px a barra quebra e o botão ocupa a linha inteira. Entregue como agenda-mobile-fix.patch (git diff sobre df6c230).

## 5. Testes
VERIFICADO (executado nesta sessão, repositório público, Node 22, Java 21):
- `npm audit` raiz e functions: 0 vulnerabilidades.
- `npm run check:publication`: 133 arquivos, configuração demo, sem padrão proibido.
- `npm run check:assets`: OK.
- `npm run test:unit`: 255 passaram, 0 falharam.
LAYOUT (Chromium headless, agenda.html estática sem JS, 320/360/390/430/1280 px): ANTES não houve sobreposição nem rolagem horizontal, só folga de 8 px entre data e botão em 320–390 px; DEPOIS sem sobreposição, sem rolagem horizontal, botão em linha própria ≤420 px. O defeito do print NÃO foi reproduzido: a hipótese é largura intrínseca do input date no Safari/iOS; a correção é preventiva e NÃO foi verificada em Safari real (WebKit indisponível no ambiente).
NÃO EXECUTADO: testes de regras/emuladores (`test:rules`, `test:local`), navegador/Safari real, qualquer coisa em produção ou com Firebase/Mercado Pago reais.

## 6. Achados preliminares (leitura de código; ainda sem prova em execução)
- MÉDIO — `ENFORCE_APP_CHECK` tem default false (functions/index.js:26). Valor em produção desconhecido: confirmar. Sem App Check, createBooking/availability dependem só dos limites por IP (10/h) e por telefone (3/dia), que um atacante com muitos IPs contorna para ocupar horários.
- MÉDIO — Retenção/LGPD: bookings guardam nome e telefone sem prazo de expiração no código; `bookingLimits.expiresAt` só funciona se houver política TTL no Firestore (não verificado). Exclusão de conta cobre bookings/bookingDays/bookingSettings/teamMembers (account.js:52).
- BAIXO — Resposta de `manage/list` para funcionário devolve `settings` completo, que inclui `ownerUid` do dono (bookings.js:161,190). Remover campos internos.
- BAIXO — `grantMember` revela se um e-mail tem conta verificada (mensagem diferente de sucesso): enumeração limitada a donos autenticados.
- BAIXO — CSP com `style-src 'unsafe-inline'`; sem HSTS explícito em firebase.json (conferir header real do Hosting).
- BAIXO — Assinatura do webhook não impõe janela de tempo no `ts`; há deduplicação por evento (webhookEvents) e reconciliação, então o risco parece baixo. Confirmar que o estado do pagamento é sempre reconsultado no gateway.
- OK (por leitura): isolamento por dono/profissional em cancelar/listar; preço e acesso definidos no servidor; regras do Firestore negam reservas, equipe e pagamentos ao cliente; escape HTML em nome/logo.
- Divergência: o briefing cita docs/VALIDACAO-COMERCIAL.md e ADEQUACAO-LEGAL.md; ambos existem no repo mas ainda NÃO foram lidos.

## 7. Próximo passo e sequência
Próximo: Lucas testa agenda-mobile-fix.patch no iPhone (Safari) e confirma se a sobreposição sumiu; enquanto isso, ler docs/VALIDACAO-COMERCIAL.md e ADEQUACAO-LEGAL.md.
Depois: (a) remover ownerUid da resposta ao funcionário + teste; (b) ler docs/ e revisar jurídico com fontes oficiais e data da consulta; (c) rodar emuladores de regras se a rede permitir; (d) investigar nome no Mercado Pago (checkout, fatura, Pix) na documentação atual; (e) relatório final com veredito.

## 8. O que o Lucas precisa fornecer
- Print do painel Agenda e serviços e modelo do iPhone/iOS (a imagem do briefing não chegou). Se o ZIP mais novo existir, enviar; o de 08/11 está desatualizado.
- Valor atual de ENFORCE_APP_CHECK e se há política TTL em `bookingLimits` (ele consulta no console; não colar tokens).
- Autorização específica para qualquer teste com pagamento, reserva ou deploy reais.

## Atualização — intervalos de horários (08/12/2026)
- Publicada escolha de 15, 30 ou 60 minutos em Agenda e serviços; salvamento exclusivo do dono.
- Campo bookingSettings.slotInterval controla os inícios oferecidos e é validado ao criar reserva no servidor. Sem campo, mantém comportamento anterior de 15 minutos; cliente antigo não apaga preferência já salva.
- Bloqueios continuam em células de 15 minutos para respeitar duração e reservas existentes, inclusive fora da nova grade. Não modifica reservas existentes.
- 27 testes direcionados passaram. Deploy de Hosting, manageBookings, getBookingAvailability e createBooking confirmado. Campo conferido por HTTPS.
- Não alterada a preferência de nenhum cliente; o dono escolhe e salva. Editor identifica seu intervalo antigo como intervalo da prévia e orienta configurar reservas no painel.
