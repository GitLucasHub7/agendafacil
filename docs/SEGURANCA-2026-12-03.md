# Verificação de segurança — 03/12/2026

Revisão limitada de código, regras, dependências e respostas públicas. Não é pentest completo nem investigação de incidente. Não comprova ausência de vulnerabilidades.

## Dependências

O lockfile das Functions tinha dois pacotes com alertas: websocket-driver (severidade agregada crítica) e fast-xml-parser (moderada). Atualizados pelo npm dentro das restrições existentes, sem --force. Nenhuma mudança nas versões diretas de Firebase Admin, Firebase Functions ou Mercado Pago.

Ferramentas de desenvolvimento também tinham seis pacotes sinalizados. Lockfile atualizado; overrides de glob/minimatch atualizados e tar fixado em 8.1.1 (Node >=22). Auditorias posteriores da raiz e das Functions retornaram zero vulnerabilidades conhecidas na consulta. Isso não avalia todas as possibilidades de exploração e depende da base de alertas disponível.

- https://github.com/advisories/GHSA-j7r2-xppq-m353
- https://github.com/advisories/GHSA-7cfw-w2rf-f3jc

## Controles verificados

- Regras locais: leitura de sites/assinaturas restrita ao dono; alteração de estado de publicação/cobrança pelo navegador proibida; campos e limites de conteúdo validados em criação e atualização; outras coleções privadas negadas por padrão. Equipe usa funções autenticadas, não leitura direta do banco.
- Código da equipe: posse checada antes da consulta da conta do funcionário; conta verificada e profissional ativo; cancelamento revalida permissão dentro da transação. Não foi identificada quebra de isolamento no escopo revisado.
- Código das reservas: validação de campos, transações de ocupação e limites por IP/telefone. App Check não substitui autorização nem garante ausência de abuso.
- HTTPS publicado: HSTS, CSP, proteção contra enquadramento, nosniff e restrições de permissões presentes.
- Requisição pública sem assinatura ao livePaymentWebhook retornou 401. Chamada de manageBookings sem App Check retornou 401. Nenhum pagamento ou dado de cliente foi criado nesses testes.
- HMAC do webhook usa comparação de tempo constante; processamento consulta o provedor antes de alterar estado. Esta etapa não homologou pagamento real nem revisou integralmente cada fluxo financeiro.

## Limites e próximos controles

- A revisão das regras locais não confirma, sozinha, que são idênticas à versão implantada.
- Não foram auditados todos os papéis IAM, sessões, MFA de administradores, acessos de terceiros ou valores de segredos.
- Conferir backup/restauração, alertas de custo, monitoramento de incidentes, retenção e expiração efetiva dos limites de reserva. maxInstances não é teto de gastos.
- Avaliar abuso por usuários autenticados (incluindo consultas repetidas de elegibilidade de funcionários pelo dono), spam de reservas e limites distribuídos. Não executar testes de carga em produção nesta tarefa.
- A conformidade jurídica segue separadamente no rascunho de adequação; segurança técnica não substitui obrigações fiscais, contratuais ou de privacidade.

## Validação

O teste textual de regras foi ajustado para normalizar CRLF no Windows, sem enfraquecer as asserções. Resultados finais de testes e implantação devem ser registrados após conclusão; não presumir deploy a partir deste documento.

## Conclusão da etapa — conferida em 04/12/2026

- Suíte completa após atualização: 253 testes unitários, 22 de regras/integração e 2 locais passaram (277 no total).
- Cópia pública: sete testes de paridade passaram e verificação de publicação não encontrou padrões proibidos; configurações demo preservadas.
- Log do deploy confirma atualização bem-sucedida das 14 Functions e conclusão. Não houve deploy de regras ou Hosting nesta etapa.
- Após deploy: webhook sem assinatura e agenda sem App Check retornaram HTTP 401; página inicial retornou 200. Nenhuma cobrança foi realizada.
- Relatório e correções não encerram as pendências jurídicas, fiscais, de backup/IAM ou a homologação financeira real descritas acima.