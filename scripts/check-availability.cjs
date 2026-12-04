'use strict';
const { setTimeout: wait } = require('node:timers/promises');

async function check(url, request = fetch, pause = wait) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await request(url, {
        method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(15000),
      });
      if (response.status === 200) return true;
    } catch { /* Timeout, DNS and TLS failures count as unavailable. */ }
    if (attempt < 3) await pause(10000);
  }
  return false;
}

async function main() {
  const base = 'https://agendafacil-online.web.app';
  for (const route of ['/', '/login.html']) {
    const ok = await check(base + route);
    console.log(`${ok ? 'OK' : 'FALHA'}: ${base}${route}`);
    if (!ok) process.exitCode = 1;
  }
}
module.exports = { check };
if (require.main === module) main().catch(() => { process.exitCode = 1; });
