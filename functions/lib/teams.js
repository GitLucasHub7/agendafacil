const crypto = require('node:crypto');
const { HttpsError } = require('firebase-functions/v2/https');
const fail = (code, message) => { throw new HttpsError(code, message); };
const memberId = (siteId, uid) => crypto.createHash('sha256').update(JSON.stringify([siteId, uid])).digest('hex');
function makeTeams({ db, getUserByEmail, now = () => Date.now() }) {
  const configRef = siteId => db.collection('bookingSettings').doc(siteId);
  const memberRef = (siteId, uid) => db.collection('teamMembers').doc(memberId(siteId, uid));
  async function access(siteId, auth, tx) {
    const read = ref => tx ? tx.get(ref) : ref.get();
    const site = await read(db.collection('sites').doc(siteId));
    if (!site.exists) fail('not-found', 'Site não encontrado.');
    if (site.data().ownerUid === auth.uid) return { site: site.data(), owner: true };
    const member = await read(memberRef(siteId, auth.uid));
    const config = await read(configRef(siteId));
    const professional = config.data()?.professionals?.find(p => p.id === member.data()?.professionalId && p.active);
    if (!auth.token?.email_verified || !member.exists || member.data().ownerUid !== site.data().ownerUid || !professional) fail('not-found', 'Site não encontrado.');
    return { site: site.data(), owner: false, professionalId: professional.id };
  }
  async function myTeams(auth) {
    if (!auth.token?.email_verified) return { teams: [] };
    const rows = await db.collection('teamMembers').where('uid', '==', auth.uid).get();
    const teams = [];
    for (const row of rows.docs) {
      try { const a = await access(row.data().siteId, auth); teams.push({ siteId: row.data().siteId, name: a.site.name }); }
      catch (err) { if (err.code !== 'not-found') throw err; }
    }
    return { teams };
  }
  async function manage(siteId, auth, body) {
    let user;
    if (body.action === 'grantMember') {
      if (!auth.token?.email_verified) fail('failed-precondition', 'Confirme seu e-mail antes de liberar acessos.');
      if (typeof body.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) fail('invalid-argument', 'Informe o e-mail do funcionário.');
      try { user = await getUserByEmail(body.email.trim().toLowerCase()); }
      catch (err) { if (err.code !== 'auth/user-not-found') throw err; }
      if (!user || !user.emailVerified || user.disabled) fail('failed-precondition', 'O funcionário precisa criar uma conta AgendaFácil e confirmar o e-mail primeiro.');
      if (user.uid === auth.uid) fail('invalid-argument', 'Você já tem acesso como dono.');
    }
    return db.runTransaction(async tx => {
      const a = await access(siteId, auth, tx);
      if (!a.owner) fail('permission-denied', 'Somente o dono pode gerenciar a equipe.');
      const snap = await tx.get(configRef(siteId));
      if (!snap.exists) fail('failed-precondition', 'Salve os serviços e a disponibilidade antes de cadastrar a equipe.');
      const professionals = [...(snap.data().professionals || [])];
      const index = professionals.findIndex(p => p.id === body.professionalId);
      if (body.action === 'addProfessional') {
        if (professionals.length >= 12) fail('resource-exhausted', 'Limite de 12 profissionais, incluindo os pausados. Reative ou renomeie um cadastro existente.');
        professionals.push({ id: crypto.randomUUID(), name: validName(body.name), active: true });
        tx.update(configRef(siteId), { professionals, updatedAtMs: now() });
      } else if (body.action === 'updateProfessional') {
        if (index < 0 || typeof body.active !== 'boolean') fail('invalid-argument', 'Profissional inválido.');
        professionals[index] = { ...professionals[index], name: validName(body.name), active: body.active };
        tx.update(configRef(siteId), { professionals, updatedAtMs: now() });
      } else if (body.action === 'grantMember') {
        if (index < 0 || !professionals[index].active) fail('invalid-argument', 'Selecione um profissional ativo.');
        const members = await tx.get(db.collection('teamMembers').where('siteId', '==', siteId));
        for (const row of members.docs) if (row.data().professionalId === body.professionalId && row.data().uid !== user.uid) tx.delete(db.collection('teamMembers').doc(row.id));
        tx.set(memberRef(siteId, user.uid), { siteId, ownerUid: auth.uid, uid: user.uid, professionalId: body.professionalId, email: user.email, updatedAtMs: now() });
      } else if (body.action === 'revokeMember') {
        if (index < 0) fail('invalid-argument', 'Profissional inválido.');
        const members = await tx.get(db.collection('teamMembers').where('siteId', '==', siteId));
        for (const row of members.docs) if (row.data().professionalId === body.professionalId) tx.delete(db.collection('teamMembers').doc(row.id));
      } else fail('invalid-argument', 'Ação inválida.');
      return { saved: true };
    });
  }
  return { access, myTeams, manage };
}
function validName(name) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60 || /[\p{Cc}\p{Cf}]/u.test(name)) fail('invalid-argument', 'Nome do profissional deve ter entre 2 e 60 caracteres.');
  return name.trim();
}
module.exports = { makeTeams, memberId };
