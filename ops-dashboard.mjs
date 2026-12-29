import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import {execFileSync, spawn} from 'node:child_process';
import {promises as dns} from 'node:dns';
import {performance} from 'node:perf_hooks';

const CONFIG_PATH = process.env.SERVER_DASHBOARD_CONFIG || new URL('./server-dashboard.config.json', import.meta.url);
const DEFAULT_CONFIG = { port: 8788, diskRoots: ['/'], sites: [], services: [], healthServices: [], safetyServices: ['ssh'] };
let CONFIG = DEFAULT_CONFIG;
try {
  const loaded = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  CONFIG = {
    ...DEFAULT_CONFIG, ...loaded,
    diskRoots: Array.isArray(loaded.diskRoots) ? loaded.diskRoots : DEFAULT_CONFIG.diskRoots,
    sites: Array.isArray(loaded.sites) ? loaded.sites : DEFAULT_CONFIG.sites,
    services: Array.isArray(loaded.services) ? loaded.services : DEFAULT_CONFIG.services,
    healthServices: Array.isArray(loaded.healthServices) ? loaded.healthServices : DEFAULT_CONFIG.healthServices,
    safetyServices: Array.isArray(loaded.safetyServices) ? loaded.safetyServices : DEFAULT_CONFIG.safetyServices
  };
} catch (error) {
  if (error.code !== 'ENOENT') throw new Error('Invalid dashboard config: ' + error.message);
}
const PORT = Number(CONFIG.port) || DEFAULT_CONFIG.port;
const ROOTS = CONFIG.diskRoots;
const SITES = CONFIG.sites;
const SERVICES = CONFIG.services;
const run = (cmd,args=[],timeout=5000) => { try { return execFileSync(cmd,args,{encoding:'utf8',timeout,stdio:['ignore','pipe','ignore']}).trim(); } catch(e) { return ''; } };
const num = v => Number(v)||0;
function mem(){const m={};for(const line of fs.readFileSync('/proc/meminfo','utf8').split('\n')){const x=line.match(/^([^:]+):\s+(\d+)/);if(x)m[x[1]]=num(x[2])*1024;}const total=m.MemTotal||0,avail=m.MemAvailable||0;return {total,used:total-avail,available:avail,percent:total?Math.round((total-avail)/total*100):0,swapTotal:m.SwapTotal||0,swapFree:m.SwapFree||0};}
function cpu(){const l=fs.readFileSync('/proc/stat','utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);const idle=l[3]+(l[4]||0),total=l.reduce((a,b)=>a+b,0);return {idle,total};}
function net(){const out={};for(const l of fs.readFileSync('/proc/net/dev','utf8').split('\n').slice(2)){const p=l.trim().split(/\s+/);if(p.length>=17&&p[0]!=='lo:')out[p[0].replace(':','')]={rx:num(p[1]),tx:num(p[9])};}return out;}
const cpu0=cpu(),net0=net(),time0=Date.now();
function disk(path){try{const s=fs.statfsSync(path);const total=s.blocks*s.bsize,free=s.bavail*s.bsize;return {path,total,used:total-free,free,percent:total?Math.round((total-free)/total*100):0};}catch{return {path,error:'Not available'};}}
function storageFolders(){
 const excluded=['/proc','/sys','/dev','/run'];
 const args=['-x','-B1','--max-depth=2',...excluded.flatMap(p=>['--exclude='+p]),'/'];
 let output='';
 try{output=execFileSync('du',args,{encoding:'utf8',timeout:120000,stdio:['ignore','pipe','ignore']});}
 catch(e){output=e.stdout?.toString?.()||'';}
 const entries=output.split('\n').map(line=>{const m=line.match(/^(\d+)\s+(.+)$/);return m?{bytes:Number(m[1]),path:m[2]}:null;}).filter(x=>x&&x.path!=='/');
 const leaf=entries.filter(x=>!entries.some(y=>y.path!==x.path&&y.path.startsWith(x.path.replace(/\/$/,'')+'/')));
 const labels=[
  [/^\/usr\/(lib|lib64|share|bin|sbin)(\/|$)/,'System software','Operating system programs and libraries'],
  [/^\/var\/(lib|cache|log|www|spool)(\/|$)/,'System data','Application data, caches, logs or web files'],
  [/^\/opt(\/|$)/,'Installed applications','Third-party applications and tools'],
  [/^\/home(\/|$)/,'User files','Files stored in user home folders'],
  [/^\/root(\/|$)/,'Administrator files','Files stored in the root account'],
  [/^\/srv(\/|$)/,'Hosted services','Data for services hosted on this server'],
  [/^\/boot(\/|$)/,'Boot files','Linux kernel and bootloader files'],
  [/^\/etc(\/|$)/,'System configuration','Linux and service configuration files'],
  [/^\/tmp(\/|$)/,'Temporary files','Temporary working files'],
  [/^\/mnt(\/|$)/,'Mounted storage','Mounted disks and shared folders'],
  [/^\/media(\/|$)/,'External media','Removable or attached media'],
  [/^\/android\/toolchain(\/|$)/,'Android build tools','Android SDK and build tool files'],
  [/^\/app\/runtime(\/|$)/,'Application runtime','Shared application runtime files'],
  [/^\/app(\/|$)/,'Application files','Application source, data and support files'],
  [/^\/android(\/|$)/,'Android tools','Android development files']
 ];
 const describe=path=>{for(const [re,label,description] of labels)if(re.test(path))return {label,description};const top=path.split('/').filter(Boolean)[0]||'system';return {label:({usr:'System files',var:'System data',opt:'Applications',home:'User files',root:'Administrator files',srv:'Hosted services',boot:'Boot files',etc:'Configuration',tmp:'Temporary files',mnt:'Mounted storage',media:'External media'}[top]||'Other system files'),description:'Folder on the server filesystem'};};
 const rootTotal=disk('/').total||1;
 return leaf.sort((a,b)=>b.bytes-a.bytes).slice(0,5).map(x=>({...x,...describe(x.path),percentOfRoot:Math.round(x.bytes/rootTotal*100)}));
}
function overview(){const load=os.loadavg();const c=cpu();const n=net();const dt=Math.max(1,(Date.now()-time0)/1000);let rx=0,tx=0;for(const [k,v] of Object.entries(n)){rx+=Math.max(0,v.rx-(net0[k]?.rx||v.rx));tx+=Math.max(0,v.tx-(net0[k]?.tx||v.tx));}const ct=Math.max(1,c.total-cpu0.total),ci=Math.max(0,c.idle-cpu0.idle);return {hostname:os.hostname(),platform:`${os.type()} ${os.release()}`,arch:os.arch(),uptime:os.uptime(),load,cpus:os.cpus().length,cpuPercent:Math.round((1-ci/ct)*100),memory:mem(),disks:ROOTS.map(disk),network:{rxBytesPerSec:Math.round(rx/dt),txBytesPerSec:Math.round(tx/dt)},node:process.version,now:new Date().toISOString()};}
function serviceCategory(name){
 const n=name.toLowerCase();
 if(/ssh|sshd|fail2ban|ufw|firewall|sentinel|crowdsec/.test(n))return 'Security & access';
 if(/docker|containerd|podman|kube|container/.test(n))return 'Containers';
 if(/caddy|nginx|apache|traefik|haproxy|lighttpd/.test(n))return 'Web & proxy';
 if(/postgres|mysql|mariadb|redis|mongo|clickhouse|sqlite/.test(n))return 'Database & cache';
 if(/n8n|node|pm2|supervisor|gunicorn|uvicorn|php|python|app/.test(n))return 'Applications';
 if(/mosquitto|mqtt|asterisk|freeswitch/.test(n))return 'Messaging & telephony';
 if(/backup|restic|borg|syncthing/.test(n))return 'Backup & sync';
 if(/systemd|dbus|cron|network|resolved|timesync|journald|udev|getty|polkit|cloud|vmtools|vgauth/.test(n))return 'Operating system';
 return 'Other';
}
function services(){
 const unitFiles=run('systemctl',['list-unit-files','--type=service','--no-legend','--no-pager']).split('\n');
 const units=new Map();
 for(const line of unitFiles){
  const p=line.trim().split(/\s+/);const unit=p[0]||'';
  if(!unit.endsWith('.service')||unit.includes('@.'))continue;
  const name=unit.slice(0,-8);units.set(name,{name,enabled:p[1]||'unknown',active:'inactive'});
 }
 const states=run('systemctl',['list-units','--type=service','--all','--no-legend','--no-pager']).split('\n');
 for(const line of states){
  const p=line.trim().split(/\s+/);const unit=p[0]||'';
  if(!unit.endsWith('.service'))continue;
  const name=unit.slice(0,-8);const item=units.get(name)||{name,enabled:'static',active:'unknown'};
  item.active=p[2]||'unknown';units.set(name,item);
 }
 for(const name of SERVICES){
  if(!units.has(name))units.set(name,{name,active:run('systemctl',['is-active',name+'.service'])||'unknown',enabled:run('systemctl',['is-enabled',name+'.service'])||'unknown'});
 }
 const all=[...units.values()].map(x=>({...x,category:serviceCategory(x.name)})).sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
 const healthNames=CONFIG.healthServices.length?CONFIG.healthServices:all.filter(x=>x.active==='active'&&/^(ssh|sshd|docker|caddy|nginx|apache2|fail2ban|sentinelx-cloud-core|postgresql|mariadb|mysql|redis-server)$/.test(x.name)).map(x=>x.name);
 return all.map(x=>({...x,health:healthNames.includes(x.name),recommended:/Security & access|Containers|Web & proxy|Database & cache|Applications|Messaging & telephony/.test(x.category)}));
}
function ports(){
 const lines=run('ss',['-H','-lntup']).split('\n').filter(Boolean);
 return lines.map(line=>{
  const cols=line.trim().split(/\s+/);if(cols.length<5)return null;
  const protocol=cols[0].toUpperCase(),state=cols[1],local=cols[4],match=local.match(/:(\d+)$/);
  if(!match)return null;
  const port=Number(match[1]),address=local.slice(0,-match[0].length)||'*';
  const proc=(line.match(/users:\(\("([^"]+)".*?pid=(\d+)/)||[]);
  const process=proc[1]||'System service',pid=proc[2]||'';
  const isLocal=/^(127\.|::1$|127\.0\.0\.|localhost$)/.test(address)||address.includes('127.0.0.');
  const label=port===22?'SSH remote access':(port===80?'HTTP web traffic':(port===443?'HTTPS secure web traffic':([8788,8789].includes(port)?'Dashboard API (local only)':(port===2019?'Caddy admin API (local only)':(port===53?'DNS resolver':(port===5355?'Local network discovery':process))))));
  return {protocol,state,port,address,process,pid,scope:isLocal?'Local only':'Network accessible',label};
 }).filter(Boolean).sort((x,y)=>x.port-y.port);
}
function processes(){return run('ps',['-eo','pid,comm,%cpu,%mem,rss','--sort=-%cpu']).split('\n').slice(1,11).map(x=>{const p=x.trim().split(/\s+/);return {pid:p[0],name:p[1],cpu:p[2],memory:p[3],rssKb:p[4]};}).filter(x=>x.pid);}
async function sites(){return Promise.all(SITES.map(async host=>{const t=performance.now();try{const r=await fetch('https://'+host+'/',{redirect:'manual',signal:AbortSignal.timeout(5000)});return {host,status:r.status,ok:r.status>=200&&r.status<500,ms:Math.round(performance.now()-t),location:r.headers.get('location')||''};}catch(e){return {host,status:0,ok:false,ms:Math.round(performance.now()-t),error:e.name};}}));}
async function cloudflareSpeedTest(){const out={provider:'Cloudflare',downloadMbps:null,uploadMbps:null,downloadMs:null,uploadMs:null};const downBytes=5*1024*1024,upBytes=1*1024*1024;let t=performance.now();const dr=await fetch('https://speed.cloudflare.com/__down?bytes='+downBytes+'&t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(20000)});if(!dr.ok)throw Error('Cloudflare download test returned '+dr.status);await dr.arrayBuffer();out.downloadMs=Math.round(performance.now()-t);out.downloadMbps=Number((downBytes*8/Math.max(1,out.downloadMs)/1000).toFixed(2));const payload=Buffer.alloc(upBytes);t=performance.now();const ur=await fetch('https://speed.cloudflare.com/__up?t='+Date.now(),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:payload,signal:AbortSignal.timeout(20000)});if(!ur.ok)throw Error('Cloudflare upload test returned '+ur.status);await ur.arrayBuffer();out.uploadMs=Math.round(performance.now()-t);out.uploadMbps=Number((upBytes*8/Math.max(1,out.uploadMs)/1000).toFixed(2));return out;}
function docker(){return {version:run('docker',['version','--format','{{.Server.Version}}']),containers:run('docker',['ps','-a','--format','{{.Names}}\t{{.Status}}\t{{.Image}}']).split('\n').filter(Boolean),images:run('docker',['images','--format','{{.Repository}}:{{.Tag}}\t{{.Size}}']).split('\n').filter(Boolean),volumes:run('docker',['volume','ls','--format','{{.Name}}']).split('\n').filter(Boolean)};}

function packageUpdateReport(){
 run('apt-get',['update'],180000);
 const sim=run('apt-get',['-s','upgrade'],60000);
 const packages=[],removals=[];
 for(const line of sim.split('\n')){
  let m=line.match(/^Inst\s+(\S+)\s+\[([^\]]+)\]\s+\((\S+)/);
  if(m)packages.push({name:m[1],current:m[2],available:m[3]});
  else if((m=line.match(/^Inst\s+(\S+)\s+\((\S+)/)))packages.push({name:m[1],current:'not installed',available:m[2]});
  if((m=line.match(/^Remv\s+(\S+)/)))removals.push(m[1]);
 }
 return {packages,removals};
}
function restartSafety(){
 const checks=[];
 const failed=run('systemctl',['--failed','--no-legend','--plain']).split('\n').filter(x=>x.trim()&&!x.includes('not-found'));
 checks.push({name:'Failed system services',detail:failed.length?failed.length+' failed unit(s)':'None',ok:failed.length===0});
 for(const name of CONFIG.safetyServices){
  const state=run('systemctl',['is-active',name+'.service'])||'unknown';
  checks.push({name:name+' service',detail:state,ok:state==='active'});
 }
 const df=run('df',['-P','/']).split('\n').slice(1)[0]||'';
 const fields=df.trim().split(/\s+/);const pct=Number((fields[4]||'').replace('%',''));
 checks.push({name:'Root filesystem',detail:Number.isFinite(pct)?pct+'% used':'Unable to read disk usage',ok:Number.isFinite(pct)&&pct<90});
 const mem=fs.readFileSync('/proc/meminfo','utf8');const mt=Number((mem.match(/^MemTotal:\s+(\d+)/m)||[])[1]||0),ma=Number((mem.match(/^MemAvailable:\s+(\d+)/m)||[])[1]||0);const mp=mt?Math.round((mt-ma)/mt*100):100;
 checks.push({name:'Available memory',detail:mt?(100-mp)+'% available':'Unable to read memory',ok:!!mt&&mp<95});
 const busy=run('pgrep',['-af','(^|/)(apt|apt-get|dpkg)( |$)']).split('\n').filter(Boolean);
 checks.push({name:'Package manager',detail:busy.length?'Package operation appears active':'No package operation detected',ok:busy.length===0});
 const reboot=fs.existsSync('/var/run/reboot-required');
 checks.push({name:'Pending reboot marker',detail:reboot?'A reboot is already pending':'No pending reboot marker',ok:true});
 return {safe:checks.every(x=>x.ok),checks};
}
const page=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');;

let serverLocationCache=null,serverLocationAt=0;
async function serverLocation(){
 const now=Date.now();
 if(serverLocationCache&&now-serverLocationAt<6*60*60*1000)return serverLocationCache;
 const timeout=AbortSignal.timeout(8000);
 const ipResponse=await fetch('https://ipv4.icanhazip.com',{signal:timeout});
 if(!ipResponse.ok)throw new Error('Public IPv4 lookup failed');
 const ip=(await ipResponse.text()).trim();
 if(ip.split('.').length!==4||ip.split('.').some(part=>part===''||!Number.isInteger(Number(part))||Number(part)<0||Number(part)>255))throw new Error('Invalid public IPv4 response');
 const geoResponse=await fetch('https://ipwho.is/'+ip,{signal:AbortSignal.timeout(8000)});
 if(!geoResponse.ok)throw new Error('IP geolocation lookup failed');
 const geo=await geoResponse.json();
 if(!geo.success)throw new Error('IP geolocation unavailable');
 serverLocationCache={ip,city:geo.city||'',region:geo.region||'',country:geo.country||''};
 serverLocationAt=now;
 return serverLocationCache;
}
const server=http.createServer(async(req,res)=>{const path=new URL(req.url,'http://localhost').pathname;res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');if(req.method!=='GET'&&req.method!=='POST'){res.writeHead(405);return res.end('Method not allowed');}if(req.method==='POST'){const origin=req.headers.origin||'';const host=req.headers.host||'';if(req.headers['x-requested-with']!=='ServerDashboard'||!origin||new URL(origin).host!==host){res.writeHead(403);return res.end(JSON.stringify({error:'Request origin could not be verified'}));}}try{let data;if(path==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(page);}if(path==='/api/health')data={ok:true,service:'server-dashboard',time:new Date().toISOString()};else if(path==='/api/server-location')data=await serverLocation();else if(path==='/api/package-updates'&&req.method==='POST')data=packageUpdateReport();else if(path==='/api/package-updates/install'&&req.method==='POST'){const sim=run('apt-get',['-s','upgrade'],60000);if(/^Remv\s/m.test(sim))throw Error('Installation blocked: the upgrade simulation proposes package removals');execFileSync('apt-get',['upgrade','-y'],{encoding:'utf8',timeout:600000,env:{...process.env,DEBIAN_FRONTEND:'noninteractive'},stdio:['ignore','pipe','pipe']});data={ok:true,message:'Package upgrade completed. Check updates again to verify.'};}else if(path==='/api/restart-check'&&req.method==='GET')data=restartSafety();else if(path==='/api/restart'&&req.method==='POST'){const check=restartSafety();if(!check.safe){res.writeHead(409,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Restart blocked because one or more safety checks failed',checks:check.checks}));}const child=spawn('systemctl',['reboot'],{detached:true,stdio:'ignore'});child.unref();data={ok:true,message:'Restart command accepted. The server is shutting down.'};}else if(path==='/api/overview')data=overview();else if(path==='/api/storage')data={folders:storageFolders()};else if(path==='/api/services')data=services();else if(path==='/api/ports')data=ports();else if(path==='/api/processes')data=processes();else if(path==='/api/docker')data=docker();else if(path==='/api/sites')data=await sites();else if(path==='/api/speedtest')data=await cloudflareSpeedTest();else{res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}catch(e){res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Monitoring query failed'}));}});
server.listen(PORT,process.env.SERVER_DASHBOARD_HOST || '127.0.0.1',()=>console.log(`Server Dashboard listening on 127.0.0.1:${PORT}`));
