# AgendaFácil — materiais de divulgação

Preparado em 06/12/2026. Estado: **pré-lançamento**. Textos prontos para revisão e uso manual; nenhuma publicação ou campanha foi executada nesta preparação.

## Público e apresentação

Público inicial: pequenos negócios que atendem com hora marcada, como barbearias, salões e profissionais autônomos.

Apresentação curta: “O AgendaFácil é um projeto para pequenos negócios criarem uma página própria, apresentarem seus serviços e organizarem agendamentos online. Está em preparação para lançamento.”

LinkedIn: mostrar o trabalho, as decisões e os aprendizados para conversar com profissionais e possíveis empregadores. Instagram: explicar o benefício para quem trabalha com agendamentos. Não inventar experiência profissional, clientes atendidos, depoimentos ou resultados financeiros.

## O que podemos afirmar

| Informação | Evidência | Uso |
|---|---|---|
| Editor de página, serviços, disponibilidade e agenda por profissional | Interface e docs/STATUS-AGENDAMENTOS-PAGAMENTOS.md | Mostrar como recursos implementados de um projeto em validação |
| R$ 21,90 por mês, por site | functions/lib/plan.js e public/pagamento.html | Reconfirmar antes do anúncio de vendas |
| Domínio da plataforma agendafacil-online.web.app | Site publicado | Link de apresentação; não chamar de domínio próprio do cliente |
| Pagamentos e publicação automática ainda precisam de validação real completa | docs/VALIDACAO-COMERCIAL.md | Não anunciar “Pix funcionando” nem “pagamentos totalmente liberados” |
| Proteção de acesso e testes implementados | docs/SEGURANCA-2026-12-03.md | Explicar o trabalho sem prometer segurança absoluta |
| Backup de reservas ainda não ativado | docs/CONTINUIDADE.md | Não anunciar backup automático dos dados |

O encerramento do chamado do provedor não libera o anúncio comercial. Antes de usar o texto de lançamento, concluir e registrar os critérios de docs/VALIDACAO-COMERCIAL.md, incluindo pagamento de comprador independente, liberação do site correto, reservas, cancelamento/reembolso e pendências operacionais. Validar cada meio antes de anunciá-lo. Não usar “100% pronto”, “100% seguro” ou “100% legal”.

## LinkedIn 1 — próximo post, com imagem do editor

Uma das partes que mais tenho trabalhado no AgendaFácil é a criação do site pelo próprio cliente.

A ideia é que um profissional que atende com hora marcada consiga escolher o tipo de negócio, personalizar a página e organizar seus serviços e horários.

Na imagem, mostro o editor do projeto: as escolhas ficam à esquerda e a prévia da página aparece ao lado. Separei a criação em etapas para deixar mais claro o que preencher em cada momento.

Estou desenvolvendo com JavaScript e Firebase, usando ferramentas de IA como apoio. Além de implementar recursos, tenho aprendido a revisar o que foi gerado, testar os fluxos e prestar atenção nos detalhes que podem confundir quem usa.

O projeto ainda está em validação antes do lançamento comercial, incluindo a etapa de pagamentos.

Se você estivesse criando o site do seu negócio, o que precisaria estar mais claro nessa tela?

#DesenvolvimentoWeb #JavaScript #Projetos

Imagem: captura real do editor com “Meu negócio” e conteúdo de demonstração, sem conta pessoal ou reservas. Texto alternativo: “Editor do AgendaFácil com etapas de criação à esquerda, opções de tipo de negócio no centro e prévia de uma página de barbearia à direita.” Os valores dos serviços na prévia são exemplos, não o preço da plataforma. Não usar essa captura como tabela de preços.

## LinkedIn 2 — alguns dias depois: acesso da equipe

No AgendaFácil, adicionar funcionários trouxe uma pergunta importante: quem pode ver e alterar cada informação?

O dono do estabelecimento precisa administrar o site e a equipe. Já o funcionário precisa acessar as reservas ligadas ao seu trabalho, sem receber acesso à cobrança ou à configuração do negócio.

Trabalhar nesse fluxo me fez olhar além da tela: esconder um botão não basta. A permissão também precisa ser conferida quando os dados são solicitados ou alterados.

Tenho usado testes automatizados e conferências com contas diferentes para validar essas regras. A validação completa da operação no ambiente publicado ainda está em andamento.

É um dos aprendizados que estou levando desse projeto: cada recurso novo também traz decisões sobre acesso e responsabilidade.

