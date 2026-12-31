// Ensaio destrutivo SOMENTE em dois processos locais do Firestore Emulator.
// Não executa comandos de backup/restore da nuvem nem aceita origem ou destino externos.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname,'..');
const project = 'demo-agendafacil-recovery';
const base = path.join(root,'.firebase');
fs.mkdirSync(base,{recursive:true});
const tmp = fs.mkdtempSync(path.join(base,'recovery-rehearsal-'));
const config = path.join(tmp,'firebase.json');
const backup = path.join(tmp,'snapshot');
const env = {...process.env,GCLOUD_PROJECT:project,FIREBASE_CLI_DISABLE_UPDATE_CHECK:'true',
  XDG_CONFIG_HOME:path.join(tmp,'cli-config')};
for (const key of ['GOOGLE_APPLICATION_CREDENTIALS','FIREBASE_TOKEN','FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','FIREBASE_CONFIG','FIREBASE_PROJECT']) delete env[key];
// O Firebase CLI 15 aplica proxy global mesmo ao hub loopback. A etapa é exclusivamente
// local e exige o binário previamente obtido em npm test; não roteie o hub para um proxy remoto.
for (const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy','NODE_USE_ENV_PROXY']) delete env[key];
env.NO_PROXY=env.no_proxy='127.0.0.1,localhost';
try {
  fs.copyFileSync(path.join(root,'firestore.rules'),path.join(tmp,'firestore.rules'));
  fs.writeFileSync(config,JSON.stringify({firestore:{rules:'firestore.rules'},
    emulators:{firestore:{host:'127.0.0.1',port:18080},hub:{host:'127.0.0.1',port:14400},
      logging:{host:'127.0.0.1',port:14500},ui:{enabled:false},singleProjectMode:true}}));
  const cli = require.resolve('firebase-tools/lib/bin/firebase.js');
  function run(extra,action) {
    const {status,error}=spawnSync(process.execPath,[cli,'emulators:exec','--only','firestore',
      '--project',project,'--config',config,...extra,'node scripts/backup-fixture.js '+action],
      {cwd:root,env,stdio:'inherit',timeout:180000});
    if(error || status!==0) throw Error('Ensaio falhou em '+action+': '+(error?.message||status));
  }
  // Processo 1: dados novos e sintéticos; exportação após encerramento.
  run(['--export-on-exit',backup],'seed');
  const metadata=JSON.parse(fs.readFileSync(path.join(backup,'firebase-export-metadata.json'),'utf8'));
  if(!metadata.firestore || !fs.existsSync(path.join(backup,metadata.firestore.path))) throw Error('Exportação incompleta');
  console.log('Exportação sintética com metadados do Firestore conferida.');
  // Processo 2: instância nova, importação apenas do snapshot gerado acima.
  run(['--import',backup],'verify');
  console.log('Ensaio de exportação + restauração local aprovado; nenhuma cópia real utilizada.');
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}
