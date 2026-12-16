const { HttpsError } = require('firebase-functions/v2/https');
const TERMS = Object.freeze({"version": "termos-ca9110576389b4dc", "sha256": "ca9110576389b4dcd41f8c5fe39d0e58f0f7537f9e236f105775f2d0ed2a8b42", "url": "/legal/termos-ca9110576389b4dc.html"});
function requireAcceptance(request) {
  const a = request.data?.acceptance;
  if (a?.accepted !== true || a.version !== TERMS.version) throw new HttpsError('failed-precondition', 'Leia e aceite os termos atuais antes de continuar.');
  return a;
}
module.exports = { TERMS, requireAcceptance };
