# Equipe e agendamentos

O dono abre **Meus sites → Agenda e serviços**, salva serviços e disponibilidade e cadastra os profissionais em **Equipe e acessos**. O cadastro passa a aparecer na reserva pública do site publicado. Não é necessário comprar uma assinatura por funcionário.

- Até 12 cadastros por estabelecimento, incluindo os pausados. Os nomes são públicos.
- O visitante escolhe o profissional; profissionais distintos podem atender no mesmo horário.
- Dias, serviços, feriados e horário de funcionamento são comuns ao negócio. Escalas e serviços exclusivos por profissional ainda não estão disponíveis.
- Reservas feitas antes da equipe não são atribuídas automaticamente: ficam sob gestão do dono e continuam bloqueando o horário para todos.
- Pausar impede novas reservas e o acesso individual, sem apagar histórico. O dono precisa comunicar qualquer cancelamento aos clientes.

## Acesso individual

O funcionário cria sua própria conta AgendaFácil e confirma o e-mail. O dono, também com e-mail confirmado, informa esse endereço em **Liberar acesso**. Não são enviados convites automáticos. O funcionário entra com sua própria senha e abre **Meus sites → Minhas equipes**.

Cada conta corresponde a um profissional por estabelecimento; cada profissional possui no máximo uma conta de funcionário autorizada. Substituir uma conta revoga o vínculo anterior. O acesso inclui o histórico de reservas daquele cadastro profissional; não reutilize um cadastro de uma pessoa para outra sem considerar esse histórico.

Funcionários podem consultar e cancelar somente as reservas do profissional vinculado. Não podem modificar o site, serviços, equipe, publicação ou pagamentos. O dono remove acessos pelo mesmo painel. A exclusão da conta remove seus vínculos de equipe.

## Implementação e limites

`bookingSettings/{siteId}.professionals` guarda identificadores estáveis, nomes e situação. `teamMembers/{hash(siteId,uid)}` guarda os vínculos privados. O navegador não lê ou escreve essas coleções diretamente: todas as ações passam por funções autenticadas e App Check. A disponibilidade pública contém apenas identificador e nome dos profissionais ativos.

Reservas e ocupação são gravadas em transação. As chaves de ocupação combinam profissional e intervalo de 15 minutos; chaves antigas sem profissional continuam bloqueando todos. Cancelamentos revalidam o vínculo dentro da transação, inclusive sob revogação concorrente. Nenhum acesso financeiro é concedido pela equipe.

Não há notificações automáticas, sincronização com calendários externos ou cobrança de serviços do estabelecimento.
