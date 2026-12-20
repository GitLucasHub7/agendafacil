// Prévia somente com dados fictícios. Nenhuma credencial, SDK Firebase ou chamada externa.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const pub = path.resolve(__dirname, '../../public');
const host = process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1';
const assets = new Set(['agenda.css', 'auth.css', 'styles.css', 'agenda.js']);
const html = fs.readFileSync(path.join(pub, 'agenda.html'), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
  .replace(/<link\b[^>]*https:\/\/fonts[^>]*>/g, '')
  .replace('</body>', '<script src="/fixture.js"></script><script src="/agenda.js"></script></body>');
function fixture() {
  const role = new URLSearchParams(location.search).get('role') === 'staff' ? 'staff' : 'owner';
  const individual = new URLSearchParams(location.search).get('mode') === 'individual';
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const rows = [
    { id: 'a', name: 'Lia Martins', service: 'Corte e finalização', professionalName: 'Bia', time: '14:30', status: 'confirmed' },
    { id: 'b', name: 'Rui Alves', service: 'Barba', professionalName: 'Caio', time: '14:30', status: 'confirmed' },
    { id: 'c', name: 'Nina Reis', service: 'Corte', time: '09:00', status: 'cancelled' }
  ];
  if (individual) { rows.splice(1); delete rows[0].professionalName; }
  window.AF = {
    requireUser: async () => {},
    functions: { httpsCallable: () => async ({ action, date, bookingId }) => {
      if (action === 'cancel') {
        const row = rows.find(r => r.id === bookingId);
        if (row) row.status = 'cancelled';
      } else if (action !== 'list') throw Error('Prévia de reservas. Configurações desativadas.');
      return { data: { role, siteName: 'Barbearia de demonstração', start: '08:00', end: '18:00',
        settings: { enabled: true, days: [1], services: [], blockedDates: [] },
        bookings: date === today ? rows.filter(r => role === 'owner' || r.id === 'a') : [] } };
    } }
  };
}
const url = '/agenda.html?site=demo12345678';
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'none'; style-src 'self' 'unsafe-inline'; form-action 'none'");
  if (pathname === '/') { res.writeHead(302, { Location: url }); return res.end(); }
  if (pathname === '/agenda.html') { res.setHeader('Content-Type','text/html; charset=utf-8'); return res.end(html); }
  if (pathname === '/fixture.js') { res.setHeader('Content-Type','text/javascript'); return res.end('('+fixture.toString()+')();'); }
  const file = pathname.slice(1);
  if (!assets.has(file)) { res.writeHead(404); return res.end(); }
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : 'text/css');
  res.end(fs.readFileSync(path.join(pub, file)));
});
const port = process.argv.includes('--random-port') ? 0 : 4173;
server.listen(port, host, () => console.log('http://localhost:' + server.address().port + url));
