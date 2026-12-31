# Estado atual — AgendaFácil

**Base de inspeção:** 31/12/2026, commit público `6a6319b09cbf92f937b0c662a41aece4752ec18c` da main. Este documento descreve o checkout, não o estado de produção. Confirme o commit antes de continuar uma tarefa.

## Componentes encontrados no repositório

- Interface HTML, CSS e JavaScript em `public/`; backend Firebase Cloud Functions em `functions/`; Firebase Authentication, Firestore e Hosting.
- Regras e índices: `firestore.rules`, `firestore.indexes.json`; ambiente real fica fora do repositório.
- Testes unitários, regras/integração com Firestore emulado e fluxo local de autenticação/rascunhos. Há testes de apresentação da agenda em navegador na pasta `tests/manual/`.
- Um workflow existente de validação (`validate.yml`) verifica publicação, recursos, testes e auditorias; não faz deploy. Outro workflow (`availability.yml`) verifica páginas públicas sem consultar dados de clientes.
- A última alteração da base inspecionada prioriza agendas abertas e melhora navegação móvel, solicitações e orientação de reserva.

## Revisão na branch de QA

- Em 31/12/2026: revisão na branch isolada `chore/memoria-ia-qa-20261231` com 340 testes completos aprovados, dois audits sem alertas conhecidos, Chromium local e restauração sintética conferidos. Consulte o [registro da sessão](../PASSAGEM.md) para limites.
- O workflow adicional `qa-isolado.yml` é exclusivo de validação e testes sem serviços reais, incluindo navegador e importação de documentos sintéticos; confira a execução antes de confiar nele. A branch não modifica a main nem a configuração implantada.

## Próximo trabalho

- Manter documentação e passagem atualizadas, com referência a branch/commit.
- Validar regressões com os comandos em [QA](QA.md) antes de alterar a aplicação.
- Verificar os pontos abertos do [ROADMAP](../ROADMAP.md) e o histórico de [PASSAGEM](../PASSAGEM.md) antes de anunciar qualquer funcionalidade ou pagamento como homologado.
- Conferir o estado de backup/restauração, analytics e integrações autorizadas separadamente. O checkout não comprova sua configuração real.
- Nunca usar um teste real ou alterar produção para atualizar esta nota. Descrever o que ainda não foi verificado.

## Onde ler

[Regras dos agentes](../AGENTS.md) · [Decisões](DECISOES.md) · [Passagem](../PASSAGEM.md) · [QA](QA.md) · [Segurança](../SECURITY.md) · [Continuidade](CONTINUIDADE.md).
