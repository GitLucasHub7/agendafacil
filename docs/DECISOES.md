# Decisões vigentes — AgendaFácil

Índice das regras persistentes do produto e do desenvolvimento. Referências históricas: [arquitetura](ARQUITETURA.md), [passagens anteriores](../PASSAGEM.md), [equipe](EQUIPE.md) e [segurança](../SECURITY.md).

| Área | Decisão que deve ser preservada |
|---|---|
| Produto | Criador de sites de agendamento para pequenos negócios, com edição pelo próprio responsável. Não é um marketplace de prestadores nem um projeto de criação manual para cada cliente. |
| Disponibilidade | O estabelecimento decide quando abrir a agenda e configura serviços e horários. O pagamento da plataforma não abre horários por si só. |
| Endereço | A URL pública do site permanece estável; não alterar o endereço a cada mudança de nome. |
| Segurança | Autorizar reservas e operações financeiras no servidor; respeitar os limites e as permissões de dono, equipe e cliente. Não enfraquecer regras, App Check ou validações para facilitar testes. |
| Pagamentos | Mercado Pago cobre a assinatura/período do sistema, não os serviços do negócio. Testar via simuladores e ambientes autorizados; nunca comprovar pagamentos com transações inventadas ou reais não autorizadas. |
| Dados | Identidade de clientes, dados de pagamento, configurações privadas e segredos ficam fora do Git público. Backup de código não equivale a backup de dados. |
| Custos | Manter a estrutura existente; serviços pagos, novos planos ou gastos adicionais exigem confirmação. |
| Publicação | Uma branch e testes não autorizam merge ou deploy. Revisar e solicitar autorização para a publicação. |
| Manutenção | Mudanças pequenas, com branch isolada, testes de regressão, diff revisado e passagem atualizada. |

Adicione uma nova decisão somente quando for confirmada pelo responsável ou demonstrada no código, com data e referência apropriada. Não transforme uma ideia futura em requisito já aprovado. Não registre informação privada aqui.
