/* Offline ownership-cost calculations and UI. No external prices or estimates are introduced. */
(function(root) {
"use strict";
const amount=value=>{const n=Number(value);return Number.isFinite(n)&&n>0?n:0};
const dateOK=value=>{if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+"T00:00:00.000Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value};
const inRange=(date,from,to)=>dateOK(date)&&(!from||date>=from)&&(!to||date<=to);
const orderTotal=o=>Math.max(0,(Array.isArray(o.lines)?o.lines:[]).reduce((s,l)=>s+amount(l.qty)*amount(l.price),0)-amount(o.discount));
function build(source,filters){
 const d=source||{},f=filters||{};
 if(f.from&&!dateOK(f.from))throw Error("تاریخ شروع معتبر نیست.");
 if(f.to&&!dateOK(f.to))throw Error("تاریخ پایان معتبر نیست.");
 if(f.from&&f.to&&f.from>f.to)throw Error("تاریخ شروع نباید بعد از تاریخ پایان باشد.");
 const vehicleId=f.vehicleId||"",belongs=r=>(!vehicleId||r.vehicleId===vehicleId)&&inRange(r.date,f.from,f.to);
 const services=(Array.isArray(d.services)?d.services:[]).filter(belongs).map(r=>({date:r.date,vehicleId:r.vehicleId,category:"service",title:String(r.type||"سرویس"),amount:amount(r.cost),odometer:amount(r.odometer)}));
 const fuel=(Array.isArray(d.fuel)?d.fuel:[]).filter(belongs).map(r=>({date:r.date,vehicleId:r.vehicleId,category:"fuel",title:"سوخت‌گیری",amount:amount(r.cost),odometer:amount(r.odometer),litres:amount(r.liters)}));
 const expenses=[...services,...fuel].sort((a,b)=>a.date.localeCompare(b.date)||a.category.localeCompare(b.category));
 const serviceTotal=services.reduce((s,x)=>s+x.amount,0),fuelTotal=fuel.reduce((s,x)=>s+x.amount,0);
 const readings=[];
 for(const key of ["services","fuel","inspections"])for(const r of Array.isArray(d[key])?d[key]:[])if((!vehicleId||r.vehicleId===vehicleId)&&inRange(r.date,f.from,f.to)&&amount(r.odometer)>0)readings.push({date:r.date,odometer:amount(r.odometer)});
 readings.sort((a,b)=>a.date.localeCompare(b.date)||a.odometer-b.odometer);
 let distanceKm=null;
 if(readings.length>=2){let monotonic=true;for(let i=1;i<readings.length;i++)if(readings[i].odometer<readings[i-1].odometer)monotonic=false;if(monotonic&&readings[readings.length-1].odometer>readings[0].odometer)distanceKm=readings[readings.length-1].odometer-readings[0].odometer}
 const months=new Map();
 for(const r of expenses){const key=r.date.slice(0,7),m=months.get(key)||{month:key,service:0,fuel:0,total:0};m[r.category]+=r.amount;m.total+=r.amount;months.set(key,m)}
 const orders=(Array.isArray(d.orders)?d.orders:[]).filter(r=>(!vehicleId||r.vehicleId===vehicleId)&&inRange(r.date,f.from,f.to));
 const workshopTotal=orders.reduce((s,r)=>s+orderTotal(r),0),workshopPaid=orders.reduce((s,r)=>s+amount(r.paid),0);
 return {vehicleId,from:f.from||"",to:f.to||"",expenses,serviceTotal,fuelTotal,total:serviceTotal+fuelTotal,distanceKm,costPerKm:distanceKm?(serviceTotal+fuelTotal)/distanceKm:null,monthly:[...months.values()].sort((a,b)=>a.month.localeCompare(b.month)),workshop:{orders:orders.length,total:workshopTotal,paid:workshopPaid,receivable:orders.reduce((s,r)=>s+Math.max(0,orderTotal(r)-amount(r.paid)),0)},counts:{services:services.length,fuel:fuel.length,readings:readings.length}};
}
root.SJCostsCore=Object.freeze({build,dateOK,orderTotal});
if(!root.document)return;
(function(){
 const $=id=>root.document.getElementById(id);
 const fmt=n=>Number(n||0).toLocaleString(root.language==="fa"?"fa-IR":"en-US",{maximumFractionDigits:2});
 const vehicleName=v=>v?[v.make,v.model,v.year].filter(Boolean).join(" "):"خودروی حذف‌شده";
 function render(){
  const select=$("costVehicle");if(!select)return;
  const selected=select.value;
  select.innerHTML='<option value="">همه خودروها</option>'+root.data.vehicles.map(v=>'<option value="'+root.esc(v.id)+'">'+root.esc(vehicleName(v))+'</option>').join("");
  select.value=root.data.vehicles.some(v=>v.id===selected)?selected:"";
  let r;try{r=build(root.data,{vehicleId:select.value,from:$("costFrom").value,to:$("costTo").value})}catch(error){$("costSummary").innerHTML='<p class="alert bad">'+root.esc(error.message)+'</p>';return}
  $("costSummary").innerHTML='<article class="metric"><span>هزینه ثبت‌شده مالکیت</span><strong>'+fmt(r.total)+'</strong></article><article class="metric"><span>سرویس و تعمیرات</span><strong>'+fmt(r.serviceTotal)+'</strong></article><article class="metric"><span>سوخت</span><strong>'+fmt(r.fuelTotal)+'</strong></article><article class="metric"><span>هزینه به‌ازای هر کیلومتر</span><strong>'+(r.costPerKm===null?"—":fmt(r.costPerKm))+'</strong></article>';
  $("costBreakdown").innerHTML='<p>سرویس و تعمیرات: <b>'+fmt(r.serviceTotal)+'</b></p><p>سوخت: <b>'+fmt(r.fuelTotal)+'</b></p><p>مسافت قابل محاسبه: <b>'+(r.distanceKm===null?"داده کافی یا کیلومترسنج یکنواخت وجود ندارد":fmt(r.distanceKm)+" کیلومتر")+'</b></p><p class="muted">هزینه فقط از سوابق سرویس و سوخت‌گیری محاسبه می‌شود؛ مقدار خالی یا نامعتبر صفر است.</p>';
  $("costMonthly").innerHTML=r.monthly.length?'<table><thead><tr><th>ماه</th><th>سرویس</th><th>سوخت</th><th>جمع</th></tr></thead><tbody>'+r.monthly.map(m=>'<tr><td>'+root.esc(m.month)+'</td><td>'+fmt(m.service)+'</td><td>'+fmt(m.fuel)+'</td><td>'+fmt(m.total)+'</td></tr>').join("")+'</tbody></table>':root.empty("هزینه ثبت‌شده‌ای وجود ندارد.");
  $("costRows").innerHTML=r.expenses.length?'<table><thead><tr><th>تاریخ</th><th>خودرو</th><th>نوع</th><th>شرح</th><th>کیلومتر</th><th>مبلغ</th></tr></thead><tbody>'+r.expenses.map(x=>'<tr><td>'+root.esc(root.fmtDate(x.date))+'</td><td>'+root.esc(vehicleName(root.data.vehicles.find(v=>v.id===x.vehicleId)))+'</td><td>'+(x.category==="fuel"?"سوخت":"سرویس")+'</td><td>'+root.esc(x.title)+'</td><td>'+fmt(x.odometer)+'</td><td>'+fmt(x.amount)+'</td></tr>').join("")+'</tbody></table>':root.empty("سابقه هزینه‌ای برای نمایش وجود ندارد.");
  $("costWorkshop").innerHTML='<article class="metric"><span>فاکتورها</span><strong>'+fmt(r.workshop.total)+'</strong></article><article class="metric"><span>دریافتی</span><strong>'+fmt(r.workshop.paid)+'</strong></article><article class="metric"><span>مطالبات</span><strong>'+fmt(r.workshop.receivable)+'</strong></article>';
 }
 function csvCell(value){let s=String(value??"");if(/^[=+@\\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
 function exportCsv(){const r=build(root.data,{vehicleId:$("costVehicle").value,from:$("costFrom").value,to:$("costTo").value}),rows=[["date","vehicle","category","description","odometer_km","amount"],...r.expenses.map(x=>[x.date,vehicleName(root.data.vehicles.find(v=>v.id===x.vehicleId)),x.category,x.title,x.odometer,x.amount])],csv="\\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\\r\\n"),url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=root.document.createElement("a");a.href=url;a.download="sj-ownership-costs.csv";root.document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 $("costFilters").addEventListener("change",render);
 $("costReset").onclick=()=>{$("costVehicle").value="";$("costFrom").value="";$("costTo").value="";render()};
 $("costCsv").onclick=()=>{try{exportCsv()}catch(error){root.alert(error.message)}};
 $("costPrint").onclick=()=>root.print();
 root.document.addEventListener("sj:render",render);
 render();
})();
}
})(typeof window!=="undefined"?window:globalThis);
