/* Workshop: customers, work orders, parts stock, invoices and money reports. */
(()=>{
const num=v=>{const n=Number(v||0);return Number.isFinite(n)&&n>=0?n:0};
const STATUS={received:["پذیرش شده","warn"],in_progress:["در حال تعمیر","warn"],waiting_parts:["منتظر قطعه","bad"],ready:["آماده تحویل","ok"],delivered:["تحویل شده",""]};
let view="orders",openId="",showForm=false,filter="open";

const invoiceTotals=o=>SJWorkshopCore.calculate(o);
const total=o=>{const result=invoiceTotals(o);return result.valid?result.total:0};
const due=o=>{const result=invoiceTotals(o);return result.valid?result.due:0};
const customer=id=>data.customers.find(c=>c.id===id);
const vehicle=id=>data.vehicles.find(v=>v.id===id);
const vName=v=>v?[v.make,v.model,v.plate].filter(Boolean).join(" · "):"—";
const option=(value,text,selected)=>'<option value="'+esc(value)+'"'+(value===selected?" selected":"")+'>'+esc(text)+'</option>';
const field=(label,name,attrs="",wide=false)=>'<label'+(wide?' class="wide"':"")+'>'+label+'<input name="'+name+'" '+attrs+'></label>';
const actions=label=>'<div class="form-actions"><button class="primary" type="submit">'+label+'</button><button class="ghost" type="button" data-ws-act="cancel">لغو</button></div>';
const toolbar=(label)=>'<div class="form-actions" style="margin-bottom:12px"><button class="primary" type="button" data-ws-act="new">＋ '+label+'</button></div>';

function orderForm(){
 return '<form class="panel form-grid" data-ws-form="order"><label>مشتری<select name="customerId" required>'+option("","انتخاب مشتری")+data.customers.map(c=>option(c.id,c.name)).join("")+'</select></label><label>خودرو<select name="vehicleId" required>'+option("","انتخاب خودرو")+data.vehicles.map(v=>option(v.id,vName(v))).join("")+'</select></label>'+
  field("کیلومتر هنگام پذیرش","odometer",'type="number" min="0"')+field("مسئول تعمیر","mechanic",'maxlength="80"')+
  '<label class="wide">ایراد اعلام‌شده و وضعیت ظاهری<textarea name="symptoms" rows="3" maxlength="2000" required></textarea></label>'+actions("ثبت پذیرش")+'</form>';
}
function ordersView(){
 const rows=data.orders.filter(o=>filter==="all"||o.status!=="delivered"||due(o)>0).slice().sort((a,b)=>num(b.number)-num(a.number));
 return toolbar("پذیرش خودرو")+(showForm?orderForm():"")+
  '<div class="chips"><button class="chip'+(filter==="open"?" active":"")+'" data-ws-act="filter" data-id="open">باز یا تسویه‌نشده</button><button class="chip'+(filter==="all"?" active":"")+'" data-ws-act="filter" data-id="all">همه</button></div><div class="stack">'+
  (rows.length?rows.map(orderCard).join(""):empty("دستورکاری نیست. ابتدا مشتری و خودرو را ثبت کن، سپس پذیرش بزن."))+'</div>';
}
function orderCard(o){
 const s=STATUS[o.status]||STATUS.received,c=customer(o.customerId);
 let html='<article class="item"><div class="item-head"><h3>#'+esc(o.number)+' · '+esc(c?c.name:"مشتری حذف‌شده")+'</h3><span class="badge '+s[1]+'">'+s[0]+'</span></div><p><bdi>'+esc(vName(vehicle(o.vehicleId)))+'</bdi> · <bdi>'+esc(fmtDate(o.date))+'</bdi></p><p>'+esc(o.symptoms)+'</p><p>جمع: '+money(total(o))+' · مانده: '+money(due(o))+'</p><div class="chips"><button class="ghost" data-ws-act="open" data-id="'+esc(o.id)+'">'+(openId===o.id?"بستن":"جزئیات")+'</button><button class="ghost" data-ws-act="invoice" data-id="'+esc(o.id)+'">فاکتور</button></div>';
 if(openId===o.id){
  html+='<div class="table-wrap"><table><tr><th>شرح</th><th>تعداد</th><th>فی</th><th>مبلغ</th><th></th></tr>'+(o.lines||[]).map((l,i)=>'<tr><td>'+esc(l.title)+'</td><td>'+money(l.qty)+'</td><td>'+money(l.price)+'</td><td>'+money(num(l.qty)*num(l.price))+'</td><td><button class="danger" data-ws-act="del-line" data-id="'+esc(o.id)+'" data-line="'+i+'">×</button></td></tr>').join("")+'</table></div>'+
   '<form class="form-grid" data-ws-form="line" data-id="'+esc(o.id)+'"><label class="wide">قطعه از انبار (برای اجرت خالی بگذار)<select name="partId">'+option("","اجرت / خدمت")+data.parts.map(p=>option(p.id,p.name+" (موجودی "+p.stock+")")).join("")+'</select></label>'+field("شرح (برای اجرت)","title",'maxlength="120"')+field("تعداد","qty",'type="number" min="0.1" step="0.1" value="1" required')+field("مبلغ واحد (خالی = قیمت انبار)","price",'type="number" min="0"')+'<div class="form-actions"><button class="ghost" type="submit">افزودن ردیف</button></div></form>'+
   '<form class="form-grid" data-ws-form="money" data-id="'+esc(o.id)+'"><label>وضعیت<select name="status">'+Object.entries(STATUS).map(([k,v])=>option(k,v[0],o.status)).join("")+'</select></label>'+field("تخفیف","discount",'type="number" min="0" value="'+num(o.discount)+'"')+field("مبلغ دریافت‌شده","paid",'type="number" min="0" value="'+num(o.paid)+'"')+'<div class="form-actions"><button class="primary" type="submit">ذخیره وضعیت</button></div></form>';
 }
 return html+'</article>';
}
function customersView(){
 return toolbar("مشتری جدید")+(showForm?'<form class="panel form-grid" data-ws-form="customer">'+field("نام","name",'required maxlength="80"')+field("تلفن","phone",'type="tel" maxlength="20"')+field("یادداشت","notes",'maxlength="300"',true)+actions("ذخیره مشتری")+'</form>':"")+
  '<div class="cards">'+(data.customers.length?data.customers.map(c=>{
   const orders=data.orders.filter(o=>o.customerId===c.id);
   return '<article class="item"><div class="item-head"><h3>'+esc(c.name)+'</h3><button class="danger" data-ws-act="del-customer" data-id="'+esc(c.id)+'">حذف</button></div><p>'+esc(c.phone||"بدون تلفن")+'</p><p>خودرو: '+esc(data.vehicles.filter(v=>v.customerId===c.id).map(vName).join("، ")||"—")+'</p><p>مراجعه: '+money(orders.length)+' · بدهی: '+money(orders.reduce((a,o)=>a+due(o),0))+'</p>'+(c.notes?'<p>'+esc(c.notes)+'</p>':"")+'</article>';
  }).join(""):empty("مشتری ثبت نشده است."))+'</div>';
}
function partsView(){
 return toolbar("قطعه جدید")+(showForm?'<form class="panel form-grid" data-ws-form="part">'+field("نام قطعه","name",'required maxlength="100"')+field("کد / شماره فنی","code",'maxlength="60"')+field("موجودی","stock",'type="number" min="0" step="0.1" required')+field("حداقل موجودی","min",'type="number" min="0" step="0.1" value="1"')+field("قیمت خرید","buy",'type="number" min="0"')+field("قیمت فروش","sell",'type="number" min="0" required')+actions("ذخیره قطعه")+'</form>':"")+
  '<div class="cards">'+(data.parts.length?data.parts.map(p=>'<article class="item"><div class="item-head"><h3>'+esc(p.name)+'</h3><button class="danger" data-ws-act="del-part" data-id="'+esc(p.id)+'">حذف</button></div><p>'+esc(p.code||"بدون کد")+' · فروش: '+money(p.sell)+'</p><p><span class="badge '+(num(p.stock)<=num(p.min)?"bad":"ok")+'">موجودی '+money(p.stock)+'</span></p><div class="chips"><button class="ghost" data-ws-act="stock" data-id="'+esc(p.id)+'" data-delta="1">＋۱</button><button class="ghost" data-ws-act="stock" data-id="'+esc(p.id)+'" data-delta="-1">−۱</button></div></article>').join(""):empty("قطعه‌ای در انبار ثبت نشده است."))+'</div>';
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
 return '<div class="metrics"><article class="metric"><span>فروش کل</span><strong>'+money(sum(total))+'</strong></article><article class="metric"><span>دریافتی</span><strong>'+money(sum(o=>num(o.paid)))+'</strong></article><article class="metric"><span>مطالبات</span><strong>'+money(sum(due))+'</strong></article><article class="metric"><span>دستورکار باز</span><strong>'+money(data.orders.filter(o=>o.status!=="delivered").length)+'</strong></article></div><div class="panel table-wrap"><table><tr><th>ماه</th><th>تعداد</th><th>فروش</th><th>دریافتی</th><th>سود ناخالص</th></tr>'+[...months].reverse().map(([k,m])=>'<tr><td>'+esc(k)+'</td><td>'+money(m.count)+'</td><td>'+money(m.sales)+'</td><td>'+money(m.paid)+'</td><td>'+money(m.sales-m.cost)+'</td></tr>').join("")+'</table><p class="muted">سود ناخالص = فروش منهای قیمت خرید قطعات مصرفی.</p></div>';
}
function render(){
 document.querySelectorAll("#wsTabs [data-ws]").forEach(b=>b.classList.toggle("active",b.dataset.ws===view));
 $("wsBody").innerHTML={orders:ordersView,customers:customersView,parts:partsView,reports:reportsView}[view]();
}

function invoice(o){
 const c=customer(o.customerId)||{},v=vehicle(o.vehicleId);
 const box=document.createElement("div");box.className="invoice";
 box.innerHTML='<div class="invoice-sheet"><h2>SJ Maintenance · فاکتور #'+esc(o.number)+'</h2><p>تاریخ: '+esc(fmtDate(o.date))+'<br>مشتری: '+esc(c.name||"—")+' · '+esc(c.phone||"")+'<br>خودرو: '+esc(vName(v))+' · کیلومتر: '+money(o.odometer)+'</p><table><tr><th>شرح</th><th>تعداد</th><th>فی</th><th>مبلغ</th></tr>'+(o.lines||[]).map(l=>'<tr><td>'+esc(l.title)+'</td><td>'+money(l.qty)+'</td><td>'+money(l.price)+'</td><td>'+money(num(l.qty)*num(l.price))+'</td></tr>').join("")+'</table><p>تخفیف: '+money(o.discount)+'<br><b>قابل پرداخت: '+money(total(o))+'</b><br>دریافت‌شده: '+money(o.paid)+' · مانده: '+money(due(o))+'</p><div class="form-actions no-print"><button class="ghost" data-inv="print">چاپ / ذخیره PDF</button><button class="ghost" data-inv="close">بستن</button></div></div>';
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
  const o=data.orders.find(x=>x.id===id),index=Number(b.dataset.line);
  if(!o||!Array.isArray(o.lines)||!Number.isInteger(index)||index<0||index>=o.lines.length)return;
  const line=o.lines.splice(index,1)[0];
  if(line&&line.partId)adjustStock(line.partId,num(line.qty));commit();
 }
 else if(act==="stock"){adjustStock(id,Number(b.dataset.delta));commit()}
 else if(act==="del-part"&&confirm("این قطعه از انبار حذف شود؟")){data.parts=data.parts.filter(x=>x.id!==id);commit()}
 else if(act==="del-customer"){
  if(data.orders.some(o=>o.customerId===id)){alert("این مشتری سابقه دستورکار دارد و برای حفظ حساب‌ها حذف نمی‌شود.");return}
  if(confirm("مشتری حذف شود؟")){data.customers=data.customers.filter(x=>x.id!==id);data.vehicles.forEach(v=>{if(v.customerId===id)v.customerId=""});commit()}
 }
});
$("wsBody").addEventListener("submit",e=>{
 e.preventDefault();const form=e.target,f=new FormData(form),kind=form.dataset.wsForm,get=k=>String(f.get(k)||"").trim();
 if(kind==="customer")data.customers.push({id:uid(),name:get("name"),phone:get("phone"),notes:get("notes")});
 else if(kind==="part")data.parts.push({id:uid(),name:get("name"),code:get("code"),stock:num(get("stock")),min:num(get("min")),buy:num(get("buy")),sell:num(get("sell"))});
 else if(kind==="order"){
  const checked=SJWorkshopCore.validateOrder({customerId:get("customerId"),vehicleId:get("vehicleId"),odometer:get("odometer")},data.customers,data.vehicles);
  if(!checked.valid){alert(checked.reason==="vehicle-owned-by-another-customer"?"این خودرو قبلاً به مشتری دیگری متصل است. ابتدا مالکیت خودرو را بررسی کن.":"اطلاعات مشتری، خودرو یا کیلومتر معتبر نیست.");return}
  const v=checked.vehicle;if(!v.customerId)v.customerId=checked.customer.id;
  const number=data.orders.reduce((a,o)=>Math.max(a,num(o.number)),1000)+1;
  const id=uid();openId=id;
  data.orders.push({id,number,customerId:get("customerId"),vehicleId:get("vehicleId"),date:SJUI.today(),odometer:checked.odometer===null?"":checked.odometer,mechanic:get("mechanic"),symptoms:get("symptoms"),status:"received",lines:[],discount:0,paid:0});
 }else{
  const o=data.orders.find(x=>x.id===form.dataset.id);if(!o)return;
  if(kind==="money"){
   const checked=SJWorkshopCore.validateMoneyUpdate(o,get("discount"),get("paid"));
   if(!checked.valid){alert(checked.reason==="discount-exceeds-subtotal"?"تخفیف نمی‌تواند از مبلغ فاکتور بیشتر باشد.":checked.reason==="payment-exceeds-total"?"مبلغ دریافتی نمی‌تواند از مبلغ قابل پرداخت بیشتر باشد.":"مقادیر مالی معتبر نیستند.");return}
   o.status=STATUS[get("status")]?get("status"):o.status;o.discount=checked.discount;o.paid=checked.paid;
  }else{
   const part=data.parts.find(p=>p.id===get("partId"))||null;
   const rawPrice=get("price")===""?(part?part.sell:0):get("price");
   const checked=SJWorkshopCore.validateLine({title:get("title"),qty:get("qty"),price:rawPrice},part,o);
   if(!checked.valid){alert(checked.reason==="insufficient-stock"?"موجودی انبار کافی نیست.":checked.reason==="missing-title"?"شرح ردیف را بنویس.":"تعداد، قیمت یا اطلاعات قطعه معتبر نیست.");return}
   o.lines.push({partId:part?part.id:"",title:checked.title,qty:checked.qty,price:checked.price,cost:checked.cost});
   if(part)adjustStock(part.id,-checked.qty);
  }
 }
 const keep=openId;showForm=false;openId=keep;commit();
});
document.addEventListener("sj:render",render);
window.SJWorkshop={total,due};
render();
})();
