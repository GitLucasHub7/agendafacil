# Validação reproduzível, sem produção

## Antes de qualquer execução

Abra um checkout isolado do repositório público. Verifique `git status --short` e o commit. Confirme que o projeto é `demo-agendafacil`; nunca carregue arquivos de configuração privados para estes testes. Não use contas, pagamentos, reservas ou dados reais.

## Validação existente (Node 22, Java 21+)

```sh
npm ci --ignore-scripts
npm --prefix functions ci --ignore-scripts
npm run check:publication
npm run check:assets
npm test
npm audit --audit-level=moderate
npm --prefix functions audit --audit-level=moderate
git diff --check
```

O comando `npm test` inclui testes unitários, regras/transações no Firestore Emulator e integração de Authentication, Firestore e Hosting na prévia local. Checkout e condições financeiras são simulados. A validação contínua já existe em `.github/workflows/validate.yml`, em pushes da main, PRs e execução manual; não contém deploy.

## Playwright: regressão real de layout em navegador

O teste existente carrega a agenda com uma fixture local que remove os SDKs de produção e bloqueia conexões externas. Valida papéis, reservas fictícias, cancelamento, mudança de data, ausência de rolagem horizontal, tamanho dos botões e layout responsivo. Não usa Firebase real, gateways ou contas externas.

Em ambiente Python isolado (por exemplo, um ambiente virtual fora do checkout):

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium webkit
python tests/manual/agenda-layout.py
```

Em Linux, as dependências de sistema do Playwright podem ser necessárias. Não instale pacotes de sistema sem autorização.

Para testar apenas um motor ou usar um Chromium já instalado, escolha explicitamente:

```sh
python tests/manual/agenda-layout.py --browser chromium
python tests/manual/agenda-layout.py --browser chromium --chromium-executable /usr/bin/chromium
```

O teste usa um servidor de prévia em porta aleatória e o encerra. Chromium/WebKit são motores automatizados, não equivalem a Safari em aparelho físico. Se o motor ou navegador estiver indisponível, registre a limitação; não conte-o como aprovado.

### Evolução da cobertura

- Manter o workflow existente como primeiro portão. A próxima etapa de CI é um job separado de navegador, sem credenciais/deploy, com Playwright e browsers instalados na versão travada, execução do script acima e relatórios apenas sintéticos. Verificar o job em branch/PR antes de depender dele. Ainda não configurado em Actions.
- Expandir os testes de navegador para entrada, login/recuperação, agenda pública e painel, com emuladores/fictícios, e chegada à tela de pagamento sem finalizar cobrança.
- Testes de regras e gateways simulados continuam necessários: o Playwright de layout não verifica a autorização no servidor.
- Homologação remota, analytics e pagamento externo têm plano separado, requerem ambiente e autorização explícitos e não substituem regras/testes. Não execute esses fluxos em produção por padrão.
- Validar restauração de backups em ambiente isolado e revisar achados de segurança de forma privada.

## Registro de evidência

Anote em PASSAGEM.md: commit e ambiente, comandos executados, total de aprovados/falhas, motores/larguras (quando aplicável), o que não foi verificado e riscos remanescentes. Não inclua logs com dados pessoais, senhas, IDs de sessões ou resultados financeiros reais.
