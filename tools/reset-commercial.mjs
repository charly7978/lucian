import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const emptyArrays = ['missions','threads','content','learnings','activity','outbox','publications'];
const copy = value => JSON.parse(JSON.stringify(value));
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export function planReset({products, settings, meta = {}, suppressions = [], threads = []}, now = new Date().toISOString()) {
  if (!Array.isArray(products) || !products.length || !settings || Array.isArray(settings) || typeof settings !== 'object')
    throw new Error('No hay catalogo real o ajustes validos. Se cancela sin escribir.');
  if (![suppressions, threads].every(Array.isArray)) throw new Error('Datos comerciales invalidos.');
  const catalog = products.filter(p => p && p.demo !== true);
  if (!catalog.length || catalog.some(p => !p.id || !p.name) || new Set(catalog.map(p=>p.id)).size !== catalog.length)
    throw new Error('Catalogo vacio, incompleto o con ID duplicado. No se modifica.');
  const s = copy(settings);
  s.brand = {...s.brand, name:'GALAPA', website:'https://galapa.com.ar', country:'Argentina'};
  s.onboarding = {...s.onboarding, demoLoaded:false};
  s.autopilot = {...s.autopilot, enabled:true, ensureContent:false};
  s.mission = {...s.mission, scheduledB2B:true, scheduledB2BIntervalHours:4, markets:['Argentina'], maxProspects:8, autoCreateThreads:true};
  // No se reactivan permisos antiguos ni se inicia el envio masivo tras el reset.
  s.email = {...s.email, autopilot:false, followUps:true};
  s.sales = {...s.sales, xalapaAuto:false, coldOutreachAuto:false};
  s.publishing = {...s.publishing, auto:false};
  s.policy = {...s.policy, enabled:false, approvedAt:null, fingerprint:''};
  const retained = copy(suppressions.filter(x => x && x.demo !== true));
  const known = new Set(retained.map(x=>String(x.email || '').trim().toLowerCase()));
  for (const t of threads) {
    if (!t || t.demo) continue;
    const email = String(t.contact?.email || '').trim().toLowerCase();
    if (!validEmail(email) || known.has(email)) continue;
    if (t.optOut || (t.messages || []).some(m=>m.direction==='out')) {
      retained.push({id:crypto.randomUUID(), email, reason:t.optOut?'Baja anterior al reinicio':'Contacto previo al reinicio: revisar antes de volver a contactar', source:'reset-commercial', createdAt:now});
      known.add(email);
    }
  }
  const nextMeta = {createdAt:now, commercialResetAt:now, galapaInitialized:true, agentUsage:{}, lastDigest:null};
  // Cursores y pedidos reales no son simulaciones: evitar reprocesar mensajes y pagos.
  for (const key of ['gmailLastUid','gmailInboxAccount','telegramOffset','xalapaOrders','xalapaStoreSync','lastSendByDomain','lastOutboxSendAt','lastXalapaSendAt'])
    if (Object.hasOwn(meta,key)) nextMeta[key]=copy(meta[key]);
  return {products:copy(catalog), settings:s, meta:nextMeta, suppressions:retained, telegramSessions:{},
    ...Object.fromEntries(emptyArrays.map(k=>[k,[]]))};
}

async function readJson(dir, key, fallback) {
  try { return JSON.parse((await fs.readFile(path.join(dir,key+'.json'),'utf8')).replace(/^\uFEFF/,'')); }
  catch(e) { if (e.code==='ENOENT' && fallback!==undefined) return fallback; throw e; }
}

async function assertOffline() {
  const base=Number(process.env.PORT || process.env.LUCIAN_PORT || 4321);
  const ports=[...new Set([...Array.from({length:8},(_,i)=>4321+i), ...Array.from({length:8},(_,i)=>base+i)])];
  for (const port of ports) for (const host of ['127.0.0.1','::1']) {
    const busy=await new Promise(resolve=>{
      const socket=net.connect({host,port});
      socket.setTimeout(600);
      const finish=value=>{socket.destroy();resolve(value);};
      socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));socket.once('timeout',()=>finish(true));
    });
    if(busy) throw new Error('Puerto '+port+' ocupado. Cierra Lucian y cualquier instancia antes del reset.');
  }
}

