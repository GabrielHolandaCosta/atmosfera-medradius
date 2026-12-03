import http from 'node:http';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const sectors = ['TI','Recepção','Médicos','Faturamento','Segurança do Trabalho','Call Center','Manutenção','Almoxarifado','Autorização','Agendamento','Auditoria','Centro Cirúrgico','Compras','Controladoria','Coordenação','Enfermagem','Engenharia Clínica','Farmácia','Financeiro','Gerência','Hotelaria','Jurídico','Laudos','Marketing','Nutrição','Orçamento','Qualidade','Recursos Humanos','Segurança','Arquivo','Diagnóstico por Imagem','UTI'];
const links = {'TI':[{name:'Chamados TI',description:'Solicite suporte e acompanhe seus chamados.',url:'https://chamados-ti.up.railway.app/',icon:'headset'},{name:'Ramais Medradius',description:'Encontre contatos e ramais da equipe.',url:'https://ramais-medradius.vercel.app/',icon:'phone'}], 'Recepção':[{name:'Mapa de Salas',description:'Consulte e organize os espaços de atendimento.',url:'https://mapadesalas.up.railway.app/admin',icon:'map'}]};
const dataDir = process.env.DATA_DIR || './data'; mkdirSync(dataDir,{recursive:true});
const db = new DatabaseSync(join(dataDir,'atmosfera.db'));
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, sectors TEXT NOT NULL DEFAULT "[]"); CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL)');
const hash = p => {const salt=randomBytes(16).toString('hex'); return salt+':'+scryptSync(p,salt,64).toString('hex')};
const verify=(p,s)=>{const [salt,h]=s.split(':'); const a=scryptSync(p,salt,64), b=Buffer.from(h,'hex'); return a.length===b.length&&timingSafeEqual(a,b)};
const tokenHash=t=>createHash('sha256').update(t).digest('hex');
if (!db.prepare('SELECT id FROM users LIMIT 1').get()) { const { ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_NAME } = process.env; if (ADMIN_USERNAME && ADMIN_PASSWORD && ADMIN_PASSWORD.length>=12) {db.prepare('INSERT INTO users(username,name,password,role,sectors) VALUES(?,?,?,?,?)').run(ADMIN_USERNAME.trim(),ADMIN_NAME||'Administrador',hash(ADMIN_PASSWORD),'admin','[]'); console.log('Administrador inicial criado. Remova ADMIN_PASSWORD do ambiente.');} else console.log('Configure ADMIN_USERNAME e ADMIN_PASSWORD (mínimo 12 caracteres) para criar o primeiro administrador.'); }
const clean=u=>({id:u.id,username:u.username,name:u.name,role:u.role,active:!!u.active,sectors:JSON.parse(u.sectors)});
const send=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj))};
const body=async req=>{let s='';for await(const c of req){s+=c;if(s.length>20000) throw Error('Dados muito grandes')}return JSON.parse(s||'{}')};
const attempts=new Map();
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 if(!url.pathname.startsWith('/api/')) {const file=url.pathname==='/'?'index.html':url.pathname.slice(1); if(!['index.html','style.css','app.js','logo.png'].includes(file)) return send(res,404,{error:'Não encontrado'}); const content=readFileSync(join('public',file));res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png'}[extname(file)]});return res.end(content)}
 if(req.method!=='GET' && req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) return send(res,403,{error:'Origem não permitida.'});
 const raw=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('session='))?.slice(8); const user=raw&&db.prepare('SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE token=? AND expires>? AND active=1').get(tokenHash(raw),Date.now());
 if(url.pathname==='/api/config'&&req.method==='GET') return send(res,200,{sectors,configured:!!db.prepare('SELECT id FROM users LIMIT 1').get()});
 if(url.pathname==='/api/login'&&req.method==='POST'){const ip=req.socket.remoteAddress;const now=Date.now();const a=attempts.get(ip)||[];const recent=a.filter(t=>t>now-15*60e3);if(recent.length>=10)return send(res,429,{error:'Muitas tentativas. Aguarde 15 minutos.'}); const b=await body(req);const u=db.prepare('SELECT * FROM users WHERE username=?').get(String(b.username||'').trim());if(!u||!u.active||!verify(String(b.password||''),u.password)){recent.push(now);attempts.set(ip,recent);return send(res,401,{error:'Login ou senha inválidos.'})} attempts.delete(ip);const token=randomBytes(32).toString('hex');db.prepare('DELETE FROM sessions WHERE expires<?').run(now);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(tokenHash(token),u.id,now+8*3600e3);res.setHeader('Set-Cookie',`session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.NODE_ENV==='production'?'; Secure':''}`);return send(res,200,{user:clean(u)})}
 if(!user)return send(res,401,{error:'Entre para continuar.'});
 if(url.pathname==='/api/me'&&req.method==='GET')return send(res,200,{user:clean(user)});
 if(url.pathname==='/api/logout'&&req.method==='POST'){db.prepare('DELETE FROM sessions WHERE token=?').run(tokenHash(raw));res.setHeader('Set-Cookie','session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true})}
 if(url.pathname==='/api/sector'&&req.method==='GET'){const sector=url.searchParams.get('name');if(!sectors.includes(sector))return send(res,404,{error:'Setor não encontrado.'});if(user.role!=='admin'&&!JSON.parse(user.sectors).includes(sector))return send(res,403,{error:'Você não tem permissão para acessar este setor.'});return send(res,200,{sector,links:links[sector]||[]})}
 if(url.pathname==='/api/users'&&user.role==='admin') {if(req.method==='GET')return send(res,200,{users:db.prepare('SELECT * FROM users ORDER BY name').all().map(clean)});if(req.method==='POST'){const b=await body(req);const username=String(b.username||'').trim(),name=String(b.name||'').trim(),password=String(b.password||'');if(!/^[a-zA-Z0-9._-]{3,40}$/.test(username)||!name||name.length>100||password.length<12||password.length>200)return send(res,400,{error:'Informe nome, login válido e senha com pelo menos 12 caracteres.'});const role=b.role==='admin'?'admin':'user';const allowed=Array.isArray(b.sectors)?b.sectors.filter(s=>sectors.includes(s)):[];try{db.prepare('INSERT INTO users(username,name,password,role,sectors) VALUES(?,?,?,?,?)').run(username,name,hash(password),role,JSON.stringify(allowed));return send(res,201,{ok:true})}catch{return send(res,400,{error:'Este login já existe.'})}}}
 const match=url.pathname.match(/^\/api\/users\/(\d+)$/);if(match&&user.role==='admin'&&req.method==='PUT'){const id=Number(match[1]),b=await body(req),old=db.prepare('SELECT * FROM users WHERE id=?').get(id);if(!old)return send(res,404,{error:'Usuário não encontrado.'});const role=b.role==='admin'?'admin':'user',active=b.active?1:0; if(old.role==='admin'&&old.active&&(!active||role!=='admin')&&db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='admin' AND active=1").get().n<=1)return send(res,400,{error:'Mantenha ao menos um administrador ativo.'});const name=String(b.name||'').trim();if(!name||name.length>100)return send(res,400,{error:'Informe um nome válido.'});const allowed=Array.isArray(b.sectors)?b.sectors.filter(s=>sectors.includes(s)):[];if(b.password&&(String(b.password).length<12||String(b.password).length>200))return send(res,400,{error:'A senha deve ter entre 12 e 200 caracteres.'});db.prepare('UPDATE users SET name=?,role=?,active=?,sectors=?,password=? WHERE id=?').run(name,role,active,JSON.stringify(allowed),b.password?hash(String(b.password)):old.password,id);if(!active||b.password||role!==old.role||JSON.stringify(allowed)!==old.sectors)db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);return send(res,200,{ok:true})}
 return send(res,404,{error:'Não encontrado.'});
 }catch(e){console.error(e);return send(res,500,{error:'Não foi possível concluir a operação.'})}});
server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? 'Esta porta já está em uso. Escolha outra porta ou use o inicializador do Windows.' : `Não foi possível iniciar o servidor: ${error.message}`); process.exitCode = 1; });
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST || '127.0.0.1', () => {
 const url = `http://localhost:${server.address().port}`;
 console.log(`Atmosfera em ${url}`);
 if (process.env.ATMOSFERA_TEST === '1') console.log(`Processo de teste: ${process.pid}`);
 if (process.env.OPEN_BROWSER === '1' && process.platform === 'win32') {
  const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore' });
  browser.on('error', () => console.log('Abra o endereço acima no navegador.'));
  browser.unref();
 }
});





