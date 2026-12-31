# AgendaFácil — regras para qualquer agente

Este é o repositório público, com configuração demonstrativa, do construtor de sites de agendamento. Trabalhe em português com documentação curta, verificável e sem dados privados.

## Antes de mudar algo

1. Leia este arquivo, [estado atual](docs/ESTADO-ATUAL.md), [decisões](docs/DECISOES.md) e o registro mais recente em [PASSAGEM](PASSAGEM.md). Consulte [ROADMAP](ROADMAP.md), [arquitetura](docs/ARQUITETURA.md) e [segurança](SECURITY.md) conforme a tarefa. Registros anteriores são históricos; confirme o que ainda vale no código e com o responsável.
2. Confira `git status --short`, branch e commit. Não descarte alterações de outras pessoas. Use uma branch ou worktree isolada para cada tarefa e preserve as versões publicadas.
3. Se faltar uma regra de negócio que possa alterar o produto, confirme com o responsável. Em mudanças importantes, apresente um plano pequeno e os critérios de aceite antes de alterar código.

## Limites invariáveis

- Não faça deploy, merge na main, migração, mudança de dados ou criação de serviços cobrados sem autorização específica. Não realize reservas, cobranças, estornos ou cadastros reais para testar.
- Use apenas `demo-agendafacil`, emuladores locais e gateways simulados para testes automatizados. Um projeto de homologação remoto autorizado deve ser isolado, com propriedade de analytics e dados fictícios próprios.
- Preserve personalização, páginas de demonstração, conteúdo publicado, regras de acesso e dados existentes. Não altere domínio, cobrança, atendimento ou política comercial por conveniência técnica.
- Nunca coloque credenciais, dados de clientes, chaves, links de sessão, relatórios privados ou configurações reais no repositório, notas compartilhadas, logs ou issues. Consulte SECURITY.md.
- Modifique somente o necessário. A configuração demonstra o produto, não é prova de que o ambiente publicado usa a mesma configuração.

## Verificar e entregar

- Use Node 22, Java 21+, dependências travadas no lockfile. Veja [QA](docs/QA.md).
- Execute os testes apropriados e a verificação de publicação antes de publicar uma branch. Para mudanças de lógica ou interface, acrescente regressões. Para mudanças de layout, faça teste de navegador com dados fictícios.
- Diferencie teste de unidade, emulador, navegador simulado, aparelho real, homologação e produção. Registre comandos e resultados; não invente evidência.
- Revise `git diff --check` e o diff para segredos, escopo e alterações concorrentes. Não faça push de histórico que tenha contido dados privados.
- Atualize [PASSAGEM](PASSAGEM.md) e, quando apropriado, [estado atual](docs/ESTADO-ATUAL.md) ou [decisões](docs/DECISOES.md). Informe a branch, o commit, os arquivos, testes, pendências e próximo passo. Finalizar a documentação não autoriza deploy.

## Memória compartilhada

Os arquivos Markdown deste projeto são a fonte de verdade compartilhada. Codex e Antigravity usam este arquivo na raiz; Claude usa CLAUDE.md. Abra a pasta do checkout como cofre do Obsidian, se desejar, sem copiar os arquivos nem instalar plugins. Não use a memória de um chat como confirmação de estado do repositório.
