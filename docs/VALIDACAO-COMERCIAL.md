# Validação comercial — 05/12/2026

## Resultado desta etapa

- Publicadas no Hosting as melhorias de cadastro, resumo de contratação, privacidade e orientação de reembolso preparadas em ADEQUACAO-LEGAL.md. Isso não conclui as demais pendências desse documento.
- 95 testes direcionados passaram: pagamento por período, ambientes, contrato do SDK, assinaturas, recuperação de criação, durabilidade de notificações e interface. A parte financeira desses testes usa respostas simuladas.
- Auditoria das dependências do repositório público e de Functions: nenhum alerta conhecido na consulta desta data. Não equivale a garantia de ausência de vulnerabilidades.
- Nenhum pagamento, reembolso ou alteração de credenciais executado nesta etapa. Não foram ativados serviços adicionais pagos.

## Pagamento: ainda não homologado de ponta a ponta

O provedor encerrou o atendimento em 04/12. A última orientação técnica atribui o bloqueio do Pix a conta ou dados do próprio recebedor e pede nova preferência com outro comprador. Encerramento do chamado não comprova geração de QR Code, compensação ou publicação automática.

O titular ainda não dispõe de um comprador independente. Trocar apenas e-mail, navegador ou banco do cartão do titular não satisfaz essa validação. Não criar dados fictícios para testar produção.

### Próximo teste, quando houver comprador independente

1. A pessoa cria sua própria conta AgendaFácil, confirma o e-mail e prepara um site de teste com dados mínimos. Ela própria preenche seus dados no Mercado Pago; não compartilha senha, documento ou cartão com o suporte.
2. Pelo próprio AgendaFácil, abre a escolha de pagamento desse site e gera um checkout atual. Não reutilizar link antigo ou de outro cliente.
3. Seleciona Pix e verifica se o QR Code pode ser gerado. Esta etapa não comprova pagamento e não exige pagar.
4. Se o bloqueio persistir, registrar horário, navegador, dispositivo e identificador da preferência. Captura deve ocultar dados pessoais. Retomar o atendimento do provedor com essas evidências; não alterar o status da assinatura manualmente.
5. Uma compra real somente por decisão explícita do comprador. Conferir aprovação no provedor, processamento da notificação, crédito de um único período e publicação do site correto. Não confiar só na página de retorno.
6. Validar reserva, acesso do funcionário, cancelamento e fluxo de reembolso autorizado. Pix, boleto e cartão têm resultados separados: sucesso em um meio não certifica os demais.

## Critérios para abrir vendas

- [ ] Ao menos um meio de pagamento comprovado com liberação automática e tratamento de cancelamento/reembolso.
- [ ] Reserva e operação da equipe verificadas no ambiente publicado com o site liberado.
- [ ] Pendências de identificação, contratação, atendimento e enquadramento fiscal tratadas conforme ADEQUACAO-LEGAL.md.
- [ ] Política de recuperação dos dados definida. A cópia do código não é backup das reservas; backup de dados não foi ativado devido à restrição de custo.

Enquanto esses itens estiverem pendentes, a divulgação pode apresentar o projeto em desenvolvimento e recolher interesse. Não prometer que todos os meios estão validados ou que a operação está totalmente regularizada.
