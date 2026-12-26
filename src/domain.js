// Shared between the offline workspace and the authenticated server. All amounts in THB.
const roles={admin:'Admin',sale:'Sales',op:'Operation',acc:'Accounting'}
const rights={sale:['client','quote','submit','convert','lost'],op:['diary','pr','receive','issue','cost','close','plan'],acc:['invoice','receipt','pay']}
function allowed(role,key){return role==='admin'||rights[role]?.includes(key)}
const day=(offset=0)=>new Date(Date.now()+7*3600000+offset*86400000).toISOString().slice(0,10)
const round=n=>Math.round((n+Number.EPSILON)*100)/100
const sum=(arr,fn)=>round(arr.reduce((n,x)=>n+(fn?fn(x):x.amount),0))
function ensure(ok,msg){if(!ok)throw Error(msg)}
function clean(value,label='ข้อมูล',max=130,optional=false){
  const s=String(value??'').trim()
  ensure((optional||s)&&s.length<=max,'กรุณาตรวจสอบ '+label+' (ไม่เกิน '+max+' ตัวอักษร)')
  return s
}
function number(n,max=9999999999,min=0.01){
  ensure(n!==''&&n!=null&&Number.isFinite(+n)&&+n<=max&&+n>=min&&round(+n)===+n,'กรุณาตรวจสอบตัวเลข สูงสุด '+max+' และทศนิยมไม่เกิน 2 ตำแหน่ง')
  return +n
}
function date(s,min='2000-01-01',max='2100-12-31'){
  ensure(/^\d{4}-\d\d-\d\d$/.test(s)&&s>=min&&s<=max&&isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s,'กรุณาตรวจสอบวันที่ '+min+' ถึง '+max)
  return s
}
function get(arr,id){const obj=arr.find(x=>x.id===id);ensure(obj,'ไม่พบรายการ');return obj}
const related=(arr,id)=>arr.filter(x=>x.pid===id)
const pending=x=>round(x.amount-sum(x.payments))
const cashflows=d=>[...d.invoices.flatMap(x=>x.payments.map(p=>({...p,pid:x.pid,ref:x.id,dir:1}))),...d.bills.flatMap(x=>x.payments.map(p=>({...p,pid:x.pid,ref:x.id,dir:-1})))]
function totals(d,id){
 const p=get(d.projects,id), inv=related(d.invoices,id), bills=related(d.bills,id)
 const billed=sum(inv),cost=sum(bills),commit=sum(related(d.orders,id).filter(o=>o.status==='ordered'))
 return {billed,cost,commit,ar:sum(inv,pending),ap:sum(bills,pending),received:sum(inv,i=>sum(i.payments)),paid:sum(bills,b=>sum(b.payments)),available:round(p.amount-billed),balance:round(p.budget-cost-commit)}
}
function nextId(d,key){d.seq[key]=(d.seq[key]||1000)+1;return key+'-'+d.seq[key]}
function logChange(d,user,action,ref,pid=''){
 d.history.unshift({action,ref,pid,name:user.name,role:user.role,at:new Date().toISOString()})
 d.rev++
}
function apply(d,user,key,v){
 ensure(allowed(user.role,key),'บัญชีนี้ไม่มีสิทธิ์ทำรายการ')
 const now=day(), id=k=>nextId(d,k), title=()=>clean(v.title,'ชื่อรายการ'), note=()=>clean(v.note,'รายละเอียด',600,true)
 let ref='',pid='',msg=''
 function active(){
  const p=get(d.projects,v.pid)
  ensure(!p.closed,'ปิดโครงการแล้ว');pid=p.id;return p
 }
 function addBill(p,obj){
  ref=id('AP')
  d.bills.unshift({id:ref,pid:p.id,payments:[],...obj})
 }
 if(key==='reset'){
  ensure(user.demo,'ใช้ได้เฉพาะพื้นที่ทดลอง')
  const rev=d.rev;Object.assign(d,seed());d.rev=rev;msg='คืนค่าข้อมูลสาธิต'
 }else if(key==='company'){
  d.company={name:clean(v.name,'ชื่อบริษัท'),address:clean(v.address,'ที่อยู่',300,true),phone:clean(v.phone,'เบอร์ติดต่อ',50,true)};msg='แก้ไขข้อมูลบริษัท'
 }else if(key==='client'){
  const client={name:clean(v.name,'ชื่อลูกค้า'),contact:clean(v.contact,'ผู้ติดต่อ',100,true),phone:clean(v.phone,'ช่องทางติดต่อ',100,true),address:clean(v.address,'ที่อยู่',300,true)}
  ensure(!d.clients.some(c=>c.id!==v.id&&c.name===client.name),'มีชื่อลูกค้านี้แล้ว')
  if(v.id){ref=v.id;Object.assign(get(d.clients,ref),client);msg='อัปเดตลูกค้า'}
  else{ref=id('C');d.clients.unshift({id:ref,...client});msg='เพิ่มลูกค้า'}
 }else if(key==='quote'){
  const c=get(d.clients,v.cid)
  ensure(Array.isArray(v.lines)&&v.lines.length&&v.lines.length<=100,'ต้องมีรายการ BOQ 1–100 รายการ')
  const lines=v.lines.map(l=>{
    const qty=number(l.qty,1000000),price=number(l.price)
    return {title:clean(l.title,'รายการ BOQ'),qty,unit:clean(l.unit,'หน่วย',20),price,amount:number(round(qty*price))}
  })
  const q={cid:c.id,title:title(),lines,note:note(),date:now,amount:number(sum(lines)),status:'draft',valid:date(v.valid,now)}
  if(v.id){
    const old=get(d.quotes,v.id);ensure(['draft','returned'].includes(old.status),'เอกสารถูกส่งแล้ว')
    ref=v.id;Object.assign(old,q);msg='ปรับใบเสนอราคา'
  }else{ref=id('QT');d.quotes.unshift({id:ref,...q});msg='สร้างใบเสนอราคา'}
 }else if(['submit','review','convert','lost'].includes(key)){
  const q=get(d.quotes,v.id);ref=q.id
  if(key==='submit'){ensure(['draft','returned'].includes(q.status)&&q.valid>=now,'ตรวจสอบสถานะและวันหมดอายุ');q.status='review';msg='ส่งใบเสนอราคาให้ Admin'}
  if(key==='review'){
   ensure(q.status==='review','เอกสารไม่ได้อยู่ในขั้นอนุมัติ')
   q.status=v.ok?'approved':'returned';q.reason=v.ok?'':clean(v.reason,'เหตุผล');msg=v.ok?'อนุมัติใบเสนอราคา':'ส่งกลับให้แก้ไข • '+q.reason
  }
  if(key==='lost'){ensure(q.status==='approved','รออนุมัติก่อน');q.status='lost';q.reason=clean(v.reason,'เหตุผล');msg='ปิดโอกาสขาย • '+q.reason}
  if(key==='convert'){
   ensure(q.status==='approved','ต้องผ่านการอนุมัติและยังไม่ได้เปิดโครงการ')
   const start=date(v.start),end=date(v.end,start)
   pid=ref=id('PJ')
   d.projects.unshift({id:pid,qid:q.id,cid:q.cid,title:q.title,owner:clean(v.owner,'ผู้ดูแล'),start,end,amount:q.amount,budget:number(v.budget),progress:0,closed:false,location:clean(v.location,'หน้างาน'),art:d.projects.length%4})
   q.status='won';q.pid=pid;msg='ยืนยันสัญญาและเปิดโครงการจาก '+q.id
  }
 }else if(key==='plan'){
  const p=active(),start=date(v.start,p.start,p.end),end=date(v.end,start,p.end)
  const task={pid,title:title(),start,end,owner:clean(v.owner,'ผู้รับผิดชอบ'),progress:number(v.progress,100,0)}
  if(v.id){const old=get(d.tasks,v.id);ensure(old.pid===pid,'โครงการไม่ตรงกัน');ref=old.id;Object.assign(old,task);msg='แก้ไขแผนงาน'}
  else{ref=id('TK');d.tasks.push({id:ref,...task});msg='เพิ่มแผนงาน'}
 }else if(key==='diary'){
  const p=active(),progress=number(v.progress,100,p.progress),people=number(v.people,10000,0)
  ensure(Number.isInteger(people),'ระบุจำนวนคนเป็นจำนวนเต็ม')
  ref=id('LOG');d.logs.unshift({id:ref,pid,date:now,title:title(),people,progress,note:note(),author:user.name})
  p.progress=progress;msg='บันทึกความคืบหน้า '+progress+'%'
 }else if(key==='pr'){
  active();ref=id('PR')
  const qty=number(v.qty,1000000),price=number(v.price)
  d.orders.unshift({id:ref,pid,title:title(),date:now,vendor:clean(v.vendor,'ผู้ขาย'),qty,price,unit:clean(v.unit,'หน่วย',20),amount:number(round(qty*price)),status:'requested',used:0,note:note()})
  msg='ส่งคำขอซื้อวัสดุ'
 }else if(key==='order'){
  const o=get(d.orders,v.id);ensure(o.status==='requested','ตรวจสอบสถานะคำขอ')
  pid=o.pid;ref=o.id
  if(v.ok){o.po=id('PO');o.status='ordered';msg='อนุมัติและออก '+o.po}
  else{o.status='rejected';o.reason=clean(v.reason,'เหตุผล');msg='ไม่อนุมัติ • '+o.reason}
 }else if(key==='receive'){
  const o=get(d.orders,v.id);ensure(o.status==='ordered','รับได้เฉพาะ PO ที่เปิดอยู่')
  const p=get(d.projects,o.pid);pid=p.id
  o.status='received';o.received=now
  addBill(p,{date:now,due:date(v.due,now),vendor:o.vendor,amount:o.amount,title:o.title,category:'วัสดุ',po:o.po})
  o.bill=ref;msg='รับวัสดุและตั้งเจ้าหนี้จาก '+o.po
 }else if(key==='issue'){
  const o=get(d.orders,v.id);pid=o.pid
  ensure(o.status==='received'&&!get(d.projects,pid).closed,'ตรวจสอบการรับวัสดุและสถานะโครงการ')
  const qty=number(v.qty,round(o.qty-o.used))
  o.used=round(o.used+qty);ref=id('IS')
  d.issues.unshift({id:ref,pid,po:o.po,title:o.title,qty,unit:o.unit,date:now,owner:clean(v.owner,'ผู้เบิก')})
  msg='เบิก '+o.title+' '+qty+' '+o.unit
 }else if(key==='cost'){
  const p=active()
  const category=clean(v.category);ensure(['ค่าแรง','ผู้รับเหมาช่วง','เครื่องจักร','อื่น ๆ'].includes(category),'หมวดต้นทุนไม่ถูกต้อง')
  addBill(p,{date:now,due:date(v.due,now),amount:number(v.amount),category,title:title(),vendor:clean(v.vendor,'คู่ค้า')})
  msg='บันทึกต้นทุนและตั้งเจ้าหนี้'
 }else if(key==='invoice'){
  const p=active(),max=totals(d,pid).available
  ensure(max>0&&Number(v.amount)<=max,'ยอดวางบิลเกินมูลค่าสัญญาคงเหลือ')
  ref=id('INV')
  d.invoices.unshift({id:ref,pid,title:title(),amount:number(v.amount,max),date:now,due:date(v.due,now),payments:[]})
  msg='ออกใบแจ้งหนี้'
 }else if(key==='receipt'||key==='pay'){
  const income=key==='receipt',doc=get(income?d.invoices:d.bills,v.id)
  pid=doc.pid;const max=pending(doc)
  ensure(max>0&&+v.amount<=max,'เกินยอดค้างชำระ')
  ref=id(income?'RC':'PV')
  doc.payments.push({id:ref,date:now,amount:number(v.amount,max),method:clean(v.method,'วิธีชำระ'),note:note()})
  msg=(income?'บันทึกรับเงิน ':'บันทึกจ่ายเงิน ')+doc.id
 }else if(key==='close'){
  const p=active(),t=totals(d,pid)
  ensure(p.progress===100&&!t.ar&&!t.ap&&!t.available&&!related(d.orders,pid).some(o=>['ordered','requested'].includes(o.status)||o.status==='received'&&o.qty>o.used)&&!related(d.tasks,pid).some(x=>x.progress<100),'ต้องจบงานครบ 100% ปิดงานย่อย เคลียร์วัสดุและคำขอซื้อ วางบิลครบ และชำระเงินทั้งหมด')
  p.closed=true;ref=pid;msg='ปิดโครงการ'
 }else throw Error('ไม่พบคำสั่ง')
 logChange(d,user,msg,ref,pid)
 return {msg,ref,pid}
}
function blank(){
 return {rev:0,seq:{},company:{name:'NEXUS Construction',address:'',phone:''},clients:[],projects:[],quotes:[],logs:[],tasks:[],orders:[],issues:[],invoices:[],bills:[],history:[]}
}
if(typeof module!=='undefined')module.exports={blank,apply,roles,logChange,totals,day,allowed,seed}
function seed(){
 const d=blank(),id=k=>nextId(d,k)
 d.company={name:'บริษัท เน็กซัส คอนสตรัคชั่น จำกัด',address:'อาคารเน็กซัส ถนนพระราม 9 กรุงเทพฯ',phone:'02-000-0000'}
 const names=['อรุณ พร็อพเพอร์ตี้','เดอะ พาร์ค ลิฟวิ่ง','วีเอส โลจิสติกส์','เมโทร รีเทล','ลลิน ดีเวลลอปเมนท์','สยาม เมดิคอล','นอร์ท สเปซ','เอสที ดีไซน์']
 names.forEach((name,i)=>d.clients.push({id:id('C'),name,contact:['คุณณัฐ','คุณวิภา','คุณสุเมธ','คุณนารา'][i%4],phone:'02-000-00'+(10+i),address:'กรุงเทพมหานคร'}))
 const quote=(i,title,amount,status)=>{
  const lines=['งานโครงสร้าง','งานสถาปัตยกรรม','งานระบบและตกแต่ง'].map((name,j)=>{
   const price=round(amount*[.5,.3,.2][j]);return {title:name,price,qty:1,unit:'งาน',amount:price}
  })
  const q={id:id('QT'),cid:d.clients[i].id,title,amount,status,lines,date:day(-10),valid:day(20),note:'แบ่งชำระตามงวดงานที่ตรวจรับ'}
  d.quotes.unshift(q);return q
 }
 const projects=[
 ['อรุณ เรสซิเดนซ์','สุขุมวิท 39',14800000,11700000,72,158,66,'ธนกร ศรีวิไล',0],
 ['เดอะ พาร์ค วิลล่า','บางนา',8950000,7450000,45,108,82,'มินตรา แก้วดี',1],
 ['ศูนย์กระจายสินค้า VS','สมุทรสาคร',9600000,8350000,88,168,26,'ภูมิ วัฒนะ',2],
 ['เมโทร คอมมูนิตี้ มอลล์','พระราม 2',7200000,6150000,34,60,125,'ธนกร ศรีวิไล',3],
 ['ลลิน พูลวิลล่า','หัวหิน',4600000,3720000,16,24,126,'มินตรา แก้วดี',1],
 ['คลินิกสยาม เมดิคอล','สาทร',3500000,2940000,5,11,110,'ภูมิ วัฒนะ',3]]
 projects.forEach(([title,location,amount,budget,progress,start,end,owner,art],i)=>{
  const q=quote(i,title,amount,'won'),pid=id('PJ');q.pid=pid;q.date=day(-start-15);q.valid=day(-start+15)
  const p={id:pid,cid:q.cid,qid:q.id,title,location,amount,budget,progress,start:day(-start),end:day(end),owner,art,closed:false}
  d.projects.push(p)
  const len=start+end
  ;['เตรียมพื้นที่และฐานราก','งานโครงสร้าง','งานระบบอาคาร','ตกแต่งและเก็บงาน','ตรวจรับและส่งมอบ'].forEach((name,k)=>{
   let bounds=[0,15,55,75,95,100],pct=Math.min(100,Math.max(0,Math.round((progress-bounds[k])*100/(bounds[k+1]-bounds[k]))))
   d.tasks.push({id:id('TK'),pid,title:name,start:day(Math.floor(bounds[k]*len/100)-start),end:day(Math.floor(bounds[k+1]*len/100)-start),progress:pct,owner})
   if(pct>0)d.logs.unshift({id:id('LOG'),pid,title:name,author:owner,people:8+3*i+k,date:day(pct===100?Math.min(-2,Math.floor(bounds[k+1]*len/100)-start):-1),progress:Math.min(bounds[k+1],progress),note:'ตรวจสอบงานประจำวันและส่งรายงานผู้ควบคุมงาน'})
  })
  const count=[6,4,6,3,2,1][i]
  for(let k=0;k<count;k++){
   const offset=-Math.round((start-4)*(count-1-k)/Math.max(count-1,1))-2
   const amount=round(p.amount*[.12,.14,.16,.1,.16,.1][k]),cost=round(p.budget*[.1,.155,.13,.09,.18,.16][k])
   const paid=(k!==count-1||[2,4].includes(i)),v=paid?amount:i===0?round(amount*.4):0
   d.invoices.unshift({id:id('INV'),pid,title:'งวดที่ '+(k+1)+(k?' • ตามความก้าวหน้า':' • เงินเริ่มงาน'),date:day(offset),due:day(offset+(i===1?1:14)),amount,payments:v?[{id:id('RC'),amount:v,date:day(Math.min(0,offset+2)),method:'โอนเงิน',note:''}]:[]})
   d.bills.unshift({id:id('AP'),pid,title:['เตรียมหน้างาน','งานฐานราก','เหล็กเสริม','เทคอนกรีต','ระบบไฟฟ้า','ติดตั้งงานระบบ'][k],category:['เครื่องจักร','ค่าแรง','วัสดุ','ผู้รับเหมาช่วง','วัสดุ','ค่าแรง'][k],date:day(offset-1),due:day(offset+12),vendor:['ไทยแมชชีน','ทีมช่างวัฒนา','สตีล พลัส','ช่างดี คอนกรีต','พาวเวอร์ไลน์','ทีมช่างวัฒนา'][k],amount:cost,payments:paid||i===1?[{id:id('PV'),date:day(offset+1),method:'โอนเงิน',amount:cost,note:''}]:[]})
  }
 })
 const q=quote(6,'นอร์ท สเปซ ออฟฟิศ',5250000,'review')
 quote(7,'รีโนเวตโชว์รูม ST',1890000,'approved')
 const admin={role:'admin',name:'กานต์ วงศ์ดี'},op={role:'op',name:'ธนกร ศรีวิไล'}
 const pr=(i,title,vendor,qty,unit,price)=>apply(d,op,'pr',{pid:d.projects[i].id,title,vendor,qty,unit,price})
 const po=pr(0,'เหล็กข้ออ้อย DB16','สตีล พลัส',450,'เส้น',352)
 apply(d,admin,'order',{id:po.ref,ok:true});apply(d,op,'receive',{id:po.ref,due:day(15)});apply(d,op,'issue',{id:po.ref,qty:320,owner:'ทีมโครงสร้าง'})
 const po2=pr(2,'กระเบื้องแกรนิต 60×60','นครวัสดุ',380,'กล่อง',535)
 apply(d,admin,'order',{id:po2.ref,ok:true})
 pr(1,'คอนกรีตผสมเสร็จ','ช่างดี คอนกรีต',65,'ลบ.ม.',2400)
 logChange(d,{role:'sale',name:'พิมพ์ชนก ใจดี'},'ส่งใบเสนอราคาให้ Admin',q.id)
 d.logs.sort((a,b)=>b.date.localeCompare(a.date))
 return d
}
