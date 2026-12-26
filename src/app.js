'use strict'
const $=s=>document.querySelector(s)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(name,size=19)=>`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">${icons[name]||''}</svg>`
const money=(n,fix=false)=>(n<0?'−':'')+'฿'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:fix?2:0,maximumFractionDigits:2})
const dt=(s,year=true)=>new Date(s+'T12:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:year?'numeric':undefined})
const btn=(label,cmd,ic='',cls='')=>`<button type="button" class="btn ${cls}" data-do="${esc(cmd)}">${ic?icon(ic,17):''}${esc(label)}</button>`
const ib=(label,cmd,ic,cls='')=>`<button type="button" title="${esc(label)}" aria-label="${esc(label)}" class="ib ${cls}" data-do="${esc(cmd)}">${icon(ic)}</button>`
const chip=(s,t='')=>`<span class="chip ${t}">${esc(s)}</span>`
const opt=(val,label,sel)=>`<option value="${esc(val)}" ${val===sel?'selected':''}>${esc(label)}</option>`
const select=(name,values,sel)=>`<select id="${name}" aria-label="${name}">${values.map(([k,v])=>opt(k,v,sel)).join('')}</select>`
const empty=(s='ยังไม่มีรายการ')=>`<div class="empty">${icon('Inbox',32)}<span>${esc(s)}</span></div>`
const brand=`<div class="brand"><svg width="38" height="40" viewBox="0 0 40 40" fill="none"><path fill="#29b9ae" d="M2 35V9l9-5v26zM29 36V10l9-5v26z"/><path fill="#72f5d5" d="M2 9l9-5 27 27-9 5z"/></svg><div><strong>NEXUS<span>.</span></strong><small>CONSTRUCTION ERP</small></div></div>`
const pages={
 overview:['ภาพรวม','LayoutDashboard'],inbox:['งานที่ต้องทำ','ListChecks'],clients:['ลูกค้า','Contact'],quotes:['ใบเสนอราคา / BOQ','FileText'],
 projects:['โครงการ','Building2'],plan:['แผนงาน','CalendarRange'],diary:['รายงานหน้างาน','HardHat'],orders:['จัดซื้อและวัสดุ','Package'],
 finance:['บัญชีรับ–จ่าย','Wallet'],reports:['รายงาน','ChartColumn'],users:['ทีมและสิทธิ์','Users'],history:['ประวัติรายการ','History'],settings:['ตั้งค่า','Settings']}
const menu=[['พื้นที่ทำงาน','overview','inbox'],['ฝ่ายขาย','clients','quotes'],['ฝ่ายปฏิบัติการ','projects','plan','diary','orders'],['ฝ่ายบัญชี','finance','reports'],['ผู้ดูแลระบบ','users','history','settings']]
const members={admin:'กานต์ วงศ์ดี',op:'ธนกร ศรีวิไล',sale:'พิมพ์ชนก ใจดี',acc:'นลิน สุขใจ'}
const online=!!window.NEXUS_TEAM,storageKey='nexus.construction.v1'
let d,user,team=[],scope='',range='6',filter='',tab='',page='overview',detail='',search='',timer,showNav=false,dialogHandler,busy=false,sessionToken='',draftRev,mem=false
let dark=matchMedia('(prefers-color-scheme:dark)').matches,compact=false
try{dark=localStorage.getItem('nx-theme')?localStorage.getItem('nx-theme')==='dark':false;compact=localStorage.getItem('nx-compact')==='1'}catch{}
const theme=()=>document.documentElement.classList.toggle('dark',dark)
theme()
const can=k=>allowed(user.role,k)
const sees=k=>user.role==='admin'||!['users','history'].includes(k)
const proj=id=>get(d.projects,id)
const client=id=>get(d.clients,id)
const list=arr=>scope?arr.filter(a=>a.pid===scope):arr
const jobs=()=>scope?[proj(scope)]:d.projects
const tag=(title,sub='')=>`<b>${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:''}`
const obj=(title,sub,cmd,pre='')=>`<button type="button" class="obj" data-do="${esc(cmd)}">${pre}<span>${tag(title,sub)}</span></button>`
const siteName=p=>obj(p.title,p.id+' · '+p.location,'project:'+p.id,building(p.art))
const actions=(...b)=>`<div class="actions">${b.filter(Boolean).join('')}</div>`
const act=(key,label,cmd,ic='',cls='sm')=>can(key)?btn(label,cmd,ic,cls):''
const bar=(pct,cl='')=>`<div class="pct"><div class="track"><i class="${cl}" style="--w:${Math.min(100,Math.max(0,pct))}%"></i></div><b>${pct}%</b></div>`
const badge=(x)=>{const t=totals(d,x.id);return x.closed?chip('ปิดโครงการ'):t.balance<0?chip('เกินงบ','red'):x.progress===100?chip('รอปิดงาน','blue'):x.end<day()?chip('เกินกำหนด','red'):x.progress+5<100*(Date.parse(day())-Date.parse(x.start))/Math.max(86400000,Date.parse(x.end)-Date.parse(x.start))?chip('ช้ากว่าแผน','amber'):chip('ตามแผน','green')}
const docStatus=x=>!pending(x)?chip('ชำระครบ','green'):x.due<day()?chip('เกินกำหนด','red'):x.payments.length?chip('ชำระบางส่วน','blue'):chip('รอชำระ','amber')
const states={draft:['แบบร่าง',''],review:['รออนุมัติ','amber'],approved:['รอลูกค้ายืนยัน','blue'],returned:['ส่งกลับ','red'],won:['เปิดโครงการแล้ว','green'],lost:['ไม่รับงาน',''],requested:['รออนุมัติ','amber'],ordered:['รอรับวัสดุ','blue'],received:['รับแล้ว','green'],rejected:['ปฏิเสธ','red']}
const table=(heads,rows,none)=>rows.length?`<div class="scroll"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty(none)
const panel=(title,body,right='',cls='')=>`<section class="panel ${cls}">${title?`<div class="panelHead"><h2>${title}</h2>${right}</div>`:''}${body}</section>`
const statRow=items=>`<div class="stats">${items.map(([k,n,ic,color])=>`<div class="stat"><div class="square ${color||'green'}">${icon(ic)}</div><div>${esc(k)}<strong>${esc(n)}</strong></div></div>`).join('')}</div>`
const tabs=items=>`<div class="tabs">${items.map(([k,v],i)=>btn(v,'tab:'+k,'','ghost '+((tab||items[0][0])===k?'on':''))).join('')}</div>`
function inbox(){
 const out=[]
 function add(ic,color,title,desc,cmd,amount){out.push({ic,color,title,desc,cmd,amount})}
 if(can('review')&&!scope)d.quotes.filter(q=>q.status==='review').forEach(q=>add('FileCheck2','blue','อนุมัติใบเสนอราคา',q.title,'doc:'+q.id,q.amount))
 if(can('order'))list(d.orders).filter(o=>o.status==='requested').forEach(o=>add('ShoppingCart','amber','อนุมัติขอซื้อวัสดุ',proj(o.pid).title,'order:'+o.id,o.amount))
 if(can('receipt'))list(d.invoices).filter(i=>pending(i)&&i.due<=day(3)).forEach(i=>add('Clock3',i.due<day()?'red':'amber',i.due<day()?'ติดตามหนี้เกินกำหนด':'ติดตามรับชำระ',proj(i.pid).title,'doc:'+i.id,pending(i)))
 if(can('receive'))list(d.orders).filter(o=>o.status==='ordered').forEach(o=>add('Package','green','ตรวจรับวัสดุ',o.title,'receive:'+o.id,o.amount))
 if(can('convert')&&!scope)d.quotes.filter(q=>['approved','returned'].includes(q.status)).forEach(q=>add('Handshake','blue',q.status==='returned'?'แก้ไขใบเสนอราคา':'ติดตามลูกค้ายืนยัน',q.title,'doc:'+q.id,q.amount))
 if(can('pay'))list(d.bills).filter(b=>pending(b)&&b.due<=day(3)).forEach(b=>add('Wallet','amber','ครบกำหนดจ่าย '+dt(b.due,false),b.vendor,'doc:'+b.id,pending(b)))
 if(can('plan'))list(d.tasks).filter(t=>t.end<day()&&t.progress<100).forEach(t=>add('CalendarRange','red','งานย่อยเกินกำหนด',proj(t.pid).title+' · '+t.title,'task:'+t.id))
 return out
}
function queue(short=false){
 const all=inbox()
 const body=all.length?`<div class="queue">${all.slice(0,short?4:all.length).map(x=>`<button data-do="${x.cmd}"><span class="square ${x.color}">${icon(x.ic,20)}</span><span class="grow">${tag(x.title,x.desc)}</span>${x.amount?`<strong>${money(x.amount)}</strong>`:''}${icon('ChevronRight',16)}</button>`).join('')}</div>`:empty('จัดการงานที่ถึงคิวครบแล้ว')
 return panel('งานที่ต้องทำ <em>'+all.length+'</em>',body,short?btn('ดูทั้งหมด','go:inbox','','link'):'','inbox')
}
function shell(){
 const total=inbox().length
 const nav=k=>`<button data-do="go:${k}" title="${pages[k][0]}" class="nav ${k===page?'selected':''}">${icon(pages[k][1])}<span>${k==='orders'?'<span class="wideName">จัดซื้อและวัสดุ</span><span class="brief">จัดซื้อ</span>':k==='finance'?'<span class="wideName">บัญชีรับ–จ่าย</span><span class="brief">บัญชี</span>':pages[k][0]}</span>${k==='inbox'&&total?`<em>${total}</em>`:''}</button>`
 $('#app').innerHTML=`<div class="frame ${compact?'compact':''}"><div class="veil" data-do="menu"></div>
 <aside>${brand}<nav>${menu.map(([label,...keys])=>`<div class="group">${label}</div>${keys.filter(sees).map(nav).join('')}`).join('')}</nav>
 <div class="below">${btn(online?'คู่มือใช้งาน':'สาธิตการทำงาน','tour:0','CirclePlay','guide')}<small>${online?'พื้นที่ทำงานของทีม':'เดโม · บันทึกในเบราว์เซอร์'}</small></div></aside>
 <div class="workspace"><header>${ib('เปิดหรือย่อเมนู','menu','PanelLeft')}<div class="crumb">${icon('Building2',17)}<span>${esc(d.company.name)}</span>${icon('ChevronRight',14)}<b>${pages[page][0]}</b></div><div class="mobileBrand">NEXUS<span>.</span></div>
 <div class="push"></div><button class="search" data-do="search" aria-label="ค้นหา">${icon('Search',17)}<span>ค้นหา...</span><kbd>Ctrl K</kbd></button>
 ${ib('เปลี่ยนธีม','theme',dark?'Sun':'Moon')}${ib('งานที่ต้องทำ','go:inbox','Bell',total?'dot':'')}
 <button class="profile" data-do="profile"><span class="avatar">${esc(user.name.slice(0,1))}</span><span>${tag(user.name.split(' ')[0],roles[user.role])}</span>${icon('ChevronDown',15)}</button>
 </header><main></main><footer>${online?'NEXUS · Team':'NEXUS · ข้อมูลสาธิต'} · ${mem?'ไม่สามารถบันทึกถาวรได้':'บันทึกแล้ว'} · Rev. ${d.rev}</footer>
 <div class="dock">${['overview','projects','orders','finance'].map(nav).join('')}<button class="nav" data-do="menu">${icon('Menu')}<span>เมนู</span></button></div>
 </div></div>`
}
function chart(){
 const flow=list(cashflows(d)),n=+range
 const months=Array.from({length:n},(_,idx)=>{
   const today=new Date(day()),date=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth()+idx-n+1,1))
   const key=date.toISOString().slice(0,7),items=flow.filter(x=>x.date.startsWith(key))
   return {key,label:date.toLocaleString('th-TH',{month:'short',timeZone:'UTC'}),pos:sum(items.filter(x=>x.dir>0)),neg:sum(items.filter(x=>x.dir<0))}
 })
 const max=Math.max(1,...months.flatMap(x=>[x.pos,x.neg]))
 const unit=10**Math.floor(Math.log10(max/4)),step=Math.ceil(max/4/unit)*unit,limit=step*4
 const fmt=x=>x>=1e6?+(x/1e6).toFixed(2)+'M':x>=1e3?+(x/1e3).toFixed(2)+'k':+x.toFixed(3)
 const body=`<div class="legend"><span>เงินเข้า <b>${money(sum(months,m=>m.pos))}</b></span><span>เงินออก <b>${money(sum(months,m=>m.neg))}</b></span></div>
 <div class="plot"><div class="gridLines">${[4,3,2,1,0].map(i=>`<div><span>${fmt(i*step)}</span></div>`).join('')}</div>
 ${months.map((m,i)=>`<button data-do="month:${m.key}" aria-label="${m.key} รายรับ ${m.pos} รายจ่าย ${m.neg}" style="--delay:${i*45}ms"><i style="height:${m.pos/limit*100}%"></i><i style="height:${m.neg/limit*100}%"></i><small>${m.label}</small><span class="tip">${m.key}<br>เข้า ${money(m.pos)}<br>ออก ${money(m.neg)}</span></button>`).join('')}</div>`
 return panel('กระแสเงินสด',body,select('range',[['3','3 เดือนล่าสุด'],['6','6 เดือนล่าสุด'],['12','12 เดือนล่าสุด']],range),'chart months'+range)
}
function projectTable(ps){
 return '<div class="projectGrid">'+table(['โครงการ','ผู้ดูแล','มูลค่าสัญญา','ความคืบหน้า','กำหนดส่ง','สถานะ',''],ps.map(p=>[siteName(p),esc(p.owner.split(' ')[0]),money(p.amount),bar(p.progress),dt(p.end),badge(p),ib('ดูโครงการ','project:'+p.id,'ChevronRight')]),'ยังไม่มีโครงการที่ตรงกัน')+'</div>'
}
function overview(){
 const ps=jobs(),ts=ps.map(p=>totals(d,p.id)),total=sum(ps),done=sum(ps,p=>p.amount*p.progress)
 const hero=`<section class="hero">${city()}<div class="heroText"><div class="suptitle">${icon('Layers3',17)} ${scope?esc(proj(scope).title):'มูลค่าสัญญารวม'}</div>
 <div class="heroAmt" data-sum="${total}">${money(total)}</div>
 <div class="metrics"><div><span class="wideName">โครงการที่ดำเนินงาน</span><span class="brief">กำลังทำ</span><b>${ps.filter(p=>!p.closed).length} <small>โครงการ</small></b></div><div>ต้นทุนสะสม<b>${money(sum(ts,t=>t.cost))}</b></div><div>ยอดค้างรับ<b>${money(sum(ts,t=>t.ar))}</b></div></div></div></section>`
 return hero+`<div class="split">${chart()}${queue(true)}</div>`+panel('สถานะโครงการ',projectTable(ps.slice(0,5)),btn('ดูโครงการทั้งหมด','go:projects','','link'))
}
const matches=(...vals)=>vals.join(' ').toLowerCase().includes(search.trim().toLowerCase())
function findBox(placeholder='ค้นหารายการ'){
 return `<label class="find">${icon('Search',17)}<input id="find" type="search" autocomplete="off" placeholder="${placeholder}" value="${esc(search)}"></label>`
}
function clients(){
 return panel('ทะเบียนลูกค้า',table(['ลูกค้า','ผู้ติดต่อ','ช่องทางติดต่อ','ใบเสนอราคา','มูลค่าสัญญา',''],d.clients.filter(c=>matches(c.id,c.name,c.contact,c.phone)).map(c=>[
 obj(c.name,c.id,'customer:'+c.id),esc(c.contact||'–'),esc(c.phone||'–'),d.quotes.filter(q=>q.cid===c.id).length,money(sum(d.projects.filter(p=>p.cid===c.id))),actions(act('client','แก้ไข','client:'+c.id),act('quote','เสนอราคา','newquote:'+c.id,'Plus'))
 ])),findBox('ค้นหาลูกค้า'))
}
function quotes(){
 const qs=d.quotes.filter(q=>matches(q.id,q.title,client(q.cid).name))
 return statRow([['รออนุมัติ',qs.filter(q=>q.status==='review').length,'FileCheck2','amber'],['มูลค่ารอยืนยัน',money(sum(qs.filter(q=>q.status==='approved'))),'Handshake','blue'],['มูลค่าที่ปิดการขายได้',money(sum(qs.filter(q=>q.status==='won'))),'BadgeCheck']])+
 panel('ใบเสนอราคา',table(['เอกสาร / งาน','ลูกค้า','ยืนราคาถึง','มูลค่า','สถานะ',''],qs.filter(q=>!filter||q.status===filter).map(q=>[obj(q.id,q.title,'doc:'+q.id),esc(client(q.cid).name),dt(q.valid),money(q.amount),chip(...states[q.status]),btn('ดูเอกสาร','doc:'+q.id,'FileText','sm')])),actions(findBox(),select('filter',[['','ทุกสถานะ'],...Object.entries(states).slice(0,6).map(([k,v])=>[k,v[0]])],filter)))
}
function projects(){
 const ps=jobs().filter(p=>matches(p.title,p.id,p.owner,p.location,client(p.cid).name))
 return statRow([['โครงการทั้งหมด',ps.length,'Building2'],['อยู่ระหว่างดำเนินงาน',ps.filter(p=>!p.closed).length,'HardHat','blue'],['ปิดโครงการ',ps.filter(p=>p.closed).length,'CircleCheck']])+panel('ทะเบียนโครงการ',projectTable(ps),findBox('ค้นหาโครงการหรือผู้ดูแล'))
}
function plans(ps=jobs()){
 return ps.map(p=>{
 const tasks=related(d.tasks,p.id).sort((a,b)=>a.start.localeCompare(b.start))
 const len=Math.max(1,Date.parse(p.end)-Date.parse(p.start))
 const pos=s=>Math.max(0,Math.min(100,100*(Date.parse(s)-Date.parse(p.start))/len))
 return panel(esc(p.title),`<div class="gantt"><div class="strip"><span>${dt(p.start)}</span><span>${dt(p.end)}</span></div>${tasks.map(t=>`<button data-do="task:${t.id}"><span>${tag(t.title,t.owner+' · '+dt(t.start,false)+' – '+dt(t.end,false))}</span><div class="timeline"><i style="left:${Math.min(pos(t.start),99)}%;width:${Math.max(1,pos(t.end)-pos(t.start))}%"><b style="width:${t.progress}%"></b></i>${day()>=p.start&&day()<=p.end?`<u style="left:${pos(day())}%"></u>`:''}</div><strong>${t.progress}%</strong></button>`).join('')||empty('ยังไม่มีแผนงานย่อย')}</div>`,!p.closed?act('plan','เพิ่มงาน','plan:'+p.id,'Plus'):'')
 }).join('')||empty('ยังไม่มีโครงการ')
}
function diary(arr=list(d.logs)){
 return panel('บันทึกประจำวัน',table(['วันที่','โครงการ','งานที่ทำ / หมายเหตุ','กำลังคน','ความคืบหน้า','ผู้บันทึก'],arr.map(l=>[dt(l.date),siteName(proj(l.pid)),`<div class="wrap">${tag(l.title,l.note)}</div>`,l.people+' คน',bar(l.progress),esc(l.author)])))
}
function orderTable(arr){
 return table(['เอกสาร','โครงการ','วัสดุ / ผู้ขาย','จำนวน','มูลค่า','สถานะ',''],arr.map(o=>[
 obj(o.po||o.id,o.po?o.id:dt(o.date),'order:'+o.id),esc(proj(o.pid).title),tag(o.title,o.vendor),o.qty+' '+esc(o.unit),money(o.amount),chip(...states[o.status]),actions(btn('เปิด','order:'+o.id,'','sm'),o.status==='ordered'&&act('receive','รับวัสดุ','receive:'+o.id,'PackageCheck'),o.status==='received'&&o.qty>o.used&&act('issue','เบิก','issue:'+o.id))
 ]))
}
function orders(){
 const arr=list(d.orders),received=arr.filter(o=>o.status==='received')
 return statRow([['รออนุมัติ',arr.filter(o=>o.status==='requested').length,'FileClock','amber'],['มูลค่า PO รอรับ',money(sum(arr.filter(o=>o.status==='ordered'))),'Truck','blue'],['มูลค่าวัสดุคงเหลือ',money(sum(received,o=>round((o.qty-o.used)*o.price))),'Package']])+
 tabs([['pr','รายการจัดซื้อ'],['stock','คลังวัสดุ'],['out','ประวัติเบิก']])+
 (tab==='stock'?panel('คงเหลือแยกตามใบสั่งซื้อ',table(['วัสดุ / PO','โครงการ','รับเข้า','เบิกแล้ว','คงเหลือ','หน่วย',''],received.map(o=>[tag(o.title,o.po),esc(proj(o.pid).title),o.qty,o.used,round(o.qty-o.used),esc(o.unit),o.qty>o.used?act('issue','เบิกวัสดุ','issue:'+o.id):chip('เบิกครบ')]))):tab==='out'?panel('รายการเบิก',table(['วันที่','ใบเบิก','โครงการ','วัสดุ','จำนวน','ผู้เบิก'],list(d.issues).map(x=>[dt(x.date),tag(x.id,x.po),esc(proj(x.pid).title),esc(x.title),x.qty+' '+esc(x.unit),esc(x.owner)]))):panel('ขอซื้อและสั่งซื้อ',orderTable(arr.filter(o=>matches(o.id,o.po,o.vendor,o.title,proj(o.pid).title))),findBox()))
}
function ledger(arr,income){
 return table(['เอกสาร','โครงการ / รายการ','คู่ค้า','ครบกำหนด','ยอดรวม','คงค้าง','สถานะ',''],arr.map(x=>[obj(x.id,dt(x.date),'doc:'+x.id),tag(proj(x.pid).title,x.title),esc(income?client(proj(x.pid).cid).name:x.vendor),dt(x.due),money(x.amount),money(pending(x)),docStatus(x),actions(btn('ดู','doc:'+x.id,'','sm'),pending(x)>0&&act(income?'receipt':'pay',income?'รับเงิน':'จ่ายเงิน',(income?'receipt:':'pay:')+x.id))]))
}
function cashTable(flow){
 return table(['วันที่','เลขที่ / อ้างอิง','โครงการ','วิธีชำระ','เงินเข้า','เงินออก'],flow.sort((a,b)=>b.date.localeCompare(a.date)).map(x=>[dt(x.date),obj(x.id,x.ref,'doc:'+x.id),esc(proj(x.pid).title),esc(x.method),x.dir>0?money(x.amount):'–',x.dir<0?money(x.amount):'–']))
}
function finance(){
 const ar=list(d.invoices),ap=list(d.bills),flow=list(cashflows(d))
 return statRow([['ลูกหนี้คงค้าง',money(sum(ar,pending)),'Receipt','blue'],['เจ้าหนี้คงค้าง',money(sum(ap,pending)),'Wallet','amber'],['เงินสดสุทธิสะสม',money(sum(flow,x=>x.dir*x.amount)),'Banknote']])+
 tabs([['ar','ลูกหนี้'],['ap','เจ้าหนี้'],['cash','รับ–จ่าย'],['late','เกินกำหนด']])+
 (tab==='cash'?panel('รายการรับและจ่าย',cashTable(flow)):tab==='late'?[ar,ap].map((a,i)=>panel((i?'เจ้าหนี้':'ลูกหนี้')+'เกินกำหนด',ledger(a.filter(x=>pending(x)&&x.due<day()),!i))).join(''):panel(tab==='ap'?'ต้นทุนและเจ้าหนี้':'ใบแจ้งหนี้ตามงวด',ledger((tab==='ap'?ap:ar).filter(x=>matches(x.id,x.title,proj(x.pid).title,x.vendor,client(proj(x.pid).cid).name)),tab!=='ap'),findBox()))
}
function reportData(){
 return [['โครงการ','สัญญา','งบต้นทุน','ต้นทุนจริง','PO รอรับ','งบคงเหลือ','วางบิล','รับแล้ว','จ่ายแล้ว','ค้างรับ','ค้างจ่าย','กระแสเงินสดสุทธิ'],...jobs().map(p=>{let t=totals(d,p.id);return [p.title,p.amount,p.budget,t.cost,t.commit,t.balance,t.billed,t.received,t.paid,t.ar,t.ap,round(t.received-t.paid)]})]
}
function reports(){
 const [head,...rows]=reportData(),tot=head.map((h,i)=>i?sum(rows,r=>r[i]):'รวม')
 return statRow([['งบต้นทุน',money(tot[2]),'ChartColumn','blue'],['ต้นทุนจริงรวม PO รอรับ',money(round(tot[3]+tot[4])),'HardHat','amber'],['งบคงเหลือ',money(tot[5]),'Wallet',tot[5]<0?'red':'green']])+chart()+panel('สรุปรายโครงการ',table(head,[...rows,tot].map(r=>r.map((x,i)=>i?money(x):esc(x)))),'')+panel('สัดส่วนการใช้งบ',`<div class="usage">${jobs().map(p=>{let t=totals(d,p.id),pct=Math.round((t.cost+t.commit)/p.budget*100);return `<div>${siteName(p)}${bar(pct,pct>100?'over':'')}<b>${money(t.balance)}</b></div>`}).join('')}</div>`)
}
function project(){
 const p=proj(detail),t=totals(d,p.id),open=!p.closed
 return `<section class="panel projectHead"><div>${building(p.art)}<div>${tag(client(p.cid).name,p.location+' · '+p.owner)}${badge(p)}</div></div><div>${tag('ความคืบหน้ารวม',dt(p.start)+' – '+dt(p.end))}${bar(p.progress)}</div>${actions(btn(p.qid,'doc:'+p.qid,'FileText','sm'),open&&act('close','ปิดโครงการ','close:'+p.id))}</section>`+
 statRow([['สัญญา',money(p.amount),'FileText','blue'],['ต้นทุนจริง / งบ',money(t.cost)+' / '+money(p.budget),'HardHat','amber'],['วางบิลได้อีก',money(t.available),'Wallet']])+
 tabs([['p','แผนงาน'],['daily','รายงานหน้างาน'],['orders','จัดซื้อ'],['fin','บัญชีโครงการ'],['log','ประวัติ']])+
 (tab==='daily'?diary(related(d.logs,p.id)):tab==='orders'?panel('รายการจัดซื้อ',orderTable(related(d.orders,p.id))):tab==='fin'?statRow([['งบหลังหัก PO และต้นทุน',money(t.balance),'Wallet'],['รับชำระแล้ว',money(t.received),'Banknote','blue'],['จ่ายแล้ว',money(t.paid),'Receipt','amber']])+panel('วางบิล',ledger(related(d.invoices,p.id),true))+panel('ต้นทุนจริง',ledger(related(d.bills,p.id),false)):tab==='log'?historyPage(related(d.history,p.id)):plans([p]))
}
function historyPage(a=d.history){
 return panel('ประวัติการทำรายการ',table(['เวลา','ผู้ดำเนินการ','บทบาท','รายการ','เอกสาร','โครงการ'],a.filter(h=>matches(h.name,h.action,h.ref,h.pid)).map(h=>[new Date(h.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}),esc(h.name),roles[h.role],esc(h.action),esc(h.ref),esc(h.pid)])),findBox())
}
function users(){
 return panel('สมาชิก',table(['ชื่อ','บัญชี','บทบาท','สถานะ',''],team.map(u=>[esc(u.name),esc(u.login||'สาธิต'),roles[u.role],u.disabled?chip('ระงับ'):chip('เปิดใช้งาน','green'),online?(u.login!==user.login?btn('แก้ไข','member:'+u.login,'Pencil','sm'):'คุณ'):btn('ทดลองบทบาท','role:'+u.role,'','sm')])),'')+panel('สิทธิ์ทำรายการ',table(['บทบาท','งานที่ทำได้'],[['Admin','ทุกฝ่าย อนุมัติเอกสาร จัดการสมาชิกและตั้งค่าบริษัท'],['Sales','ดูแลลูกค้า จัดทำ BOQ และเปิดโครงการ'],['Operation','วางแผน บันทึกหน้างาน ขอซื้อ รับเข้า เบิกวัสดุ และลงต้นทุน'],['Accounting','วางบิล รับชำระและบันทึกจ่ายเจ้าหนี้']])+`<p class="pad">ทุกฝ่ายอ่านข้อมูลธุรกิจและรายงานร่วมกันได้ ${online?'ระบบตรวจสิทธิ์การเขียนที่เซิร์ฟเวอร์':'การสลับบทบาทในเดโมใช้สาธิตเท่านั้น'}</p>`)
}
function settings(){
 return panel('ข้อมูลบริษัท',`<div class="pad">${tag(d.company.name,d.company.address+' '+d.company.phone)}</div>`,act('company','แก้ไข','company','Pencil'))+panel('พื้นที่ทำงาน',`<div class="pad"><p>${online?'ใช้ฐานข้อมูลกลางของทีม · ตรวจข้อมูลใหม่ทุก 20 วินาที':'ข้อมูลตัวอย่างบันทึกเฉพาะเบราว์เซอร์นี้ หลีกเลี่ยงการกรอกข้อมูลจริง'}</p>${actions(btn('สลับธีม','theme','Sun'),btn('คู่มือสาธิต','tour:0','CirclePlay'),online?btn('เปลี่ยนรหัสผ่าน','password','Lock'):act('reset','คืนค่าข้อมูลสาธิต','reset','RotateCcw','danger'))}</div>`)+panel('NEXUS Commerce',`<div class="pad">พื้นที่การค้าเดิมแยกฐานข้อมูลจากงานรับเหมา <a href="https://nexus-commerce-erp.scppsxbhfr.chatgpt.site/#overview" target="_blank" rel="noopener">เปิดระบบการค้า</a></div>`)
}
function heading(){
 const title=detail?proj(detail).title:page==='overview'?'ภาพรวมโครงการ':pages[page][0]
 const ctab=page==='projects'&&detail
 const filterable=['overview','inbox','finance','reports','orders','plan','diary','projects'].includes(page)&&!detail
 const primary=(key,label,cmd)=>act(key,label,cmd,'Plus','primary')
 const action=ctab?(proj(detail).closed?'':btn('สร้างรายการ','quick','Plus','primary')):({
 overview:btn('สร้างรายการ','quick','Plus','primary'),clients:primary('client','เพิ่มลูกค้า','client'),quotes:primary('quote','สร้างใบเสนอราคา','quote'),diary:primary('diary','บันทึกหน้างาน','diary'),orders:primary('pr','ขอซื้อวัสดุ','pr'),finance:primary('invoice','วางบิล','invoice')+primary('cost','ลงต้นทุน','cost'),projects:primary('convert','เปิดโครงการ','openjob'),reports:btn('ส่งออก CSV','csv','Download','primary'),users:online?btn('เพิ่มสมาชิก','member','UserPlus','primary'):'',history:btn('ส่งออก CSV','csv','Download')
 }[page]||'')
 return `<div class="title"><div>${ctab?btn('โครงการทั้งหมด','go:projects','FolderOpen','link'):''}<h1>${esc(title)}</h1>${page==='overview'?`<div class="today">${icon('CalendarDays',16)}${new Date(day()+'T12:00').toLocaleDateString('th-TH',{weekday:'long',month:'long',day:'numeric',year:'numeric'})} ${online?'':chip('โหมดสาธิต','green')}</div>`:''}</div>
 ${actions(filterable?select('scope',[['','ทุกโครงการ'],...d.projects.map(p=>[p.id,p.title])],scope):'',action)}</div>`
}
const views={overview,inbox:()=>queue(false),clients,quotes,projects:()=>detail?project():projects(),plan:()=>plans(),diary:()=>diary(),orders,finance,reports,users,history:()=>historyPage(),settings}
function render(animation=false){
 if(!user)return
 if(scope&&!d.projects.some(x=>x.id===scope))scope=''
 if(detail&&!d.projects.some(x=>x.id===detail))detail=''
 if(!sees(page))page='overview'
 shell()
 const main=$('main')
 main.innerHTML=heading()+views[page]()
 main.classList.toggle('enter',animation)
 if(animation&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&$('.heroAmt')){
  const el=$('.heroAmt'),n=+el.dataset.sum,start=performance.now()
  function frame(t){const k=Math.min(1,(t-start)/580);el.textContent=money(k===1?n:Math.round(n*(1-(1-k)**4)));if(k<1&&el.isConnected)requestAnimationFrame(frame)}
  requestAnimationFrame(frame)
 }
}
function navigate(to,id=''){
 const hash='#'+to+(id?'/'+id:'')
 if(location.hash!==hash)location.hash=hash
 else route()
}
function route(){
 if(!user)return
 dismiss()
 const [slug,id]=location.hash.slice(1).split('/')
 page=Object.hasOwn(pages,slug)&&sees(slug)?slug:'overview'
 detail=page==='projects'&&id&&d.projects.some(p=>p.id===id)?id:''
 filter=search=tab=scope=''
 render(true);window.scrollTo(0,0)
}
function notify(msg,err=false){
 const el=$('#toast');el.innerHTML=icon(err?'CircleAlert':'CircleCheck')+esc(msg)
 el.className=err?'error show':'show';clearTimeout(timer);timer=setTimeout(()=>el.className='',3000)
}
function download(){
 const rows=page==='history'?[['เวลา','ผู้ดำเนินการ','บทบาท','รายการ','เอกสาร','โครงการ'],...d.history.filter(h=>matches(h.name,h.action,h.ref,h.pid)).map(h=>[h.at,h.name,h.role,h.action,h.ref,h.pid])]:reportData()
 const csv=rows.map(r=>r.map(x=>'"'+(typeof x==='string'&&/^[\s]*[=+@-]/.test(x)?"'":'')+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
 const link=document.createElement('a');link.href=url;link.download='NEXUS-'+page+'-'+day()+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
async function api(path,data){
 const r=await fetch('/api/'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-Nexus':sessionToken||'login'},body:data?JSON.stringify(data):undefined,cache:'no-store'})
 const out=await r.json()
 if(r.status===401&&user){user=null;dismiss();loginView()}
 ensure(r.ok,out.error||'ไม่สามารถติดต่อระบบได้')
 return out
}
function accept(data){d=data.state;team=data.team||[];user=data.user;sessionToken=data.token}
function loginView(){
 $('#app').innerHTML=`<div class="login"><form id="login">${brand}<h1>เข้าสู่ระบบทีม</h1><label>ชื่อผู้ใช้<input required name="login" autocomplete="username"></label><label>รหัสผ่าน<input type="password" required name="password" autocomplete="current-password"></label><button class="btn primary">เข้าสู่ระบบ</button><p role="alert"></p></form>${city()}</div>`
 $('#login').onsubmit=async e=>{e.preventDefault();try{accept(await api('login',Object.fromEntries(new FormData(e.target))));route()}catch(err){$('#login p').textContent=err.message}}
}
function offlineInit(){
 let data
 try{data=localStorage.getItem(storageKey)}catch{mem=true}
 d=data?JSON.parse(data):seed()
 team=Object.entries(members).map(([role,name])=>({role,name,demo:true}));user=team[0]
 try{if(!data)localStorage.setItem(storageKey,JSON.stringify(d))}catch{mem=true}
}
async function refresh(){
 if(!user||busy||$('#dialog').open)return
 try{
  if(online){
   const data=await api('state')
   if(user&&data.state.rev===d.rev&&data.user.role===user.role)return
   if(busy||$('#dialog').open||!user)return
   accept(data)
  }else{
   const data=JSON.parse(localStorage.getItem(storageKey)||'null')
   if(mem||!data||data.rev===d.rev)return
   d=data
  }
  render()
 }catch(err){if(user)notify(err.message,true)}
}
async function save(key,v){
 if(busy)return
 busy=true
 try{
  let result
  if(online){
   const data=await api('change',{key,v,rev:draftRev??d.rev})
   accept(data);result=data.result
  }else{
   const next=structuredClone(d)
   if(!mem){const prev=JSON.parse(localStorage.getItem(storageKey)||'null');ensure(!prev||prev.rev===d.rev,'ข้อมูลเปลี่ยนแล้ว กรุณาปิดหน้าต่างแล้วรีเฟรช')}
   result=apply(next,user,key,v)
   if(!mem)localStorage.setItem(storageKey,JSON.stringify(next))
   d=next
  }
  dismiss();render();notify(result.msg+(mem?' · บันทึกชั่วคราว':''))
  if(key==='convert')navigate('projects',result.ref)
  else if(['quote','invoice','receipt','pay','cost'].includes(key))documentView(result.ref)
  else if(key==='client')customer(result.ref)
  else if(key==='pr')order(result.ref)
  else if(key==='reset')navigate('overview')
 }catch(err){showError(err.message)}finally{busy=false}
}
async function start(){
 if(online){
  try{accept(await api('state'))}catch{loginView();return}
 }else offlineInit()
 route()
}
window.addEventListener('hashchange',route)
window.addEventListener('storage',e=>{if(e.key===storageKey&&!online)refresh()})
if(online)setInterval(refresh,20000)
