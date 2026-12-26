const dialog=$('#dialog')
function dismiss(){if(dialog.open)dialog.close();dialogHandler=null;draftRev=null}
function showError(msg){
 if(dialog.open&&$('.errorBox')){$('.errorBox').textContent=msg;$('.errorBox').scrollIntoView({block:'nearest'})}
 else notify(msg,true)
}
function modal(title,html,buttons='',handler=null,wide=false){
 draftRev=d.rev
 dialogHandler=handler
 dialog.className=wide?'wide':''
 dialog.innerHTML=`<form id="modalForm"><div class="formHead"><h2>${esc(title)}</h2>${ib('ปิดหน้าต่าง','dismiss','X')}</div><div class="formBody">${html}</div><div role="alert" class="errorBox"></div>${buttons?`<div class="tools">${buttons}</div>`:''}</form>`
 dialog.setAttribute('aria-label',title)
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 $('#modalForm').onsubmit=async e=>{
  e.preventDefault();if(busy||!dialogHandler)return
  const data=Object.fromEntries(new FormData(e.target))
  try{await dialogHandler(data)}catch(err){showError(err.message)}
 }
}
const input=(k,label,value='',type='text',attrs='required',cls='')=>`<label class="${cls}"><span>${esc(label)}</span><input name="${k}" type="${type}" value="${esc(value)}" ${attrs} ${type==='text'?'maxlength="130"':''}></label>`
const field=(k,label,val='',min=.01,max=9999999999,step=.01)=>input(k,label,val,'number',`required step="${step}" min="${min}" max="${max}"`)
const dateField=(k,label,val,min='2000-01-01',max='2100-12-31')=>input(k,label,val,'date',`required min="${min}" max="${max}"`)
const notes=(value='',label='หมายเหตุ (ถ้ามี)')=>`<label class="full">${label}<textarea name="note" maxlength="600">${esc(value)}</textarea></label>`
const drop=(key,label,items,sel,cls='')=>`<label class="${cls}">${esc(label)}<select name="${key}" required>${items.map(x=>Array.isArray(x)?opt(x[0],x[1],sel):opt(x,x,sel)).join('')}</select></label>`
const fields=(...inputs)=>`<div class="fields">${inputs.join('')}</div>`
const submit=(label='บันทึก')=>`<button type="submit" class="btn primary">${icon('Check',17)}${esc(label)}</button>`
const note=msg=>`<div class="note">${esc(msg)}</div>`
const line=(left,right)=>`<div class="line"><span>${esc(left)}</span><b>${esc(right)}</b></div>`
const choice=(ic,title,desc,cmd,color='green')=>`<button type="button" class="choice" data-do="${esc(cmd)}"><span class="square ${color}">${icon(ic)}</span><span class="grow">${tag(title,desc)}</span>${icon('ChevronRight',16)}</button>`
function edit(title,body,key,extra={},label='บันทึก',wide=false,change=null){
 modal(title,body,btn('ยกเลิก','dismiss')+submit(label),v=>save(key,{...v,...extra,...(change?change(v):{})}),wide)
}
function confirmChange(title,msg,key,data,ok='ยืนยัน'){
 modal(title,`<p>${esc(msg)}</p>`,btn('ยกเลิก','dismiss')+submit(ok),()=>save(key,data))
}
function customer(id){
 const c=client(id)
 modal(c.name,`<div>${line('รหัสลูกค้า',c.id)}${line('ผู้ติดต่อ',c.contact)}${line('โทร / อีเมล',c.phone)}${line('ที่อยู่',c.address)}</div><h3>ใบเสนอราคา</h3><div>${d.quotes.filter(q=>q.cid===id).map(q=>choice('FileText',q.title,q.id+' · '+money(q.amount)+' · '+states[q.status][0],'doc:'+q.id)).join('')||empty()}</div>`,act('client','แก้ไข','client:'+id,'Pencil','')+act('quote','สร้างใบเสนอราคา','newquote:'+id,'Plus','primary'))
}
function boqLine(l={}){
 return `<div class="boq">${input('item','รายการ',l.title)}${field('qty','จำนวน',l.qty??1,.01,1000000)}${input('unit','หน่วย',l.unit||'งาน')}${field('price','ราคา/หน่วย',l.price)}<output></output>${ib('ลบรายการ','removeLine','Trash2')}</div>`
}
function calc(){
 let total=0
 dialog.querySelectorAll('.boq').forEach(row=>{
  const sub=round(+row.querySelector('[name=qty]').value*+row.querySelector('[name=price]').value)
  total+=sub;row.querySelector('output').textContent=money(sub)
 })
 $('#quoteTotal').textContent=money(round(total),true)
}
function quoteForm(qid,cid){
 if(!d.clients.length)return modal('เพิ่มลูกค้าก่อนเสนอราคา',note('ข้อมูลลูกค้าจะถูกนำไปใช้ในใบเสนอราคาและใบแจ้งหนี้'),btn('เพิ่มลูกค้า','client','Plus','primary'))
 const q=qid?get(d.quotes,qid):{}
 edit(qid?'แก้ไขใบเสนอราคา':'สร้างใบเสนอราคา / BOQ',fields(drop('cid','ลูกค้า',d.clients.map(c=>[c.id,c.name]),cid||q.cid),dateField('valid','ยืนราคาถึง',q.valid>=day()?q.valid:day(30),day()),input('title','ชื่องาน / โครงการ',q.title,'text','required','full'))+
 `<h3>บัญชีแสดงปริมาณงานและราคา</h3><div id="lines">${(q.lines||[{}]).map(boqLine).join('')}</div><div class="line">${btn('เพิ่มรายการ','addLine','Plus','sm')}<b id="quoteTotal"></b></div>${notes(q.note,'เงื่อนไขการเสนอราคา')}<small>ใช้ราคาสุทธิตามที่ระบุ ไม่มีการบวกภาษีอัตโนมัติ</small>`,'quote',{id:qid},'บันทึกแบบร่าง',true,()=>({lines:[...dialog.querySelectorAll('.boq')].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(el=>[el.name==='item'?'title':el.name,el.value])))}))
 calc()
}
function documentView(id){
 const q=id.startsWith('QT-'),pay=['PV','RC'].includes(id.split('-')[0])
 const flow=pay?get(cashflows(d),id):null
 const ref=pay?flow.ref:id,inc=ref.startsWith('INV-'),x=get(q?d.quotes:inc?d.invoices:d.bills,ref)
 const p=q?null:proj(x.pid),c=q||inc?client(q?x.cid:p.cid):{name:x.vendor}
 const doc=flow||x, title=q?'ใบเสนอราคา':pay?(inc?'ใบรับเงิน':'ใบสำคัญจ่าย'):inc?'ใบแจ้งหนี้':'รายการเจ้าหนี้'
 const head=`<div class="printHead"><div>${tag(d.company.name,d.company.address+' '+d.company.phone)}</div><div><h2>${title}</h2>${tag(id,dt(doc.date))}</div></div>
 <div>${tag(c.name,c.address)}<small>${esc([c.contact,c.phone].filter(Boolean).join(' · '))}</small></div>
 <div>${line('โครงการ',q?x.title:p.title)}${line(q?'ยืนราคาถึง':pay?'อ้างอิง':'กำหนดชำระ',q?dt(x.valid):pay?ref:dt(x.due))}${pay?line('วิธีชำระ',doc.method):''}</div>`
 const contents=q?table(['รายการ','จำนวน','หน่วย','ราคา/หน่วย','จำนวนเงิน'],x.lines.map(l=>[esc(l.title),l.qty,esc(l.unit),money(l.price,true),money(l.amount,true)])):line('รายการ',x.title)
 const html=`<div class="sheet">${head}${contents}<div>${line('รวมสุทธิ',money(doc.amount,true))}${!pay&&!q?line('ยอดคงเหลือ',money(pending(x),true)):''}</div>${doc.note?`<small>${esc(doc.note)}</small>`:''}<small>${online?'เอกสารภายใน':'ข้อมูลสาธิต'} · ไม่ใช่ใบกำกับภาษี</small><div class="signature"><div>ผู้จัดทำ</div><div>${q?'ผู้อนุมัติ':'ผู้รับเงิน'}</div></div></div>`
 let extra='',buttons=btn('พิมพ์ / PDF','print','Printer','sm')
 if(q){
  extra=actions(chip(...states[x.status]),x.reason?note(x.reason):'')
  if(['draft','returned'].includes(x.status))buttons+=act('quote','แก้ไข','quote:'+id,'Pencil')+act('submit','ส่งอนุมัติ','submit:'+id,'Send','primary')
  if(x.status==='review')buttons+=act('review','ส่งกลับ','return:'+id,'','danger')+act('review','อนุมัติ','review:'+id,'Check','primary')
  if(x.status==='approved')buttons+=act('lost','ไม่รับงาน','lost:'+id,'','danger')+act('convert','ลูกค้ายืนยัน / เปิดโครงการ','convert:'+id,'Handshake','primary')
  if(x.status==='won')buttons+=btn('เปิดดูโครงการ','project:'+x.pid,'Building2','primary')
 }else if(!pay){
  extra=actions(docStatus(x))+x.payments.map(y=>choice('Receipt',y.id+' · '+money(y.amount),dt(y.date)+' · '+y.method,'doc:'+y.id)).join('')
  if(pending(x))buttons+=act(inc?'receipt':'pay',inc?'รับชำระ':'บันทึกจ่าย',(inc?'receipt:':'pay:')+id,'Wallet','primary')
 }else buttons+=btn('ดูต้นทาง','doc:'+ref,'FileText')
 modal(title+' · '+id,html+extra,buttons,null,true)
}
function order(id){
 const o=get(d.orders,id),p=proj(o.pid)
 let buttons=btn('ดูโครงการ','project:'+p.id,'Building2','sm')
 if(o.status==='requested')buttons+=act('order','ปฏิเสธ','reject:'+id,'','danger')+act('order','อนุมัติ / ออก PO','approve:'+id,'Check','primary')
 if(o.status==='ordered')buttons+=act('receive','รับวัสดุ','receive:'+id,'PackageCheck','primary')
 if(o.bill)buttons+=btn('ดูเจ้าหนี้','doc:'+o.bill,'FileText','sm')+(o.qty>o.used?act('issue','เบิกวัสดุ','issue:'+id,'Package','primary'):'')
 const balance=totals(d,o.pid).balance
 modal('จัดซื้อ · '+(o.po||id),actions(chip(...states[o.status]),o.reason?note(o.reason):'')+`<div class="sheet"><div>${tag(d.company.name,dt(o.date))}${line('เอกสาร',id+' '+(o.po||''))}${line('โครงการ',p.title)}${line('ผู้ขาย',o.vendor)}${line(o.title,o.qty+' '+o.unit+' × '+money(o.price,true))}${o.note?line('หมายเหตุ',o.note):''}${line('รวม',money(o.amount,true))}</div></div>`+(o.bill?note('คงคลัง '+round(o.qty-o.used)+' '+o.unit):o.status==='requested'?note('งบคงเหลือหลังอนุมัติ '+money(round(balance-o.amount))+(balance<o.amount?' • เกินงบประมาณ':'')):''),btn('พิมพ์ / PDF','print','Printer','sm')+buttons)
}
function jobForm(key,pid){
 const ps=d.projects.filter(p=>!p.closed&&(key!=='invoice'||totals(d,p.id).available>0))
 if(!ps.length)return modal('ยังไม่มีโครงการที่ทำรายการได้',note(key==='invoice'?'ต้องมีโครงการที่ยังมียอดวางบิลได้':'เปิดโครงการจากใบเสนอราคาที่ลูกค้ายืนยันก่อน'),btn('ดูใบเสนอราคา','go:quotes','FileText','primary'))
 const p=ps.find(x=>x.id===(pid||detail||scope))||ps[0]
 const selectJob=drop('pid','โครงการ',ps.map(x=>[x.id,x.id+' · '+x.title]),p.id,'full')
 const due=dateField('due','ครบกำหนดชำระ',day(30),day())
 let html,keyTitle,label
 if(key==='diary'){
  keyTitle='บันทึกหน้างาน'
  html=note('ความคืบหน้าล่าสุด '+p.progress+'% · '+dt(day()))+fields(input('title','งานที่ดำเนินการวันนี้','','text','required','full'),field('progress','ความคืบหน้ารวม (%)',p.progress,p.progress,100),field('people','จำนวนคน',1,0,10000,1),notes('','ปัญหา / สิ่งที่ต้องติดตาม'));label='บันทึกความคืบหน้า'
 }else if(key==='pr'){
  keyTitle='ใบขอซื้อวัสดุ'
  html=note('งบคงเหลือ '+money(totals(d,p.id).balance))+fields(input('title','วัสดุ'),input('vendor','ผู้ขาย'),field('qty','จำนวน',1,.01,1e6),input('unit','หน่วย'),field('price','ราคาต่อหน่วย'),`<div id="subtotal"></div>`,notes());label='ส่งขออนุมัติ'
 }else if(key==='cost'){
  keyTitle='ลงต้นทุนโครงการ'
  html=fields(drop('category','หมวดต้นทุน',['ค่าแรง','ผู้รับเหมาช่วง','เครื่องจักร','อื่น ๆ']),input('vendor','คู่ค้า / ผู้รับเงิน'),input('title','รายละเอียด','','text','required','full'),field('amount','ยอดเงิน (บาท)'),due)+note('เมื่อบันทึกแล้ว ให้ฝ่ายบัญชีทำรายการจ่ายจากหน้าเจ้าหนี้');label='บันทึกและตั้งเจ้าหนี้'
 }else{
  keyTitle='วางบิลตามงวดงาน'
  const max=totals(d,p.id).available
  html=note('วางบิลได้อีก '+money(max,true)+' · งานเสร็จ '+p.progress+'%')+fields(input('title','รายการงวดงาน','งวดที่ '+(related(d.invoices,p.id).length+1),'text','required','full'),field('amount','ยอดงวดนี้ (บาท)','',.01,max),due)
  label='ออกใบแจ้งหนี้'
 }
 edit(keyTitle,selectJob+html,key,{},label)
 dialog.querySelector('[name=pid]').onchange=e=>jobForm(key,e.target.value)
 if(key==='pr')$('#modalForm').oninput=()=>{$('#subtotal').innerHTML=line('รวม',money(round(+dialog.querySelector('[name=qty]').value*+dialog.querySelector('[name=price]').value),true))}
}
function quick(){
 const items=[['client','Contact','เพิ่มลูกค้า','ข้อมูลผู้ติดต่อและที่อยู่'],['quote','FileText','สร้างใบเสนอราคา','ถอดปริมาณงานและคำนวณ BOQ'],['convert','Building2','เปิดโครงการ','เลือกใบเสนอราคาที่อนุมัติแล้ว','openjob'],['diary','HardHat','บันทึกหน้างาน','อัปเดตกำลังคนและความคืบหน้า'],['pr','ShoppingCart','ขอซื้อวัสดุ','ส่งคำขอให้ผู้ดูแลอนุมัติ'],['cost','Receipt','ลงต้นทุน','ค่าแรง เครื่องจักร และผู้รับเหมาช่วง'],['invoice','Wallet','วางบิล','ออกใบแจ้งหนี้ตามงวดงาน']]
 modal('สร้างรายการ',`<div>${items.filter(([key])=>can(key)&&(!detail||!['client','quote','convert'].includes(key))).map(([key,ic,title,desc,cmd],i)=>choice(ic,title,desc,cmd||key,['green','blue','amber'][i%3])).join('')||empty('ไม่มีรายการสำหรับบทบาทนี้')}</div>`)
}
function tour(i){
 const steps=[
 ['ฝ่ายขาย','สร้างใบเสนอราคาจาก BOQ','เลือกชื่อลูกค้า ระบุปริมาณและราคาต่อหน่วย ตรวจยอดรวม แล้วส่งแบบร่างให้ผู้ดูแลอนุมัติ','quotes','FileText'],
 ['Admin','อนุมัติและส่งต่องาน','เปิดคิวงาน ตรวจใบเสนอราคา หรือพิจารณาใบขอซื้อพร้อมดูงบที่จะเหลือหลังออก PO','inbox','FileCheck2'],
 ['ฝ่ายขาย','ยืนยันสัญญา','เปิดใบเสนอราคาสถานะรอลูกค้ายืนยัน กำหนดงบ ผู้ดูแล สถานที่ และวันส่งมอบเพื่อสร้างโครงการ','quotes','Handshake'],
 ['Operation','ควบคุมการก่อสร้าง','เลือกโครงการเพื่อเพิ่มแผนงานย่อย กดสร้างรายการเพื่อรายงานความคืบหน้าประจำวัน','projects','HardHat'],
 ['Operation','จัดซื้อและรับวัสดุ','กดรับวัสดุใน PO ที่อนุมัติแล้ว ระบบสร้างเจ้าหนี้ให้อัตโนมัติ เบิกของจากคลังได้ตามจำนวนที่รับ','orders','Package'],
 ['Accounting','รับเงินและจ่ายต้นทุน','วางบิลแต่ละงวด ลองรับชำระบางส่วนแล้วเปิดใบรับเงิน พิมพ์หรือบันทึก PDF ได้จากหน้าเอกสาร','finance','Wallet'],
 ['ผู้บริหาร','ตรวจงบและกระแสเงินสด','เลือกดูแต่ละโครงการ กดแท่งกราฟเพื่อเจาะรายการรับจ่ายรายเดือน หรือส่งออกตาราง CSV','reports','ChartColumn']]
 const [dept,title,desc,link,ic]=steps[i]
 modal('สาธิตการทำงาน · '+(i+1)+' / '+steps.length,bar(Math.round((i+1)*100/steps.length))+`<div class="tagline"><span class="square green">${icon(ic)}</span>${tag(title,dept)}</div><p>${desc}</p>`+(online?'':note('ทดลองทุกขั้นตอนในบทบาท Admin หรือกดชื่อมุมขวาบนเพื่อสลับบทบาท')), (i?btn('ก่อนหน้า','tour:'+(i-1),'','sm'):'')+btn('เปิดหน้านี้','go:'+link,'FolderOpen','sm')+btn(i===steps.length-1?'จบการสาธิต':'ถัดไป',i===steps.length-1?'dismiss':'tour:'+(i+1),'','primary'))
}
function lookup(){
 modal('ค้นหาใน NEXUS',`<label class="find">${icon('Search')}<input id="q" placeholder="โครงการ เอกสาร ลูกค้า หรือเมนู" autocomplete="off"></label><div id="results"></div>`)
 const items=[...Object.entries(pages).filter(([k])=>sees(k)).map(([k,[label,ic]])=>[ic,label,'เมนู','go:'+k]),...d.projects.map(p=>['Building2',p.title,p.id+' · '+p.location,'project:'+p.id]),...d.clients.map(c=>['Contact',c.name,c.id+' '+c.contact,'customer:'+c.id]),...[...d.quotes,...d.bills,...d.invoices,...cashflows(d)].map(x=>['FileText',x.id,x.title||x.ref,'doc:'+x.id]),...d.orders.map(o=>['Package',o.id+' '+(o.po||''),o.title,'order:'+o.id])]
 const show=()=>{$('#results').innerHTML=items.filter(x=>x.slice(1,3).join(' ').toLowerCase().includes($('#q').value.toLowerCase().trim())).slice(0,15).map(x=>choice(...x)).join('')||empty('ไม่พบข้อมูล')}
 show();$('#q').oninput=show;$('#q').focus()
 $('#q').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#results button')?.click()}}
}
function openProfile(){
 modal('โปรไฟล์',`<div>${tag(user.name,roles[user.role])}</div>`+(online?actions(btn('เปลี่ยนรหัสผ่าน','password','Lock'),btn('ออกจากระบบ','logout','LogOut','danger')):note('จำลองมุมมองแต่ละฝ่าย ข้อมูลตัวอย่างจะใช้ร่วมกันในเบราว์เซอร์นี้')+`<div>${team.map(u=>choice(u.role===user.role?'CircleCheck':'User',roles[u.role],u.name,'role:'+u.role,u.role===user.role?'green':'blue')).join('')}</div>`))
}
async function run(cmd,el){
 if(busy||!user)return
 const [key,id]=cmd.split(':')
 if(key==='go')return navigate(id)
 if(key==='project')return navigate('projects',id)
 if(key==='menu'){
  if(innerWidth<=1000)$('.frame').classList.toggle('open')
  else{compact=!compact;$('.frame').classList.toggle('compact',compact);try{localStorage.setItem('nx-compact',compact?'1':'0')}catch{}}
  return
 }
 if(key==='theme'){dark=!dark;theme();if(!dialog.open)el.innerHTML=icon(dark?'Sun':'Moon');try{localStorage.setItem('nx-theme',dark?'dark':'light')}catch{}return}
 if(key==='tab'){tab=id;search=filter='';render();return}
 if(key==='dismiss'){dismiss();return}
 if(key==='tour')return tour(+id)
 if(key==='search')return lookup()
 if(key==='quick')return quick()
 if(key==='profile')return openProfile()
 if(key==='csv')return download()
 if(key==='role'&&!online){user=team.find(u=>u.role===id);dismiss();navigate('overview');notify('มุมมอง '+roles[id]);return}
 if(key==='month')return modal('กระแสเงินสด · '+id,cashTable(list(cashflows(d)).filter(x=>x.date.startsWith(id))),'',null,true)
 if(key==='print'){
  $('#paper').innerHTML=$('.sheet').outerHTML
  const reopen=dialog.open;if(reopen)dialog.close()
  window.print()
  if(reopen)dialog.showModal()
  return
 }
 if(key==='customer')return customer(id)
 if(key==='client'){
  const c=id?client(id):{}
  return edit(id?'แก้ไขลูกค้า':'เพิ่มลูกค้า',fields(input('name','ชื่อลูกค้า / บริษัท',c.name,'text','required','full'),input('contact','ผู้ติดต่อ',c.contact,'text',''),input('phone','โทรศัพท์ / อีเมล',c.phone,'text',''),input('address','ที่อยู่',c.address,'text','','full')),'client',{id})
 }
 if(key==='company')return edit('ข้อมูลบริษัท',input('name','ชื่อบริษัท',d.company.name)+input('address','ที่อยู่',d.company.address,'text','')+input('phone','เบอร์ติดต่อ',d.company.phone,'text',''),'company')
 if(key==='newquote')return quoteForm(null,id)
 if(key==='quote')return quoteForm(id)
 if(key==='doc')return documentView(id)
 if(key==='addLine'){
  ensure(dialog.querySelectorAll('.boq').length<100,'สูงสุด 100 รายการ')
  $('#lines').insertAdjacentHTML('beforeend',boqLine());calc();$('#lines .boq:last-child input').focus();return
 }
 if(key==='removeLine'){
  ensure(dialog.querySelectorAll('.boq').length>1,'ต้องมีอย่างน้อยหนึ่งรายการ')
  el.closest('.boq').remove();calc();return
 }
 if(key==='submit')return confirmChange('ส่งอนุมัติ '+id,'เมื่อส่งแล้ว แก้ไขได้อีกครั้งเมื่อผู้ดูแลส่งกลับ',key,{id},'ส่งอนุมัติ')
 if(key==='review')return confirmChange('อนุมัติ '+id,'ให้ฝ่ายขายนำใบเสนอราคานี้ไปยืนยันกับลูกค้า',key,{id,ok:true},'อนุมัติ')
 if(['return','reject','lost'].includes(key))return edit('ระบุเหตุผล · '+id,input('reason','เหตุผล'),key==='return'?'review':key==='reject'?'order':'lost',{id,ok:false},'ยืนยัน')
 if(key==='openjob')return modal('เปิดโครงการจากใบเสนอราคา',`<div>${d.quotes.filter(x=>x.status==='approved').map(q=>choice('Handshake',q.title,q.id+' · '+money(q.amount),'convert:'+q.id)).join('')||empty('ยังไม่มีใบเสนอราคาที่รอลูกค้ายืนยัน')}</div>`,btn('ดูใบเสนอราคา','go:quotes','FileText'))
 if(key==='convert'){
  const q=get(d.quotes,id)
  return edit('ยืนยันสัญญา / เปิดโครงการ',note(q.id+' · '+q.title+' · '+money(q.amount))+(q.valid<day()?chip('เลยวันยืนราคา โปรดยืนยันราคากับลูกค้าอีกครั้ง','amber'):'')+fields(input('location','สถานที่ก่อสร้าง'),input('owner','ผู้ดูแล'),dateField('start','เริ่มงาน',day()),dateField('end','ส่งมอบ',day(90)),field('budget','งบต้นทุน (บาท)',round(q.amount*.8)))+`<label class="tagline"><input type="checkbox" required style="width:auto">ยืนยันว่าลูกค้าตกลงตามใบเสนอราคานี้แล้ว</label>`,key,{id},'เปิดโครงการ')
 }
 if(key==='plan'||key==='task'){
  const t=key==='task'?get(d.tasks,id):{},p=proj(t.pid||id)
  if(!can('plan')||p.closed)return modal(t.title,line('ผู้รับผิดชอบ',t.owner)+line('วันที่',dt(t.start)+' – '+dt(t.end))+bar(t.progress))
  return edit('แผนงาน · '+p.title,fields(input('title','ชื่องาน',t.title),input('owner','ผู้รับผิดชอบ',t.owner||p.owner),dateField('start','เริ่ม',t.start||p.start,p.start,p.end),dateField('end','สิ้นสุด',t.end||p.end,p.start,p.end),field('progress','ความคืบหน้างานย่อย (%)',t.progress||0,0,100))+note('อัปเดตความคืบหน้ารวมของโครงการที่รายงานหน้างาน'),'plan',{id:t.id,pid:p.id})
 }
 if(['diary','pr','cost','invoice'].includes(key))return jobForm(key,id)
 if(key==='order')return order(id)
 if(key==='approve')return confirmChange('อนุมัติใบขอซื้อ '+id,'ออกใบสั่งซื้อและกันงบจำนวน '+money(get(d.orders,id).amount),'order',{id,ok:true},'ออก PO')
 if(key==='receive'||key==='issue'){
  const o=get(d.orders,id),rem=round(o.qty-o.used)
  return edit(key==='receive'?'ตรวจรับวัสดุ':'เบิกวัสดุ',note(o.po+' · '+o.title+' · '+rem+' '+o.unit)+(key==='receive'?dateField('due','วันครบกำหนดจ่ายเจ้าหนี้',day(30),day())+line('ยอดตั้งเจ้าหนี้',money(o.amount)):fields(field('qty','จำนวนเบิก','',.01,rem),input('owner','ผู้เบิก'))),key,{id},key==='receive'?'รับครบและตั้งเจ้าหนี้':'ยืนยันเบิก')
 }
 if(['pay','receipt'].includes(key)){
  const x=get(key==='pay'?d.bills:d.invoices,id),max=pending(x)
  return edit((key==='pay'?'บันทึกจ่าย':'รับชำระ')+' · '+id,note(x.title+' · คงเหลือ '+money(max,true))+fields(field('amount','จำนวนเงิน (บาท)',max,.01,max),drop('method','วิธีชำระ',['โอนเงิน','เงินสด','เช็ค']),notes('','เลขที่อ้างอิง / หมายเหตุ')),key,{id},'ยืนยันบันทึก')
 }
 if(key==='close')return confirmChange('ปิดโครงการ','เมื่อปิดแล้วจะไม่สามารถเพิ่มงานและต้นทุนได้',key,{pid:id},'ยืนยันปิดงาน')
 if(key==='reset')return confirmChange('คืนค่าข้อมูลสาธิต','ลบรายการที่เพิ่มในเดโมเบราว์เซอร์นี้ทั้งหมด แล้วกลับไปใช้ชุดข้อมูลตัวอย่างเริ่มต้น',key,{},'คืนค่า')
 if(key==='logout'){await api('logout',{});user=null;d=null;team=[];dismiss();loginView();return}
 if(key==='password')return edit('เปลี่ยนรหัสผ่าน',input('current','รหัสผ่านเดิม','','password')+input('password','รหัสผ่านใหม่ อย่างน้อย 12 ตัวอักษร','','password','required minlength="12"'),key)
 if(key==='member'){
  const u=id?team.find(x=>x.login===id):{}
  return edit('สมาชิกทีม',fields(input('name','ชื่อ',u.name),input('login','ชื่อบัญชี',u.login,'text',id?'readonly':'required pattern="[A-Za-z0-9_]{3,32}"'),drop('role','บทบาท',Object.entries(roles),u.role||'op'),drop('disabled','สถานะ',[['0','เปิดใช้งาน'],['1','ระงับ']],u.disabled?'1':'0'))+input('password',id?'ตั้งรหัสผ่านใหม่ (เว้นว่างเพื่อคงเดิม)':'รหัสผ่าน 12 ตัวอักษรขึ้นไป','','password',(id?'':'required ')+'minlength="12"'),key,{create:!id})
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]')
 if(el){e.preventDefault();run(el.dataset.do,el).catch(err=>showError(err.message))}
})
document.addEventListener('change',e=>{
 const x=e.target
 if(x.id==='scope'){scope=x.value;filter=search='';render(true)}
 if(x.id==='range'){range=x.value;render(true)}
 if(x.id==='filter'){filter=x.value;render()}
})
document.addEventListener('input',e=>{
 if(e.target.closest('.boq'))calc()
 if(e.target.id==='find'&&!e.isComposing){const at=e.target.selectionStart;search=e.target.value;render();$('#find').focus({preventScroll:true});$('#find').setSelectionRange(at,at)}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')$('.frame')?.classList.remove('open')
 if(user&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!dialog.open)lookup()}
})
start()
