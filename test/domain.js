'use strict'
const {blank,apply,totals,day,seed}=require('../src/domain')
const admin={role:'admin',name:'Alice'},sales={role:'sale',name:'Ben'},op={role:'op',name:'Chai'},acc={role:'acc',name:'Dan'}
const d=blank()
function expect(x,msg){if(!x)throw Error(msg||'Assertion failed')}
function deny(user,cmd,obj){
 const before=JSON.stringify(d)
 let failed=false
 try{apply(d,user,cmd,obj)}catch{failed=true}
 expect(failed,'should reject '+cmd)
 expect(JSON.stringify(d)===before,'denied command changed data '+cmd)
}
const cid=apply(d,sales,'client',{name:'Customer'}).ref
const id=apply(d,sales,'quote',{title:'Build',cid,valid:day(14),lines:[{title:'Concrete',qty:4.5,unit:'m³',price:2000},{title:'Labor',qty:1,unit:'job',price:1000}]}).ref
expect(d.quotes[0].amount===10000)
apply(d,sales,'submit',{id})
deny(sales,'review',{id,ok:true})
deny(op,'convert',{id})
apply(d,admin,'review',{id,ok:true})
const contract={id,owner:'Owner',location:'BKK',start:day(),end:day(60),budget:8500}
const pid=apply(d,sales,'convert',contract).ref
deny(sales,'convert',contract)
const order=apply(d,op,'pr',{pid,title:'Steel',vendor:'Vendor',unit:'kg',price:2.55,qty:1000}).ref
deny(op,'order',{id:order,ok:true})
apply(d,admin,'order',{id:order,ok:true})
expect(totals(d,pid).commit===2550)
const bill=apply(d,op,'receive',{id:order,due:day(15)}).ref
deny(op,'receive',{id:order,due:day(15)})
expect(totals(d,pid).ap===2550&&totals(d,pid).commit===0&&totals(d,pid).balance===5950)
deny(op,'issue',{id:order,owner:'B',qty:1001})
apply(d,op,'issue',{id:order,owner:'B',qty:1000})
deny(op,'invoice',{pid,amount:5000,title:'test',due:day()})
const inv=apply(d,acc,'invoice',{pid,amount:10000,title:'Final',due:day()}).ref
deny(acc,'invoice',{pid,amount:1,title:'Excess',due:day()})
apply(d,acc,'receipt',{id:inv,method:'Cash',amount:5500.05})
expect(totals(d,pid).ar===4499.95)
deny(acc,'receipt',{id:inv,method:'Cash',amount:4500})
apply(d,acc,'receipt',{id:inv,method:'Cash',amount:4499.95})
apply(d,op,'diary',{pid,progress:100,people:12,title:'Finished'})
deny(op,'close',{pid})
apply(d,acc,'pay',{id:bill,amount:2550,method:'Transfer'})
apply(d,op,'close',{pid})
deny(op,'pr',{pid})
deny(admin,'reset',{})
expect(d.projects[0].closed&&totals(d,pid).ar===0&&totals(d,pid).ap===0)
const sample=seed()
expect(sample.projects.length===6&&sample.invoices.length===22&&sample.bills.length===23)
console.log('Domain workflows passed, including permissions, duplicates, stock, outstanding balances and closure.')
