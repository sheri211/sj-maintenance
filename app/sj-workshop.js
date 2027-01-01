/* Workshop: customers, work orders, parts stock, invoices and money reports. */
(()=>{
const num=v=>Math.max(0,Number(v||0));
const tx=(fa,en)=>language==="fa"?fa:en;
const STATUS={
 received:["پذیرش شده","Received","warn"],
 in_progress:["در حال تعمیر","In progress","warn"],
 waiting_parts:["منتظر قطعه","Waiting for parts","bad"],
 ready:["آماده تحویل","Ready for pickup","ok"],
 delivered:["تحویل شده","Delivered",""]
};
let view="orders",openId="",showForm=false,filter="open";

const total=o=>Math.max(0,(o.lines||[]).reduce((a,l)=>a+num(l.qty)*num(l.price),0)-num(o.discount));
const due=o=>Math.max(0,total(o)-num(o.paid));
const customer=id=>data.customers.find(c=>c.id===id);
const vehicle=id=>data.vehicles.find(v=>v.id===id);
const vName=v=>v?[v.make,v.model,v.plate].filter(Boolean).join(" · "):"—";
const option=(value,text,selected)=>'<option value="'+esc(value)+'"'+(value===selected?" selected":"")+'>'+esc(text)+'</option>';
const field=(label,name,attrs="",wide=false)=>'<label'+(wide?' class="wide"':"")+'>'+label+'<input name="'+name+'" '+attrs+'></label>';
const actions=label=>'<div class="form-actions"><button class="primary" type="submit">'+label+'</button><button class="ghost" type="button" data-ws-act="cancel">'+tx("لغو","Cancel")+'</button></div>';
const toolbar=label=>'<div class="form-actions" style="margin-bottom:12px"><button class="primary" type="button" data-ws-act="new">＋ '+label+'</button></div>';

function orderForm(){
 return '<form class="panel form-grid" data-ws-form="order"><label>'+tx("مشتری","Customer")+'<select name="customerId" required>'+option("",tx("انتخاب مشتری","Select customer"))+data.customers.map(c=>option(c.id,c.name)).join("")+'</select></label><label>'+tx("خودرو","Vehicle")+'<select name="vehicleId" required>'+option("",tx("انتخاب خودرو","Select vehicle"))+data.vehicles.map(v=>option(v.id,vName(v))).join("")+'</select></label>'+
  field(tx("کیلومتر هنگام پذیرش","Odometer at intake"),"odometer",'type="number" min="0"')+field(tx("مسئول تعمیر","Assigned mechanic"),"mechanic",'maxlength="80"')+
  '<label class="wide">'+tx("ایراد اعلام‌شده و وضعیت ظاهری","Reported issue and visual condition")+'<textarea name="symptoms" rows="3" maxlength="2000" required></textarea></label>'+actions(tx("ثبت پذیرش","Create work order"))+'</form>';
}
function ordersView(){
 const rows=data.orders.filter(o=>filter==="all"||o.status!=="delivered"||due(o)>0).slice().sort((a,b)=>num(b.number)-num(a.number));
 return toolbar(tx("پذیرش خودرو","New work order"))+(showForm?orderForm():"")+
  '<div class="chips"><button class="chip'+(filter==="open"?" active":"")+'" data-ws-act="filter" data-id="open">'+tx("باز یا تسویه‌نشده","Open or unpaid")+'</button><button class="chip'+(filter==="all"?" active":"")+'" data-ws-act="filter" data-id="all">'+tx("همه","All")+'</button></div><div class="stack">'+
  (rows.length?rows.map(orderCard).join(""):empty(tx("دستورکاری نیست. ابتدا مشتری و خودرو را ثبت کن، سپس پذیرش بزن.","No work orders yet. Add a customer and vehicle, then create a work order.")))+'</div>';
}
function orderCard(o){
 const s=STATUS[o.status]||STATUS.received,c=customer(o.customerId);
 let html='<article class="item"><div class="item-head"><h3>#'+esc(o.number)+' · '+esc(c?c.name:tx("مشتری حذف‌شده","Deleted customer"))+'</h3><span class="badge '+s[2]+'">'+tx(s[0],s[1])+'</span></div><p><bdi>'+esc(vName(vehicle(o.vehicleId)))+'</bdi> · <bdi>'+esc(fmtDate(o.date))+'</bdi></p><p>'+esc(o.symptoms)+'</p><p>'+tx("جمع:","Total:")+' '+money(total(o))+' · '+tx("مانده:","Balance:")+' '+money(due(o))+'</p><div class="chips"><button class="ghost" data-ws-act="open" data-id="'+esc(o.id)+'">'+(openId===o.id?tx("بستن","Close"):tx("جزئیات","Details"))+'</button><button class="ghost" data-ws-act="invoice" data-id="'+esc(o.id)+'">'+tx("فاکتور","Invoice")+'</button></div>';
 if(openId===o.id){
  html+='<div class="table-wrap"><table><tr><th>'+tx("شرح","Description")+'</th><th>'+tx("تعداد","Qty")+'</th><th>'+tx("فی","Unit price")+'</th><th>'+tx("مبلغ","Amount")+'</th><th></th></tr>'+(o.lines||[]).map((l,i)=>'<tr><td>'+esc(l.title)+'</td><td>'+money(l.qty)+'</td><td>'+money(l.price)+'</td><td>'+money(num(l.qty)*num(l.price))+'</td><td><button class="danger" data-ws-act="del-line" data-id="'+esc(o.id)+'" data-line="'+i+'">×</button></td></tr>').join("")+'</table></div>'+
   '<form class="form-grid" data-ws-form="line" data-id="'+esc(o.id)+'"><label class="wide">'+tx("قطعه از انبار (برای اجرت خالی بگذار)","Inventory part (leave blank for labor/service)")+'<select name="partId">'+option("",tx("اجرت / خدمت","Labor / service"))+data.parts.map(p=>option(p.id,p.name+" ("+tx("موجودی ","stock ")+p.stock+")")).join("")+'</select></label>'+field(tx("شرح (برای اجرت)","Description (for labor/service)"),"title",'maxlength="120"')+field(tx("تعداد","Quantity"),"qty",'type="number" min="0.1" step="0.1" value="1" required')+field(tx("مبلغ واحد (خالی = قیمت انبار)","Unit price (blank = inventory price)"),"price",'type="number" min="0"')+'<div class="form-actions"><button class="ghost" type="submit">'+tx("افزودن ردیف","Add line")+'</button></div></form>'+
   '<form class="form-grid" data-ws-form="money" data-id="'+esc(o.id)+'"><label>'+tx("وضعیت","Status")+'<select name="status">'+Object.entries(STATUS).map(([k,v])=>option(k,tx(v[0],v[1]),o.status)).join("")+'</select></label>'+field(tx("تخفیف","Discount"),"discount",'type="number" min="0" value="'+num(o.discount)+'"')+field(tx("مبلغ دریافت‌شده","Amount paid"),"paid",'type="number" min="0" value="'+num(o.paid)+'"')+'<div class="form-actions"><button class="primary" type="submit">'+tx("ذخیره وضعیت","Save status")+'</button></div></form>';
 }
 return html+'</article>';
}
function customersView(){
 return toolbar(tx("مشتری جدید","New customer"))+(showForm?'<form class="panel form-grid" data-ws-form="customer">'+field(tx("نام","Name"),"name",'required maxlength="80"')+field(tx("تلفن","Phone"),"phone",'type="tel" maxlength="20"')+field(tx("یادداشت","Notes"),"notes",'maxlength="300"',true)+actions(tx("ذخیره مشتری","Save customer"))+'</form>':"")+
  '<div class="cards">'+(data.customers.length?data.customers.map(c=>{
   const orders=data.orders.filter(o=>o.customerId===c.id);
   return '<article class="item"><div class="item-head"><h3>'+esc(c.name)+'</h3><button class="danger" data-ws-act="del-customer" data-id="'+esc(c.id)+'">'+tx("حذف","Delete")+'</button></div><p>'+esc(c.phone||tx("بدون تلفن","No phone"))+'</p><p>'+tx("خودرو:","Vehicles:")+' '+esc(data.vehicles.filter(v=>v.customerId===c.id).map(vName).join("، ")||"—")+'</p><p>'+tx("مراجعه:","Visits:")+' '+money(orders.length)+' · '+tx("بدهی:","Outstanding:")+' '+money(orders.reduce((a,o)=>a+due(o),0))+'</p>'+(c.notes?'<p>'+esc(c.notes)+'</p>':"")+'</article>';
  }).join(""):empty(tx("مشتری ثبت نشده است.","No customers recorded yet.")))+'</div>';
}
function partsView(){
 return toolbar(tx("قطعه جدید","New part"))+(showForm?'<form class="panel form-grid" data-ws-form="part">'+field(tx("نام قطعه","Part name"),"name",'required maxlength="100"')+field(tx("کد / شماره فنی","Part code / number"),"code",'maxlength="60"')+field(tx("موجودی","Stock quantity"),"stock",'type="number" min="0" step="0.1" required')+field(tx("حداقل موجودی","Minimum stock"),"min",'type="number" min="0" step="0.1" value="1"')+field(tx("قیمت خرید","Purchase price"),"buy",'type="number" min="0"')+field(tx("قیمت فروش","Sale price"),"sell",'type="number" min="0" required')+actions(tx("ذخیره قطعه","Save part"))+'</form>':"")+
  '<div class="cards">'+(data.parts.length?data.parts.map(p=>'<article class="item"><div class="item-head"><h3>'+esc(p.name)+'</h3><button class="danger" data-ws-act="del-part" data-id="'+esc(p.id)+'">'+tx("حذف","Delete")+'</button></div><p>'+esc(p.code||tx("بدون کد","No code"))+' · '+tx("فروش:","Sale price:")+' '+money(p.sell)+'</p><p><span class="badge '+(num(p.stock)<=num(p.min)?"bad":"ok")+'">'+tx("موجودی ","Stock ")+money(p.stock)+'</span></p><div class="chips"><button class="ghost" data-ws-act="stock" data-id="'+esc(p.id)+'" data-delta="1">＋1</button><button class="ghost" data-ws-act="stock" data-id="'+esc(p.id)+'" data-delta="-1">−1</button></div></article>').join(""):empty(tx("قطعه‌ای در انبار ثبت نشده است.","No inventory items recorded yet.")))+'</div>';
}
function reportsView(){
 const months=new Map();
 for(const o of data.orders){
  const key=!o.date?"—":language==="fa"?fmtDate(o.date).replace(/^[۰-۹0-9]+\s/,""):o.date.slice(0,7);
  const m=months.get(key)||{count:0,sales:0,paid:0,cost:0};
  m.count++;m.sales+=total(o);m.paid+=num(o.paid);
  m.cost+=(o.lines||[]).reduce((a,l)=>a+num(l.qty)*num(l.cost),0);
  months.set(key,m);
 }
 const sum=f=>data.orders.reduce((a,o)=>a+f(o),0);
 return '<div class="metrics"><article class="metric"><span>'+tx("فروش کل","Total sales")+'</span><strong>'+money(sum(total))+'</strong></article><article class="metric"><span>'+tx("دریافتی","Payments received")+'</span><strong>'+money(sum(o=>num(o.paid)))+'</strong></article><article class="metric"><span>'+tx("مطالبات","Outstanding balance")+'</span><strong>'+money(sum(due))+'</strong></article><article class="metric"><span>'+tx("دستورکار باز","Open work orders")+'</span><strong>'+money(data.orders.filter(o=>o.status!=="delivered").length)+'</strong></article></div><div class="panel table-wrap"><table><tr><th>'+tx("ماه","Month")+'</th><th>'+tx("تعداد","Count")+'</th><th>'+tx("فروش","Sales")+'</th><th>'+tx("دریافتی","Payments received")+'</th><th>'+tx("سود ناخالص","Gross profit")+'</th></tr>'+[...months].reverse().map(([k,m])=>'<tr><td>'+esc(k)+'</td><td>'+money(m.count)+'</td><td>'+money(m.sales)+'</td><td>'+money(m.paid)+'</td><td>'+money(m.sales-m.cost)+'</td></tr>').join("")+'</table><p class="muted">'+tx("سود ناخالص = فروش منهای قیمت خرید قطعات مصرفی.","Gross profit = sales minus the purchase cost of used parts.")+'</p></div>';
}
function render(){
 const tabs={
  orders:tx("دستورکارها","Work orders"),
  customers:tx("مشتریان","Customers"),
  parts:tx("انبار قطعات","Parts inventory"),
  reports:tx("گزارش مالی","Financial reports")
 };
 document.querySelectorAll("#wsTabs [data-ws]").forEach(b=>{
  b.classList.toggle("active",b.dataset.ws===view);
  b.textContent=tabs[b.dataset.ws]||b.textContent;
 });
 const heading=$("wsTabs").previousElementSibling?.querySelector("h2");
 if(heading)heading.textContent=tx("مدیریت تعمیرگاه","Workshop management");
 $("wsBody").innerHTML={orders:ordersView,customers:customersView,parts:partsView,reports:reportsView}[view]();
}

function invoice(o){
 const c=customer(o.customerId)||{},v=vehicle(o.vehicleId);
 const box=document.createElement("div");box.className="invoice";
 box.innerHTML='<div class="invoice-sheet"><h2>SJ Maintenance · '+tx("فاکتور","Invoice")+' #'+esc(o.number)+'</h2><p>'+tx("تاریخ:","Date:")+' '+esc(fmtDate(o.date))+'<br>'+tx("مشتری:","Customer:")+' '+esc(c.name||"—")+' · '+esc(c.phone||"")+'<br>'+tx("خودرو:","Vehicle:")+' '+esc(vName(v))+' · '+tx("کیلومتر:","Odometer:")+' '+money(o.odometer)+'</p><table><tr><th>'+tx("شرح","Description")+'</th><th>'+tx("تعداد","Qty")+'</th><th>'+tx("فی","Unit price")+'</th><th>'+tx("مبلغ","Amount")+'</th></tr>'+(o.lines||[]).map(l=>'<tr><td>'+esc(l.title)+'</td><td>'+money(l.qty)+'</td><td>'+money(l.price)+'</td><td>'+money(num(l.qty)*num(l.price))+'</td></tr>').join("")+'</table><p>'+tx("تخفیف:","Discount:")+' '+money(o.discount)+'<br><b>'+tx("قابل پرداخت:","Total due:")+' '+money(total(o))+'</b><br>'+tx("دریافت‌شده:","Paid:")+' '+money(o.paid)+' · '+tx("مانده:","Balance:")+' '+money(due(o))+'</p><div class="form-actions no-print"><button class="ghost" data-inv="print">'+tx("چاپ / ذخیره PDF","Print / Save PDF")+'</button><button class="ghost" data-inv="close">'+tx("بستن","Close")+'</button></div></div>';
 box.onclick=e=>{
  const act=e.target.dataset.inv;
  if(act==="close")box.remove();
  if(act==="print"){if(window.SJBridge&&SJBridge.printPage)SJBridge.printPage("SJ-invoice-"+o.number);else window.print()}
 };
 document.body.append(box);
}

function commit(){const ok=save();if(!ok)render();return ok}
function adjustStock(partId,delta){const p=data.parts.find(x=>x.id===partId);if(p)p.stock=Math.round(Math.max(0,num(p.stock)+delta)*100)/100}

$("wsTabs").onclick=e=>{const b=e.target.closest("[data-ws]");if(!b)return;view=b.dataset.ws;showForm=false;openId="";render()};
$("wsBody").addEventListener("click",e=>{
 const b=e.target.closest("[data-ws-act]");if(!b)return;
 const {wsAct:act,id}=b.dataset;
 if(act==="new"){showForm=true;render()}
 else if(act==="cancel"){showForm=false;render()}
 else if(act==="filter"){filter=id;render()}
 else if(act==="open"){openId=openId===id?"":id;render()}
 else if(act==="invoice"){invoice(data.orders.find(o=>o.id===id))}
 else if(act==="del-line"){
  const o=data.orders.find(x=>x.id===id),line=o.lines.splice(Number(b.dataset.line),1)[0];
  if(line&&line.partId)adjustStock(line.partId,num(line.qty));commit();
 }
 else if(act==="stock"){adjustStock(id,Number(b.dataset.delta));commit()}
 else if(act==="del-part"&&confirm(tx("این قطعه از انبار حذف شود؟","Delete this inventory item?"))){data.parts=data.parts.filter(x=>x.id!==id);commit()}
 else if(act==="del-customer"){
  if(data.orders.some(o=>o.customerId===id)){alert(tx("این مشتری سابقه دستورکار دارد و برای حفظ حساب‌ها حذف نمی‌شود.","This customer has work-order history and cannot be deleted because it is linked to financial records."));return}
  if(confirm(tx("مشتری حذف شود؟","Delete this customer?"))){data.customers=data.customers.filter(x=>x.id!==id);data.vehicles.forEach(v=>{if(v.customerId===id)v.customerId="";});commit()}
 }
});
$("wsBody").addEventListener("submit",e=>{
 e.preventDefault();const form=e.target,f=new FormData(form),kind=form.dataset.wsForm,get=k=>String(f.get(k)||"").trim();
 if(kind==="customer")data.customers.push({id:uid(),name:get("name"),phone:get("phone"),notes:get("notes")});
 else if(kind==="part")data.parts.push({id:uid(),name:get("name"),code:get("code"),stock:num(get("stock")),min:num(get("min")),buy:num(get("buy")),sell:num(get("sell"))});
 else if(kind==="order"){
  const v=vehicle(get("vehicleId"));if(v)v.customerId=get("customerId");
  const number=data.orders.reduce((a,o)=>Math.max(a,num(o.number)),1000)+1;
  const id=uid();openId=id;
  data.orders.push({id,number,customerId:get("customerId"),vehicleId:get("vehicleId"),date:SJUI.today(),odometer:get("odometer"),mechanic:get("mechanic"),symptoms:get("symptoms"),status:"received",lines:[],discount:0,paid:0});
 }else{
  const o=data.orders.find(x=>x.id===form.dataset.id);if(!o)return;
  if(kind==="money"){o.status=STATUS[get("status")]?get("status"):o.status;o.discount=num(get("discount"));o.paid=num(get("paid"))}
  else{
   const part=data.parts.find(p=>p.id===get("partId")),qty=num(get("qty"))||1;
   if(part&&qty>num(part.stock)){alert(tx("موجودی انبار کافی نیست.","There is not enough stock for this quantity."));return}
   const title=get("title")||(part?part.name:"");
   if(!title){alert(tx("شرح ردیف را بنویس.","Enter a description for this line item."));return}
   o.lines.push({partId:part?part.id:"",title,qty,price:get("price")!==""?num(get("price")):num(part&&part.sell),cost:num(part&&part.buy)});
   if(part)adjustStock(part.id,-qty);
  }
 }
 const keep=openId;showForm=false;openId=keep;commit();
});
document.addEventListener("sj:render",render);
window.SJWorkshop={total,due};
render();
})();