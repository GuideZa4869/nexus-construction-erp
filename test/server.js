const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {randomBytes}=require('node:crypto')
const password=randomBytes(25).toString('hex')
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'0',NEXUS_DB:':memory:',NEXUS_ADMIN_PASSWORD:password},stdio:['ignore','pipe','inherit']})
;(async()=>{
 try{
 const base=String((await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('no server')})]))[0]).trim().split(' ').at(-1)
 const req=async(client,path,payload,status=200)=>{
  const r=await fetch(base+'/api/'+path,{method:payload?'POST':'GET',headers:{cookie:client.cookie||'','X-Nexus':client.token||'login','Content-Type':'application/json'},body:payload?JSON.stringify(payload):undefined})
  const data=await r.json()
  assert.equal(r.status,status,data.error)
  if(data.token)client.token=data.token
  if(r.headers.has('set-cookie'))client.cookie=r.headers.get('set-cookie').split(';')[0]
  return data
 }
 const admin={},op={}
 await req(admin,'state',null,401)
 const first=await req(admin,'login',{login:'admin',password})
 assert.equal(first.state.clients.length,0)
 const next=await req(admin,'change',{key:'member',rev:0,v:{login:'demo_op',name:'Builder',role:'op',disabled:'0',password,create:true}})
 assert.equal(next.team.length,2)
 const data=await req(op,'login',{login:'demo_op',password})
 assert.equal(data.team.length,0)
 await req(op,'change',{key:'client',rev:1,v:{name:'Denied'}},400)
 await req(admin,'change',{key:'client',rev:1,v:{name:'Demo'}})
 await req(admin,'change',{key:'client',rev:1,v:{name:'Conflict'}},409)
 assert.equal((await req(op,'state')).state.clients[0].name,'Demo')
 await req(admin,'change',{key:'member',rev:2,v:{login:'demo_op',name:'Builder',role:'op',disabled:'1',create:false}})
 await req(op,'state',null,401)
 await req(admin,'logout',{})
 await req(admin,'state',null,401)
 console.log('Server sessions, roles, stale writes and revocation passed')
 }finally{server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
