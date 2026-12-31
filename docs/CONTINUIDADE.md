# Disponibilidade e recuperacao

## Monitor gratuito

O workflow `Disponibilidade do AgendaFacil` verifica a pagina inicial e o login a cada 30 minutos. Faz apenas HEAD em paginas estaticas, sem consultar Firestore, chamar pagamentos ou enviar dados de clientes. Exige HTTP 200 e tenta novamente antes de falhar. Nao testa JavaScript, reservas ou cobrancas.

Usa runner padrao do GitHub Actions em repositorio publico, sem servico pago, cache ou artefatos adicionais. Nao mudar para repositorio privado ou runner pago sem revisar custos. Nao garante custo zero para o restante do Firebase.

Para receber avisos: GitHub > Settings > Notifications > Actions > Email > avisar somente sobre falhas. O destinatario depende das preferencias da conta que criou ou alterou o agendamento. Confirmar recebimento antes de considerar o alerta por email validado.

O GitHub pode atrasar execucoes e desativar agendamentos apos 60 dias sem atividade. Conferir a aba Actions periodicamente. Este monitor basico nao substitui um servico de disponibilidade com garantia de entrega.

## Copia do codigo

O repositorio remoto preserva o historico do codigo publico. Uma copia local independente pode ser criada com `git bundle create agendafacil.bundle --all` e conferida com `git bundle verify agendafacil.bundle`. Para recuperar em outra pasta: `git clone agendafacil.bundle agendafacil-recuperado`.

Guardar o bundle fora do repositorio. Ele inclui somente arquivos versionados: nao inclui credenciais, arquivos ignorados, alteracoes sem commit, contas Firebase, banco de dados ou agendamentos. A configuracao publica usa demonstracao; uma recuperacao de producao exige reconfigurar o ambiente privado.

## Dados dos clientes: backup e restauração

Backup gerenciado e exportacao do Firestore podem gerar cobranca. Mesmo uma copia feita no computador consome leituras; nao e correto prometer que ela sera gratuita. O responsável conferiu a existência de backups gerenciados diários com retenção de sete dias em 31/12/2026. A verificação de metadados não confirma que a recuperação completa está homologada; restauração real exige nova base, avaliação de custos, janela e autorização.

O ensaio `npm run test:restore` exporta e importa apenas dados sintéticos entre dois processos de emulador e verifica integridade e permissões. Ver [QA](QA.md). Uma restauração gerenciada precisa ser validada em banco novo e isolado, com regras, índices, vínculos, aplicação e acessos conferidos. Não contemple Auth, segredos, Cloud Functions e configurações como se fizessem parte do backup do Firestore. Nunca restaurar sobre produção. GitHub nao recupera reservas apagadas.

## Quando o monitor falhar

1. Abrir o site em outra conexao e conferir o resultado da execucao em Actions.
2. Conferir o status do Firebase e o ultimo deploy; nao fazer pagamentos para diagnosticar.
3. Se uma publicacao causou o problema, revisar o rollback no Firebase Hosting e testar novamente. Rollback do Hosting nao restaura dados nem Functions.
4. Registrar causa, correcao e confirmacao de funcionamento. Se houver incidente com dados pessoais, seguir o procedimento de seguranca e privacidade.
