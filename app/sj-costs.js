/* Offline ownership ledger. User-entered amounts only; workshop invoices stay separate. */
(function(root){
"use strict";
const CATEGORIES=Object.freeze(["insurance","tax","toll","tires","parts","parking","other"]);
const CATEGORY_FA={insurance:"بیمه",tax:"مالیات و عوارض",toll:"عوارض جاده‌ای",tires:"لاستیک",parts:"قطعات مصرفی",parking:"پارکینگ",other:"متفرقه"};
const CATEGORY_EN={insurance:"Insurance",tax:"Tax & duties",toll:"Road tolls",tires:"Tires",parts:"Consumables",parking:"Parking",other:"Other"};
const amount=v=>{const n=Number(v);return Number.isFinite(n)&&n>0?n:0};
const dateOK=v=>{if(typeof v!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00.000Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v};
const inRange=(date,from,to)=>dateOK(date)&&(!from||date>=from)&&(!to||date<=to);
function validExpense(x,vehicleIds){
return Boolean(x&&typeof x==="object"&&!Array.isArray(x)&&typeof x.id==="string"&&x.id.length>0&&vehicleIds.has(x.vehicleId)&&dateOK(x.date)&&CATEGORIES.includes(x.category)&&typeof x.title==="string"&&x.title.trim().length>0&&x.title.length<=160&&amount(x.amount)>0&&(x.odometer===""||x.odometer===null||x.odometer===undefined||(Number.isFinite(Number(x.odometer))&&Number(x.odometer)>=0)));
}
function orderTotal(o){return Math.max(0,(Array.isArray(o.lines)?o.lines:[]).reduce((s,l)=>s+amount(l.qty)*amount(l.price),0)-amount(o.discount))}
function build(source,filters){
const d=source||{},f=filters||{};
if(f.from&&!dateOK(f.from))throw Error("تاریخ شروع معتبر نیست.");
if(f.to&&!dateOK(f.to))throw Error("تاریخ پایان معتبر نیست.");
if(f.from&&f.to&&f.from>f.to)throw Error("تاریخ شروع نباید بعد از تاریخ پایان باشد.");
const vehicleId=f.vehicleId||"",belongs=r=>(!vehicleId||r.vehicleId===vehicleId)&&inRange(r.date,f.from,f.to);
const services=(Array.isArray(d.services)?d.services:[]).filter(belongs).map(r=>({date:r.date,vehicleId:r.vehicleId,category:"service",title:String(r.type||"سرویس"),amount:amount(r.cost),odometer:amount(r.odometer)}));
const fuel=(Array.isArray(d.fuel)?d.fuel:[]).filter(belongs).map(r=>({date:r.date,vehicleId:r.vehicleId,category:"fuel",title:"سوخت‌گیری",amount:amount(r.cost),odometer:amount(r.odometer)}));
const ids=new Set((Array.isArray(d.vehicles)?d.vehicles:[]).map(v=>v.id));
const ownership=(Array.isArray(d.ownershipExpenses)?d.ownershipExpenses:[]).filter(x=>validExpense(x,ids)&&belongs(x)).map(x=>({date:x.date,vehicleId:x.vehicleId,category:x.category,title:x.title.trim(),amount:amount(x.amount),odometer:amount(x.odometer)}));
const expenses=[...services,...fuel,...ownership].sort((a,b)=>a.date.localeCompare(b.date)||a.category.localeCompare(b.category));
const totals={service:services.reduce((s,x)=>s+x.amount,0),fuel:fuel.reduce((s,x)=>s+x.amount,0),ownership:ownership.reduce((s,x)=>s+x.amount,0)};
const categoryTotals={};for(const x of ownership)categoryTotals[x.category]=(categoryTotals[x.category]||0)+x.amount;
const readings=[];
for(const key of ["services","fuel","inspections","ownershipExpenses"])for(const r of Array.isArray(d[key])?d[key]:[])if((!vehicleId||r.vehicleId===vehicleId)&&inRange(r.date,f.from,f.to)&&Number.isFinite(Number(r.odometer))&&Number(r.odometer)>0)readings.push({date:r.date,odometer:Number(r.odometer)});
readings.sort((a,b)=>a.date.localeCompare(b.date)||a.odometer-b.odometer);
let distanceKm=null;
if(readings.length>=2){let monotonic=true;for(let i=1;i<readings.length;i++)if(readings[i].odometer<readings[i-1].odometer)monotonic=false;if(monotonic&&readings.at(-1).odometer>readings[0].odometer)distanceKm=readings.at(-1).odometer-readings[0].odometer}
const total=totals.service+totals.fuel+totals.ownership;
const months=new Map();for(const x of expenses){const key=x.date.slice(0,7),m=months.get(key)||{month:key,service:0,fuel:0,ownership:0,total:0};if(x.category==="service"||x.category==="fuel")m[x.category]+=x.amount;else m.ownership+=x.amount;m.total+=x.amount;months.set(key,m)}
const years=new Map();for(const m of months.values()){const key=m.month.slice(0,4),y=years.get(key)||{year:key,total:0,service:0,fuel:0,ownership:0};for(const k of ["total","service","fuel","ownership"])y[k]+=m[k];years.set(key,y)}
const orders=(Array.isArray(d.orders)?d.orders:[]).filter(r=>(!vehicleId||r.vehicleId===vehicleId)&&inRange(r.date,f.from,f.to));
const workshopTotal=orders.reduce((s,r)=>s+orderTotal(r),0),workshopPaid=orders.reduce((s,r)=>s+amount(r.paid),0);
return {vehicleId,from:f.from||"",to:f.to||"",expenses,serviceTotal:totals.service,fuelTotal:totals.fuel,ownershipTotal:totals.ownership,categoryTotals,total,distanceKm,costPerKm:distanceKm?total/distanceKm:null,monthly:[...months.values()].sort((a,b)=>a.month.localeCompare(b.month)),yearly:[...years.values()].sort((a,b)=>a.year.localeCompare(b.year)),workshop:{orders:orders.length,total:workshopTotal,paid:workshopPaid,receivable:orders.reduce((s,r)=>s+Math.max(0,orderTotal(r)-amount(r.paid)),0)},counts:{services:services.length,fuel:fuel.length,ownership:ownership.length,readings:readings.length}};
}
root.SJCostsCore=Object.freeze({build,dateOK,validExpense,CATEGORIES,orderTotal});
if(!root.document)return;
(function(){
const $=id=>root.document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString(language==="fa"?"fa-IR":"en-US",{maximumFractionDigits:2});
const vehicleName=v=>v?[v.make,v.model,v.year].filter(Boolean).join(" "):"خودروی حذف‌شده";
const labels=()=>language==="fa"?CATEGORY_FA:CATEGORY_EN;
function render(){
const select=$("costVehicle");if(!select)return;
const selected=select.value;
select.innerHTML='<option value="">'+(language==="fa"?"همه خودروها":"All vehicles")+'</option>'+data.vehicles.map(v=>'<option value="'+esc(v.id)+'">'+esc(vehicleName(v))+'</option>').join("");
select.value=data.vehicles.some(v=>v.id===selected)?selected:"";
let r;try{r=build(data,{vehicleId:select.value,from:$("costFrom").value,to:$("costTo").value})}catch(error){$("costSummary").innerHTML='<p class="alert bad">'+esc(error.message)+'</p>';return}
$("costSummary").innerHTML='<article class="metric"><span>'+(language==="fa"?"کل هزینه مالکیت":"Total ownership cost")+'</span><strong>'+fmt(r.total)+'</strong></article><article class="metric"><span>'+(language==="fa"?"سرویس و تعمیرات":"Service & repairs")+'</span><strong>'+fmt(r.serviceTotal)+'</strong></article><article class="metric"><span>'+(language==="fa"?"سوخت":"Fuel")+'</span><strong>'+fmt(r.fuelTotal)+'</strong></article><article class="metric"><span>'+(language==="fa"?"هزینه‌های متفرقه مالکیت":"Other ownership costs")+'</span><strong>'+fmt(r.ownershipTotal)+'</strong></article><article class="metric"><span>'+(language==="fa"?"هزینه هر کیلومتر":"Cost per km")+'</span><strong>'+(r.costPerKm===null?"—":fmt(r.costPerKm))+'</strong></article>';
$("costBreakdown").innerHTML='<p>سرویس و تعمیرات: <b>'+fmt(r.serviceTotal)+'</b></p><p>سوخت: <b>'+fmt(r.fuelTotal)+'</b></p>'+CATEGORIES.map(k=>'<p>'+esc(labels()[k])+': <b>'+fmt(r.categoryTotals[k]||0)+'</b></p>').join("")+'<p>مسافت قابل محاسبه: <b>'+(r.distanceKm===null?"داده کافی یا کیلومترسنج یکنواخت وجود ندارد":fmt(r.distanceKm)+" کیلومتر")+'</b></p><p class="muted">فقط هزینه‌های ثبت‌شده محاسبه می‌شوند؛ فاکتور تعمیرگاه جداست.</p>';
$("costMonthly").innerHTML=r.monthly.length?'<table><thead><tr><th>ماه</th><th>سرویس</th><th>سوخت</th><th>سایر هزینه‌ها</th><th>جمع</th></tr></thead><tbody>'+r.monthly.map(m=>'<tr><td>'+esc(m.month)+'</td><td>'+fmt(m.service)+'</td><td>'+fmt(m.fuel)+'</td><td>'+fmt(m.ownership)+'</td><td>'+fmt(m.total)+'</td></tr>').join("")+'</tbody></table>':empty("هزینه ثبت‌شده‌ای وجود ندارد.");
$("costYearly").innerHTML=r.yearly.length?'<table><thead><tr><th>سال</th><th>سرویس</th><th>سوخت</th><th>سایر هزینه‌ها</th><th>جمع</th></tr></thead><tbody>'+r.yearly.map(y=>'<tr><td>'+esc(y.year)+'</td><td>'+fmt(y.service)+'</td><td>'+fmt(y.fuel)+'</td><td>'+fmt(y.ownership)+'</td><td>'+fmt(y.total)+'</td></tr>').join("")+'</tbody></table>':empty("هزینه ثبت‌شده‌ای وجود ندارد.");
$("costRows").innerHTML=r.expenses.length?'<table><thead><tr><th>تاریخ</th><th>خودرو</th><th>نوع</th><th>شرح</th><th>کیلومتر</th><th>مبلغ</th></tr></thead><tbody>'+r.expenses.map(x=>'<tr><td>'+esc(fmtDate(x.date))+'</td><td>'+esc(vehicleName(data.vehicles.find(v=>v.id===x.vehicleId)))+'</td><td>'+esc(x.category==="service"?"سرویس":x.category==="fuel"?"سوخت":labels()[x.category]||x.category)+'</td><td>'+esc(x.title)+'</td><td>'+fmt(x.odometer)+'</td><td>'+fmt(x.amount)+'</td></tr>').join("")+'</tbody></table>':empty("سابقه هزینه‌ای برای نمایش وجود ندارد.");
$("costWorkshop").innerHTML='<article class="metric"><span>فاکتورها</span><strong>'+fmt(r.workshop.total)+'</strong></article><article class="metric"><span>دریافتی</span><strong>'+fmt(r.workshop.paid)+'</strong></article><article class="metric"><span>مطالبات</span><strong>'+fmt(r.workshop.receivable)+'</strong></article>';
const list=$("ownershipExpenseList");if(list)list.innerHTML=(data.ownershipExpenses||[]).filter(x=>data.vehicles.some(v=>v.id===x.vehicleId)).slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<article class="item"><div class="item-head"><div><h3>'+esc(labels()[x.category]||x.category)+' · '+fmt(x.amount)+'</h3><p>'+esc(vehicleName(data.vehicles.find(v=>v.id===x.vehicleId)))+' · '+esc(fmtDate(x.date))+'</p></div><button type="button" class="danger" data-delete-ownership-expense="'+esc(x.id)+'">حذف</button></div><p>'+esc(x.title)+'</p></article>').join("")||empty("هزینه مستقلی ثبت نشده است.");
}
function csvCell(value){let s=String(value??"");if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function exportCsv(){const r=build(data,{vehicleId:$("costVehicle").value,from:$("costFrom").value,to:$("costTo").value}),rows=[["date","vehicle","category","description","odometer_km","amount"],...r.expenses.map(x=>[x.date,vehicleName(data.vehicles.find(v=>v.id===x.vehicleId)),x.category,x.title,x.odometer,x.amount])],csv="\\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\\r\\n"),url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=root.document.createElement("a");a.href=url;a.download="sj-ownership-costs.csv";root.document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$("costFilters").addEventListener("change",render);
$("costReset").onclick=()=>{$("costVehicle").value="";$("costFrom").value="";$("costTo").value="";render()};
$("costCsv").onclick=()=>{try{exportCsv()}catch(error){root.alert(error.message)}};
$("costPrint").onclick=()=>root.print();
$("addOwnershipExpense").onclick=()=>{if(!data.vehicles.length){root.alert("ابتدا یک خودرو ثبت کنید.");return}$("ownershipExpenseForm").classList.remove("hidden")};
$("ownershipExpenseForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),vehicleId=String(f.get("vehicleId")||""),record={id:typeof uid==="function"?uid():"exp-"+Date.now(),vehicleId,date:String(f.get("date")||""),category:String(f.get("category")||""),title:String(f.get("title")||"").trim(),amount:Number(f.get("amount")),odometer:String(f.get("odometer")||"")};if(!validExpense(record,new Set(data.vehicles.map(v=>v.id)))){root.alert("اطلاعات هزینه معتبر نیست؛ خودرو، تاریخ، دسته‌بندی، عنوان و مبلغ مثبت الزامی است.");return}data.ownershipExpenses=data.ownershipExpenses||[];data.ownershipExpenses.push(record);if(save()){e.target.reset();e.target.classList.add("hidden")}};
root.document.addEventListener("click",e=>{const id=e.target&&e.target.dataset&&e.target.dataset.deleteOwnershipExpense;if(!id)return;if(!root.confirm("این هزینه حذف شود؟"))return;data.ownershipExpenses=(data.ownershipExpenses||[]).filter(x=>x.id!==id);save()});
$("costPrint").setAttribute("aria-label","چاپ یا ذخیره گزارش هزینه به PDF");
root.document.addEventListener("sj:render",render);
render();
})();
})(typeof window!=="undefined"?window:globalThis);