Repositório: https://github.com/GitLucasHub7/agendafacil

#Firebase #DesenvolvimentoWeb #Aprendizado

## LinkedIn 3 — semana seguinte: testes e prontidão

Um teste automatizado passar e uma compra real funcionar são duas verificações diferentes.

No AgendaFácil, os testes simulados ajudam a conferir situações como pagamento pendente, confirmação repetida e estorno. Mas ainda preciso validar a compra real e a liberação automática do site para concluir essa parte do lançamento.

Estou registrando o que foi testado e o que continua pendente para não confundir implementação com funcionamento comprovado.

Construir esse projeto tem me ensinado sobre interface, integração, permissões e, principalmente, como investigar problemas sem pular etapas.

Estou compartilhando essa evolução por aqui e aberto a feedback de quem trabalha com desenvolvimento e qualidade de software.

#DesenvolvimentoWeb #TestesDeSoftware #Projetos

Antes de usar este post, atualizar o estado do pagamento: se já estiver validado, substituir o segundo parágrafo pelo resultado realmente observado. Não manter uma pendência que já foi concluída nem inventar um resultado.

## Instagram — apresentação antes do lançamento

Seu negócio tem hora marcada. Seu site pode ajudar a organizar essa rotina.

Estou preparando o AgendaFácil para reunir a apresentação do seu negócio, os serviços e os agendamentos em um só lugar.

O projeto está em fase de validação antes do lançamento. Por aqui, vou mostrar como funciona a criação da página e a organização dos horários.

Você trabalha com agendamentos? Conta nos comentários qual é a maior dificuldade na sua rotina.

#AgendaFacil #AgendamentoOnline #PequenosNegocios

Visual sugerido: captura real do editor ou demonstração com dados fictícios. Não incluir botão “Assine agora” nesta fase.

## Bio do Instagram — pré-lançamento

Site e agenda para quem trabalha com hora marcada.
Projeto em preparação para lançamento.
Acompanhe as novidades por aqui.

## Anúncio de lançamento — NÃO PUBLICAR AINDA

Usar somente após os critérios comerciais estarem concluídos e o preço e os recursos abaixo serem reconfirmados.

O AgendaFácil chegou para ajudar quem trabalha com hora marcada a apresentar seu negócio e organizar os agendamentos online.

Crie sua página, personalize a apresentação, cadastre serviços e organize a agenda dos profissionais do seu estabelecimento.

O plano custa R$ 21,90 por mês, por site. Criar a conta não inicia uma cobrança: você confere as condições e escolhe a modalidade antes de contratar.

Conheça o AgendaFácil: https://agendafacil-online.web.app

Dúvidas? Fale pelo e-mail agendafacilaf@gmail.com.

#AgendaFacil #AgendamentoOnline #PequenosNegocios

Não acrescentar Pix, boleto ou cartão à chamada sem validação específica do meio. Não usar “teste grátis” ou período gratuito: não há essa oferta documentada.

## Sequência manual sugerida

1. Próxima publicação: LinkedIn 1 com a captura do editor. Responder aos comentários com exemplos reais do projeto.
2. Três ou quatro dias depois: LinkedIn 2 sobre acesso da equipe.
3. Semana seguinte: LinkedIn 3, com o estado atualizado dos testes. O intervalo é uma sugestão de rotina sustentável, não uma promessa de alcance.
4. Instagram: usar a apresentação quando o perfil estiver pronto; mostrar o produto antes de pedir uma compra.
5. Após validar o lançamento: reconferir o checklist e usar o anúncio comercial. Começar com divulgação orgânica; não há orçamento nem autorização de anúncios pagos nesta preparação.

## Conferência antes de publicar

- [ ] O texto corresponde ao estágio atual do projeto.
- [ ] A imagem mostra uma tela real e não contém e-mail pessoal, CPF, telefone, reservas, QR Code, código Pix, tokens ou sessão de pagamento.
- [ ] O preço da plataforma não é confundido com preços de exemplo dos serviços do cliente.
- [ ] Links, suporte e leitura no celular conferidos.
- [ ] Não há promessa de pagamentos, segurança, conformidade ou resultado ainda não comprovado.
- [ ] Para anúncio comercial: critérios de VALIDACAO-COMERCIAL.md concluídos com evidência.

Não foram criados anúncios pagos, agendamentos automáticos, listas de contatos ou formulários de captação. Publicar e responder mensagens são ações separadas desta preparação.
