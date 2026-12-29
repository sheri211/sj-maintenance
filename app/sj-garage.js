/* Fuel log and offline smart insights for the dashboard. */
(()=>{
const DAY=864e5;
const num=v=>Number(v||0);
const tx=(fa,en)=>language==="fa"?fa:en;
const fa=(n,d=0)=>Number(n).toLocaleString(language==="fa"?"fa-IR":"en-US",{maximumFractionDigits:d});
const vehicleName=v=>v?v.make+" "+v.model:tx("خودروی حذف‌شده","Deleted vehicle");
const days=iso=>Math.floor(Date.parse(iso+"T00:00:00Z")/DAY);
const todayDay=()=>days(SJUI.today());

/* Every dated odometer reading of one vehicle, oldest first. */
function readings(id){
 return [...data.services,...data.fuel,...data.inspections]
  .filter(x=>x.vehicleId===id&&x.date&&num(x.odometer)>0)
  .map(x=>({day:days(x.date),km:num(x.odometer)}))
  .sort((a,b)=>a.day-b.day||a.km-b.km);
}
function currentKm(v){return Math.max(num(v.odometer),...readings(v.id).map(r=>r.km))}
/* Average distance per day; needs at least two readings a week or more apart. */
function kmPerDay(id){
 const r=readings(id);if(r.length<2)return null;
 const span=r[r.length-1].day-r[0].day,distance=r[r.length-1].km-r[0].km;
 return span>=7&&distance>0?distance/span:null;
}
/* Litres per 100 km between consecutive full fills, including partial fills in between. */
function consumption(id){
 const rows=data.fuel.filter(x=>x.vehicleId===id&&num(x.odometer)>0).sort((a,b)=>num(a.odometer)-num(b.odometer));
 const out=[];let start=null,litres=0;
 for(const row of rows){
  if(start!==null)litres+=num(row.liters);
  if(row.full){
   if(start!==null&&num(row.odometer)>start)out.push({date:row.date,value:litres*100/(num(row.odometer)-start)});
   start=num(row.odometer);litres=0;
  }
 }
 return out;
}

function insights(){
 const list=[];
 const add=(level,text,go)=>list.push({level,text,go});
 const now=todayDay();
 for(const v of data.vehicles){
  const name=vehicleName(v),km=currentKm(v),rate=kmPerDay(v.id);
  for(const r of data.reminders.filter(x=>x.vehicleId===v.id&&!x.done)){
   const dayLeft=r.dueDate?days(r.dueDate)-now:null,kmLeft=num(r.dueKm)&&km?num(r.dueKm)-km:null;
   if((dayLeft!==null&&dayLeft<0)||(kmLeft!==null&&kmLeft<=0))add("bad",tx(name+" · «"+r.title+"» از موعد گذشته است.",name+" · “"+r.title+"” is overdue."),"reminders");
   else if((dayLeft!==null&&dayLeft<=14)||(kmLeft!==null&&kmLeft<=500))add("warn",tx(name+" · «"+r.title+"»"+(dayLeft!==null?" تا "+fa(dayLeft)+" روز دیگر":"")+(kmLeft!==null?" · "+fa(kmLeft)+" کیلومتر مانده":""),name+" · “"+r.title+"” is due soon"+(dayLeft!==null?" · "+fa(dayLeft)+" days":"")+(kmLeft!==null?" · "+fa(kmLeft)+" km remaining":"")),"reminders");
   else if(kmLeft!==null&&rate)add("ok",tx(name+" · «"+r.title+"» با روند فعلی حدود "+fa(kmLeft/rate)+" روز دیگر می‌رسد (برآورد).",name+" · “"+r.title+"” is estimated to be due in about "+fa(kmLeft/rate)+" days at the current usage rate."),"reminders");
  }
  const last=data.inspections.filter(x=>x.vehicleId===v.id).sort((a,b)=>String(b.date).localeCompare(a.date))[0];
  if(last){
   const bad=Object.entries(last.checks||{}).filter(([k,s])=>s==="repair"&&inspectionLabels[k]).map(([k])=>language==="fa"?inspectionLabels[k]:inspectionLabelsEn[k]);
   if(bad.length)add("bad",tx(name+" · در آخرین بازرسی نیازمند اقدام: "+bad.join("، "),name+" · Action required at the latest inspection: "+bad.join(", ")),"inspection");
  }
  const oil=data.services.filter(x=>x.vehicleId===v.id&&x.type==="تعویض روغن").sort((a,b)=>String(b.date).localeCompare(a.date))[0];
  if(!oil)add("warn",tx(name+" · تعویض روغنی ثبت نشده؛ ثبت آن هشدارها را دقیق‌تر می‌کند.",name+" · No oil change is recorded; adding it will improve maintenance insights."),"service");
  else if(now-days(oil.date)>180)add("warn",tx(name+" · بیش از ۶ ماه از آخرین تعویض روغن ثبت‌شده گذشته؛ دفترچه خودرو را بررسی کن.",name+" · More than 6 months have passed since the last recorded oil change; check the owner’s manual."),"service");
  const c=consumption(v.id);
  if(c.length>=3){
   const latest=c[c.length-1].value,base=c.slice(0,-1).reduce((a,x)=>a+x.value,0)/(c.length-1);
   if(latest>base*1.15)add("warn",tx(name+" · مصرف سوخت آخر "+fa((latest/base-1)*100)+"٪ بیشتر از میانگین قبلی است؛ باد لاستیک، فیلتر هوا و شمع را بررسی کن.",name+" · Latest fuel consumption is "+fa((latest/base-1)*100)+"% above the previous average; check tire pressure, air filter and spark plugs."),"fuel");
  }
 }
 const low=data.parts.filter(p=>num(p.stock)<=num(p.min));
 if(low.length)add("warn",tx("موجودی کم در انبار: "+low.slice(0,4).map(p=>p.name).join("، "),"Low stock: "+low.slice(0,4).map(p=>p.name).join(", ")),"workshop");
 return list.sort((a,b)=>["bad","warn","ok"].indexOf(a.level)-["bad","warn","ok"].indexOf(b.level));
}

function render(){
 const list=insights().slice(0,8);
 $("insights").innerHTML=list.map(x=>'<button type="button" class="alert '+x.level+'" data-insight="'+x.go+'">'+esc(x.text)+'</button>').join("");
 const rows=data.fuel.slice().sort((a,b)=>String(b.date).localeCompare(a.date));
 $("fuelList").innerHTML=rows.length?rows.map(f=>'<article class="item"><div class="item-head"><h3>'+esc(vehicleName(data.vehicles.find(v=>v.id===f.vehicleId)))+'</h3><button class="danger" data-delete-fuel="'+esc(f.id)+'">'+tx("حذف","Delete")+'</button></div><p>'+esc(fmtDate(f.date))+' · '+fa(num(f.liters),2)+' '+tx("لیتر","L")+' · '+money(f.cost)+' · '+tx("کیلومتر","km")+' '+money(f.odometer)+(f.full?" · "+tx("باک کامل","Full tank"):"")+'</p></article>').join(""):empty(tx("سوخت‌گیری ثبت نشده است.","No fuel entries yet."));
 $("fuelStats").innerHTML=data.vehicles.map(v=>{const c=consumption(v.id);if(!c.length)return "";const avg=c.reduce((a,x)=>a+x.value,0)/c.length;return '<article class="metric"><span>'+esc(vehicleName(v))+' · L/100km</span><strong>'+fa(avg,1)+'</strong></article>'}).join("");
 const select=document.querySelector('#vehicleForm select[name="customerId"]'),old=select.value;
 select.innerHTML='<option value="">'+tx("خودروی شخصی","Personal vehicle")+'</option>'+data.customers.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join("");
 select.value=old;
}

$("addFuelBtn").onclick=()=>{if(!data.vehicles.length){alert(tx("ابتدا یک خودرو ثبت کن.","Add a vehicle first."));SJUI.go("garage");return}$("fuelForm").classList.remove("hidden")};
$("fuelForm").onsubmit=e=>{
 e.preventDefault();const f=new FormData(e.target);if(!f.get("vehicleId"))return;
 data.fuel.push({id:uid(),vehicleId:f.get("vehicleId"),date:f.get("date"),odometer:f.get("odometer"),liters:f.get("liters"),cost:f.get("cost"),full:f.get("full")==="on"});
 if(save()){e.target.reset();e.target.classList.add("hidden")}
};
document.addEventListener("click",e=>{
 const go=e.target.closest("[data-insight]");if(go){SJUI.go(go.dataset.insight);return}
 const del=e.target.closest("[data-delete-fuel]");
 if(del&&confirm(tx("این سوخت‌گیری حذف شود؟","Delete this fuel entry?"))){data.fuel=data.fuel.filter(x=>x.id!==del.dataset.deleteFuel);save()}
});
document.addEventListener("sj:render",render);
window.SJGarage={readings,currentKm,kmPerDay,consumption,insights};
renderAll();
})();
