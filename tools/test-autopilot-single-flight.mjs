import assert from 'node:assert/strict';
import {runAutopilot} from '../lib/autopilot.mjs';
let release; const wait=new Promise(r=>release=r);
const store={settings:()=>({autopilot:{enabled:true}})};
const first=runAutopilot(store,null,()=>{}, {runScheduledB2B:()=>wait});
assert.equal((await runAutopilot(store,null)).skipped,'already-running');
release(); await first.catch(()=>{});
assert.equal((await runAutopilot({settings:()=>({autopilot:{enabled:false}})},null)).enabled,false);
console.log('OK single-flight y liberacion del bloqueo');