async function main() {
  const args=process.argv.slice(2);
  if (args.some(x=>!['--apply','--preview'].includes(x))) throw new Error('Uso: node tools/reset-commercial.mjs --preview | --apply');
  if (args.includes('--apply') && args.includes('--preview')) throw new Error('Elegir un solo modo.');
  const apply=args.includes('--apply');
  const dir=path.resolve(process.env.LUCIAN_DATA_DIR || path.join(root,'data'));
  const st=await fs.lstat(dir);
  if(!st.isDirectory() || st.isSymbolicLink() || path.dirname(dir)===dir || dir===path.resolve(root)) throw new Error('Ruta de datos no valida.');
  await assertOffline();
  const old={products:await readJson(dir,'products'), settings:await readJson(dir,'settings'), meta:await readJson(dir,'meta',{}), suppressions:await readJson(dir,'suppressions',[]), threads:await readJson(dir,'threads',[])};
  const next=planReset(old);
  const counts={catalogo:next.products.length, demosRetiradas:old.products.length-next.products.length, conversacionesArchivadas:old.threads.length, proteccionesConservadas:next.suppressions.length};
  for(const k of emptyArrays.filter(k=>k!=='threads')) {
    const list=await readJson(dir,k,[]);
    if(!Array.isArray(list)) throw new Error('Coleccion invalida: '+k);
    counts[k]=list.length;
  }
  console.log(JSON.stringify({modo:apply?'APLICAR':'VISTA PREVIA',...counts},null,2));
  if(!apply) return;
  const stamp=new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomBytes(4).toString('hex');
  const backup=path.join(path.dirname(dir),'RESGUARDO-RESET-COMERCIAL-'+stamp);
  const stage=await fs.mkdtemp(path.join(path.dirname(dir),'.lucian-reset-'));
  let moved=false;
  try {
    // Se preserva media completa para no perder fotos, incluso rutas heredadas.
    const media=path.join(dir,'media');
    try { await fs.access(media); await fs.cp(media,path.join(stage,'media'),{recursive:true,errorOnExist:true,force:false}); }
    catch(e) { if(e.code!=='ENOENT') throw e; }
    for(const p of next.products) for(const photo of p.photos || []) {
      if(!photo?.file) continue;
      const file=path.resolve(stage,'media',photo.file);
      if(!file.startsWith(path.resolve(stage,'media')+path.sep)) throw new Error('Ruta de foto invalida.');
      if(!(await fs.stat(file)).isFile()) throw new Error('Falta foto del catalogo.');
    }
    for(const [k,v] of Object.entries(next)) await fs.writeFile(path.join(stage,k+'.json'),JSON.stringify(v,null,2)+'\n',{mode:0o600,flag:'wx'});
    const checked=await readJson(stage,'products');
    if(JSON.stringify(checked)!==JSON.stringify(next.products)) throw new Error('Catalogo no coincide.');
    await assertOffline();
    // Detectar escrituras concurrentes de las colecciones criticas antes del cambio.
    for(const k of ['products','settings','meta','suppressions','threads'])
      if(JSON.stringify(await readJson(dir,k,k==='meta'?{}:k==='suppressions'||k==='threads'?[]:undefined))!==JSON.stringify(old[k])) throw new Error('Datos cambiaron durante el reset. Se cancela.');
    await fs.rename(dir,backup); moved=true;
    try { await fs.rename(stage,dir); }
    catch(e) { await fs.rename(backup,dir); moved=false; throw e; }
    console.log('RESET COMPLETADO. Catalogo preservado: '+checked.length);
    console.log('Respaldo local completo (privado, contiene datos y claves): '+backup);
    console.log('Inicia Lucian y verifica conexiones; no se enviaron mensajes.');
  } finally {
    if(!moved) await fs.rm(stage,{recursive:true,force:true});
  }
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) main().catch(e=>{console.error('RESET CANCELADO:',e.message);process.exitCode=1;});
