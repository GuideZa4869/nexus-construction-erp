// Internal team mode. Run behind HTTPS on a private host. No credentials in the demo.
'use strict'
const {createServer}=require('node:http')
const {readFileSync}=require('node:fs')
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,scryptSync,timingSafeEqual}=require('node:crypto')
const {blank,roles,apply,logChange}=require('./src/domain')
const token=()=>randomBytes(32).toString('hex')
const db=new DatabaseSync(process.env.NEXUS_DB||'nexus.sqlite')
const html=readFileSync(__dirname+'/dist/index.html','utf8').replace('<script>','<script>window.NEXUS_TEAM=true;\n')
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS users(login TEXT PRIMARY KEY,name TEXT,role TEXT,salt TEXT,hash TEXT,disabled INTEGER); CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, body TEXT NOT NULL);')
const query=s=>db.prepare(s)
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})}
function hash(pw,salt){
 if(typeof pw!=='string'||pw.length<12||pw.length>256)fail(400,'รหัสผ่านต้องยาว 12–256 ตัวอักษร')
 return scryptSync(pw,salt,64,{N:32768,r:8,p:2,maxmem:64*1024*1024}).toString('hex')
}
const account=login=>query('SELECT * FROM users WHERE login=?').get(login)
const safe=u=>({name:u.name,login:u.login,role:u.role})
const valid=(u,p)=>typeof p==='string'&&p.length>=12&&p.length<=256&&timingSafeEqual(Buffer.from(hash(p,u.salt),'hex'),Buffer.from(u.hash,'hex'))
function member(v){
 const login=String(v.login||'').toLowerCase(),name=String(v.name||'').trim(),disabled=Number(v.disabled)
 if(!/^[a-z0-9_]{3,32}$/.test(login)||!name||name.length>100||!Object.hasOwn(roles,v.role)||![0,1].includes(disabled))fail(400,'ตรวจสอบข้อมูลสมาชิก')
 const old=account(login)
 if(Boolean(old)===Boolean(v.create))fail(400,'บัญชีซ้ำหรือไม่พบผู้ใช้')
 const salt=v.password||!old?token():old.salt
 const digest=v.password||!old?hash(v.password,salt):old.hash
 query('INSERT OR REPLACE INTO users VALUES (?,?,?,?,?,?)').run(login,name,v.role,salt,digest,disabled)
 return login
}
if(!query('SELECT count(*) AS n FROM users').get().n){
 if(!process.env.NEXUS_ADMIN_PASSWORD)throw Error('Set NEXUS_ADMIN_PASSWORD before first startup (12–256 characters)')
 member({name:'ผู้ดูแลระบบ',login:'admin',password:process.env.NEXUS_ADMIN_PASSWORD,role:'admin',create:true,disabled:0})
}
query('INSERT OR IGNORE INTO workspace VALUES(1,?)').run(JSON.stringify(blank()))
const read=()=>JSON.parse(query('SELECT body FROM workspace WHERE id=1').get().body)
const sessions=new Map(),attempts=new Map()
const secure=process.env.NEXUS_SECURE==='1'
const cookie=(id,age)=>'nx_session='+id+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'')
setInterval(()=>{for(const [key,s] of sessions)if(s.expires<Date.now())sessions.delete(key);for(const [key,t] of attempts)if(t.until<Date.now())attempts.delete(key)},60000).unref()
function api(req,res,body){
 const reply=data=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(data))}
 const cmd=req.url.slice(5)
 if(req.method!==(cmd==='state'?'GET':'POST'))fail(405,'ไม่รองรับวิธีนี้')
 if(!req.headers['x-nexus']||req.headers['content-type']!=='application/json')fail(403,'คำขอไม่ถูกต้อง')
 if(req.headers['sec-fetch-site']==='cross-site')fail(403,'คำขอข้ามไซต์')
 let sid=(req.headers.cookie||'').match(/(?:^|;\s*)nx_session=([a-f0-9]{64})/)?.[1]
 if(cmd==='login'){
  const who=req.socket.remoteAddress
  let a=attempts.get(who)
  if(!a||a.until<Date.now()){a={n:0,until:Date.now()+60000};attempts.set(who,a)}
  if(++a.n>15)fail(429,'กรุณารอ 1 นาที')
  const u=account(String(body.login||'').toLowerCase())
  if(!u||u.disabled||!valid(u,body.password))fail(401,'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง')
  attempts.delete(who);sessions.delete(sid);sid=token()
  sessions.set(sid,{login:u.login,csrf:token(),expires:Date.now()+28800000})
  res.setHeader('Set-Cookie',cookie(sid,28800))
 }
 const session=sessions.get(sid),u=session&&account(session.login)
 if(!u||u.disabled||session.expires<Date.now())fail(401,'กรุณาเข้าสู่ระบบใหม่')
 if(!['state','login'].includes(cmd)&&session.csrf!==req.headers['x-nexus'])fail(403,'กรุณารีเฟรชหน้า')
 if(cmd==='logout'){sessions.delete(sid);res.setHeader('Set-Cookie',cookie('',0));return reply({ok:true})}
 let state,result
 if(cmd==='change'){
  db.exec('BEGIN IMMEDIATE')
  let revoke=''
  try{
   state=read()
   if(body.rev!==state.rev)fail(409,'มีการแก้ไขจากผู้ใช้อื่น กรุณาปิดหน้าต่างและรีเฟรชก่อนทำรายการ')
   const {key,v}=body
   if(!v||typeof v!=='object'||typeof key!=='string')fail(400,'ตรวจข้อมูลอีกครั้ง')
   if(key==='member'||key==='password'){
    let msg
    if(key==='member'){
     if(u.role!=='admin'||u.login===String(v.login).toLowerCase())fail(403,'ไม่มีสิทธิ์จัดการบัญชีนี้')
     revoke=member(v);msg='บันทึกสมาชิกทีม'
    }else{
     if(!valid(u,v.current))fail(400,'รหัสผ่านเดิมไม่ถูกต้อง')
     revoke=member({...safe(u),password:v.password,disabled:0,create:false});msg='เปลี่ยนรหัสผ่าน'
    }
    logChange(state,u,msg,revoke);result={msg,ref:revoke}
   }else{
    try{result=apply(state,safe(u),key,v)}catch(e){fail(400,e.message)}
   }
   query('UPDATE workspace SET body=? WHERE id=1').run(JSON.stringify(state))
   db.exec('COMMIT')
   if(revoke)for(const [key,s] of sessions)if(s.login===revoke&&key!==sid)sessions.delete(key)
  }catch(e){db.exec('ROLLBACK');throw e}
 }else if(!['login','state'].includes(cmd))fail(404,'ไม่พบคำสั่ง')
 reply({user:safe(u),state:state||read(),token:session.csrf,result,team:u.role==='admin'?query('SELECT login,name,role,disabled FROM users ORDER BY name').all():[]})
}
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
 try{
  if(req.method==='GET'&&['/','/index.html'].includes(req.url)){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
  if(!req.url.startsWith('/api/'))fail(404,'ไม่พบหน้า')
  const chunks=[];let len=0
  for await(const chunk of req){len+=chunk.length;if(len>250000)fail(413,'ข้อมูลมากเกินไป');chunks.push(chunk)}
  let body
  try{body=JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{fail(400,'รูปแบบไม่ถูกต้อง')}
  if(!body||typeof body!=='object')fail(400,'รูปแบบไม่ถูกต้อง')
  api(req,res,body)
 }catch(e){res.writeHead(e.status||500,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:e.status?e.message:'ระบบไม่พร้อมใช้งาน'}))}
}).listen(Number(process.env.PORT||3100),'127.0.0.1',function(){console.log('NEXUS Team http://127.0.0.1:'+this.address().port)})
