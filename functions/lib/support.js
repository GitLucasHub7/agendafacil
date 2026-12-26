const { HttpsError } = require('firebase-functions/v2/https');
const { requireAuth } = require('./sites');
const { createHash } = require('node:crypto');
function makeSupport({ db, now = () => Date.now() }) {
  return async request => {
    const auth = requireAuth(request), b = request.data || {};
    const staff = auth.token?.support === true;
    const fail = (code, message) => { throw new HttpsError(code, message); };
    if (b.action === 'updates') {
      // No painel, consultar somente os pedidos do próprio usuário, sem devolver mensagens.
      const rows = await db.collection('supportTickets').where('ownerUid','==',auth.uid)
        .orderBy('updatedAtMs','desc').orderBy('__name__','desc').limit(10).get();
      return {updates:rows.docs.flatMap(d=>{
        const last=d.data().replies?.at(-1);
        return last?.from==='support' ? [{id:d.id,at:last.at}] : [];
      })};
    }
    if (b.action === 'list') {
      const order = b.recent ? 'updatedAtMs' : 'createdAtMs';
      const query = staff ? db.collection('supportTickets') : db.collection('supportTickets').where('ownerUid', '==', auth.uid);
      if (b.cursor && (!Number.isSafeInteger(b.cursor.time) || !/^[a-f0-9]{64}$/.test(b.cursor.id || ''))) fail('invalid-argument', 'Página inválida.');
      let page = query.orderBy(order, 'desc').orderBy('__name__', 'desc');
      if (b.cursor) page = page.startAfter(b.cursor.time, b.cursor.id);
      const rows = await page.limit(50).get();
      const last = rows.docs.at(-1);

      return { staff, cursor: rows.docs.length === 50 ? { time:last.data()[order], id:last.id } : null, tickets: rows.docs.map(d => { const v=d.data(); return { id:d.id, protocol:v.protocol, category:v.category, message:v.message, status:v.status, createdAtMs:v.createdAtMs, updatedAtMs:v.updatedAtMs, replies:(v.replies || []).map(({from,message,at})=>({from,message,at})) }; }) };
    }
    if (b.action === 'reply') {
      if (!staff && auth.token?.email_verified !== true) fail('failed-precondition','Confirme seu e-mail antes de responder.');
      if (typeof b.id !== 'string' || !/^[a-f0-9]{64}$/.test(b.id) ||
          typeof b.requestKey !== 'string' || !/^[a-f0-9-]{32,64}$/i.test(b.requestKey) ||
          typeof b.message !== 'string' || !b.message.trim() || b.message.length > 1500)
        fail('invalid-argument','Escreva uma resposta de até 1500 caracteres.');
      const ref = db.collection('supportTickets').doc(b.id);
      const key = createHash('sha256').update(auth.uid+':'+b.requestKey).digest('hex');
      const message = b.message.trim();
      return db.runTransaction(async tx => {
        const ticket = (await tx.get(ref)).data();
        if (!ticket || (!staff && ticket.ownerUid !== auth.uid)) fail('not-found','Chamado não encontrado.');
        const replies = ticket.replies || [];
        const previous = replies.find(r=>r.key===key);
        if (previous) {
          if (previous.message!==message) fail('already-exists','Resposta já registrada. Atualize os chamados.');
          return {ok:true};
        }
        if (replies.length >= 30) fail('resource-exhausted','Limite de mensagens atingido. Abra um novo chamado com este protocolo.');
        const at = now();
        const reply = {key, from:staff?'support':'customer', message, at};
        tx.update(ref,{replies:[...replies,reply], updatedAtMs:at, status:staff?'in_progress':'open'});
        return {ok:true};
      });
    }
    if (b.action === 'status') {
      if (!staff) fail('permission-denied', 'Acesso restrito ao suporte autorizado.');
      if (!/^[a-f0-9]{64}$/.test(b.id || '') || !['open','in_progress','resolved'].includes(b.status)) fail('invalid-argument', 'Solicitação inválida.');
      const ref = db.collection('supportTickets').doc(b.id);
      if (!(await ref.get()).exists) fail('not-found', 'Chamado não encontrado.');
      await ref.update({ status: b.status, updatedAtMs: now() }); return { ok: true };
    }
    if (b.action !== 'create' || auth.token?.email_verified !== true) fail('failed-precondition', 'Confirme seu e-mail para abrir um chamado.');
    if (!/^[a-f0-9-]{32,64}$/i.test(b.requestKey || '') || typeof b.message !== 'string' || b.message.trim().length < 10 || b.message.length > 2000 || !['technical','billing','privacy','other'].includes(b.category)) fail('invalid-argument', 'Escolha o assunto e descreva o pedido em 10 a 2000 caracteres.');
    const hash = s => createHash('sha256').update(s).digest('hex');
    const id = hash(auth.uid + ':' + b.requestKey), fingerprint = hash(b.category + ':' + b.message.trim());
    const ref = db.collection('supportTickets').doc(id);
    const rate = db.collection('supportLimits').doc(hash(auth.uid + ':' + Math.floor(now()/86400000)));
    return db.runTransaction(async tx => {
      const old = await tx.get(ref), limit = await tx.get(rate);
      if (old.exists) {
        if (old.data().fingerprint !== fingerprint) fail('already-exists', 'Pedido já enviado. Atualize a página para abrir outro.');
        return { id, protocol: old.data().protocol, status: old.data().status };
      }
      if ((limit.data()?.count || 0) >= 5) fail('resource-exhausted', 'Limite diário de chamados atingido. Use o e-mail de suporte.');
      const protocol = 'AF-' + id.slice(0,16).toUpperCase();
      tx.set(ref, { ownerUid: auth.uid, protocol, category: b.category, message: b.message.trim(), fingerprint, status:'open', createdAtMs: now(), updatedAtMs: now() });
      tx.set(rate, { ownerUid: auth.uid, count: (limit.data()?.count || 0)+1 });
      return { id, protocol, status:'open' };
    });
  };
}
module.exports = { makeSupport };
