# Validação comercial — atualização de 09/12/2026

## Conferência de lançamento — 09/12/2026

- npm test concluído com sucesso: 257 unitários, 22 de regras Firestore e 2 de Auth/rascunhos locais (281 no total). Emuladores encerrados normalmente; nenhuma cobrança ou reserva real criada nesta etapa.
- Equipe: testes cobrem restrição de listagem/cancelamento por profissional, bloqueio de configurações/gestão e revogação de acesso. Isso não substitui navegação com duas contas reais em produção.
- Painel publicado autenticado carregou com dados. Medição DOM em Chromium nas larguras 320, 360, 390, 430 e 1280 px: sem sobreposição entre data e Atualizar e sem rolagem horizontal. Safari real não testado.
- Metadados atuais de produção: ENFORCE_APP_CHECK=true nas 14 funções; bookingLimits.expiresAt sem TTL. Não alterados esses recursos.
- Firestore: proteção de exclusão habilitada, recuperação pontual desabilitada, nenhuma agenda de backup ou backup listado em southamerica-east1. Sem restauração de dados testada e sem novo serviço pago ativado.
- Revisão do código de contratação/suporte: registro versionado de aceite e protocolo automático de atendimento continuam pendentes; links mailto não implementam esses controles. Não constitui parecer jurídico.
- Atualização sobre o histórico abaixo: reembolso integral do Pix foi confirmado na interface do Mercado Pago e site retirado do ar. Reserva real de teste de 10/12 às 12h cancelada e exibida como Cancelada. Não foi testada nova reserva no horário liberado porque o site estava fora do ar. Cartão e boleto continuam sem confirmação real.
- Prioridades: backup/restauração com orçamento autorizado, registro de contratação e protocolo de suporte, conferência no Safari e acesso de funcionário real. Não anunciar todos os meios de pagamento como homologados.

## Histórico das etapas anteriores

# Validação comercial — atualização de 07/12/2026

## Resultado desta etapa

- Em 07/12: 255 testes unitários passaram, incluindo reservas, equipe, interface e fluxos financeiros simulados. Verificação de arquivos públicos aprovada. Isso não equivale à execução de reservas ou estornos em produção.

- Publicadas no Hosting as melhorias de cadastro, resumo de contratação, privacidade e orientação de reembolso preparadas em ADEQUACAO-LEGAL.md. Isso não conclui as demais pendências desse documento.
- 95 testes direcionados passaram: pagamento por período, ambientes, contrato do SDK, assinaturas, recuperação de criação, durabilidade de notificações e interface. A parte financeira desses testes usa respostas simuladas.
- Auditoria das dependências do repositório público e de Functions: nenhum alerta conhecido na consulta desta data. Não equivale a garantia de ausência de vulnerabilidades.
- Nenhum pagamento, reembolso ou alteração de credenciais executado nesta etapa. Não foram ativados serviços adicionais pagos.

## Pix real: relato do titular e publicação observada

Em 07/12, o titular informou que concluiu um Pix real de R$ 21,90 e recebeu R$ 21,68. O site correspondente foi observado publicado. Não foram lidos extratos, credenciais ou documentos financeiros para esta conferência; o valor recebido e a conclusão do pagamento são relato do titular. A diferença não foi conciliada com o detalhamento da tarifa do provedor.

O titular precisou abrir a agenda no painel. Isso é uma configuração separada da publicação: evita receber reservas antes da revisão dos serviços, horários e contato. Foram acrescentadas orientações na escolha de pagamento, no painel de sites publicados, na configuração da agenda e no suporte.

### O que ainda precisa de evidência real

- Cartão e boleto: não certificados pelo sucesso do Pix.
- Uma reserva completa e a visualização pelo profissional correto no ambiente publicado. Testes automatizados não substituem essa conferência com duas contas reais.
- Cancelamento e reembolso: testes simulados existentes não comprovam restituição financeira. Nenhuma cobrança, reserva ou restituição real foi executada pelo agente nesta etapa.
- Conciliação do pagamento e de um único período de acesso no servidor: não afirmar que os registros financeiros foram auditados a partir do relato do titular.

### Como encerrar a conferência operacional

1. Dono revisa contato, serviços, preços, dias, horários e equipe; abre a agenda e salva.
2. Com um horário combinado, visitante faz uma reserva identificada como teste e guarda a confirmação. Evitar dados sensíveis.
3. Dono e funcionário autorizado verificam a mesma reserva; funcionário não pode acessar a gestão ou reservas de outro profissional.
4. Dono cancela essa reserva de teste e confere que o horário fica disponível novamente. Não cancelar reservas reais de clientes.
5. Comprador decide explicitamente se deseja testar outro meio ou solicitar reembolso. A execução financeira deve ser autorizada e conciliada, sem alterar status manualmente.

## Critérios para abrir vendas

- [ ] Ao menos um meio de pagamento comprovado com liberação automática e tratamento de cancelamento/reembolso.
- [ ] Reserva e operação da equipe verificadas no ambiente publicado com o site liberado.
- [ ] Pendências de identificação, contratação, atendimento e enquadramento fiscal tratadas conforme ADEQUACAO-LEGAL.md.
- [ ] Política de recuperação dos dados definida. A cópia do código não é backup das reservas; backup de dados não foi ativado devido à restrição de custo.

Enquanto esses itens estiverem pendentes, a divulgação pode apresentar o projeto em desenvolvimento e recolher interesse. Não prometer que todos os meios estão validados ou que a operação está totalmente regularizada.
