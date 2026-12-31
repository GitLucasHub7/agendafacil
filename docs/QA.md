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
python tests/manual/browser-smoke.py
```

Em Linux, as dependências de sistema do Playwright podem ser necessárias. Não instale pacotes de sistema sem autorização.

Para testar apenas um motor ou usar um Chromium já instalado, escolha explicitamente:

```sh
python tests/manual/agenda-layout.py --browser chromium
python tests/manual/agenda-layout.py --browser chromium --chromium-executable /usr/bin/chromium
```

O teste usa um servidor de prévia em porta aleatória e o encerra. Chromium/WebKit são motores automatizados, não equivalem a Safari em aparelho físico. Se o motor ou navegador estiver indisponível, registre a limitação; não conte-o como aprovado.

### Evolução da cobertura

- Manter o workflow de validação existente como primeiro portão. O workflow `qa-isolado.yml` nesta branch acrescenta validação, restauração sintética e navegador, sem acesso a credenciais/deploy. Ele é disparado por push nesta branch, PR para main e execução manual quando disponível; verificar seus resultados em Actions.
- O novo smoke de navegador carrega scripts reais com Firebase fictício; testa vitrine, consentimento para reservar, confirmação, entrada/recuperação, painel, aceite antes de alcançar um checkout fictício interceptado localmente e saída. O navegador bloqueia toda requisição de rede externa; não há pagamento, e-mail ou cadastro real.
- Testes de regras e gateways simulados continuam necessários: o Playwright de layout não verifica a autorização no servidor.
- Homologação remota, analytics e pagamento externo têm plano separado, requerem ambiente e autorização explícitos e não substituem regras/testes. Não execute esses fluxos em produção por padrão.
- Repetir restauração sintética (`npm run test:restore`) depois de `npm test`. Revisar achados de segurança de forma privada.

## Ensaio de backup local

Depois de `npm test` (emulador já instalado), execute:

```sh
npm run test:restore
```

O script cria uma instância local dedicada `demo-agendafacil-recovery` com 11 documentos inteiramente fictícios, exporta com o recurso de backup do emulador, inicia outro processo local importando o snapshot e compara os documentos e permissões. O diretório temporário é removido no encerramento. Não é uma restauração de backup gerenciado da nuvem e não testa exportação de contas Auth, permissões IAM, segredos, configurações de rede ou Cloud Functions. Nunca aponte esses comandos para um projeto real.

## Registro de evidência

Anote em PASSAGEM.md: commit e ambiente, comandos executados, total de aprovados/falhas, motores/larguras (quando aplicável), o que não foi verificado e riscos remanescentes. Não inclua logs com dados pessoais, senhas, IDs de sessões ou resultados financeiros reais.
