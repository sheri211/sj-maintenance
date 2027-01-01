const $=id=>document.getElementById(id);let language="fa";
const KEY="sj-maintenance-v1";const emptyData={vehicles:[],services:[],reminders:[],inspections:[],fuel:[],customers:[],orders:[],parts:[],diagnostics:[],ownershipExpenses:[],selectedVehicleId:""};
const EXTRA_COLLECTIONS=["fuel","customers","orders","parts","diagnostics","ownershipExpenses"];
const SAFE_ID=/^[A-Za-z0-9_-]{1,64}$/;
function fmtDate(iso){if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||""))return iso||"";if(language!=="fa")return iso;try{return new Intl.DateTimeFormat("fa-IR-u-ca-persian",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"}).format(new Date(iso+"T12:00:00Z"))}catch{return iso}}
let secureMigrationPending=false,secureStorageFatal=false;
/* Desktop and iOS builds expose protected native storage; browsers fall back to localStorage. */
const desktopStore=window.SJStore||null;
function load(){
 try{
  if(window.SJBridge){
   const secure=JSON.parse(SJBridge.secureLoad());
   if(!secure.ok){secureStorageFatal=true;throw Error(secure.error||"Secure storage unavailable")}
   if(secure.data)return {...emptyData,...JSON.parse(secure.data)};
   const legacy=JSON.parse(localStorage.getItem(KEY)||"{}");
   if(Object.keys(legacy).length){
    if(!SJBridge.secureSave(JSON.stringify(legacy))){
     secureMigrationPending=true;
     console.error("Legacy data migration failed; the original localStorage copy has been retained.");
     return {...emptyData,...legacy};
    }
    localStorage.removeItem(KEY);
   }
   return {...emptyData,...legacy};
  }
  if(desktopStore){
   const secure=desktopStore.load();
   if(!secure.ok){secureStorageFatal=true;throw Error(secure.error||"Secure storage unavailable")}
   if(secure.data)return {...emptyData,...JSON.parse(secure.data)};
  }
  return {...emptyData,...JSON.parse(localStorage.getItem(KEY)||"{}")};
 }catch(e){if(window.SJBridge)secureStorageFatal=true;if(desktopStore)secureStorageFatal=true;console.error("Storage load failed",e);return {...emptyData}}
}
let data=load();
function normalizeSelectedVehicle(){
 if(!Array.isArray(data.vehicles))return;
 if(!data.vehicles.some(vehicle=>vehicle.id===data.selectedVehicleId))data.selectedVehicleId=data.vehicles.length===1?data.vehicles[0].id:"";
}
normalizeSelectedVehicle();
let lastPersistedData=JSON.stringify(data);
function rollbackUnsavedChanges(){
 try{data=JSON.parse(lastPersistedData)}catch{data={...emptyData}}
 renderAll();
}
function save(){
 const serialized=JSON.stringify(data);
 if(window.SJBridge){
  if(secureStorageFatal){
   rollbackUnsavedChanges();
   alert("حافظه امن قابل خواندن نیست؛ تغییر ذخیره‌نشده کنار گذاشته شد و اطلاعات قبلی حفظ شد.");
   return false;
  }
  if(!SJBridge.secureSave(serialized)){
   rollbackUnsavedChanges();
   secureMigrationPending=true;
   alert("ذخیره‌سازی امن انجام نشد؛ تغییر ذخیره‌نشده کنار گذاشته شد و نسخه قبلی اطلاعات حفظ شد.");
   return false;
  }
  if(secureMigrationPending){
   try{localStorage.removeItem(KEY);secureMigrationPending=false}catch(e){console.error("Legacy backup cleanup deferred; encrypted copy was saved.",e)}
  }
 }else if(desktopStore){
  if(secureStorageFatal||!desktopStore.save(serialized)){
   rollbackUnsavedChanges();
   alert("ذخیره‌سازی رمزنگاری‌شده انجام نشد؛ تغییر ذخیره‌نشده کنار گذاشته شد و نسخه قبلی اطلاعات حفظ شد.");
   return false;
  }
  localStorage.removeItem(KEY);
 }else{
  try{localStorage.setItem(KEY,serialized)}catch(e){
   rollbackUnsavedChanges();
   alert("ذخیره محلی انجام نشد؛ احتمالاً فضای ذخیره‌سازی کافی نیست. تغییرات ذخیره‌نشده کنار گذاشته شد.");
   return false;
  }
 }
 lastPersistedData=serialized;
 renderAll();
 cloudScheduleSync();
 return true;
}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function money(n){return Number(n||0).toLocaleString(language==="fa"?"fa-IR":"en-US")}
function empty(text){return '<div class="empty">'+text+'</div>'}
function showPage(id){if(id!=="obd")stopLiveDataMonitor("پایش زنده با خروج از صفحه دیاگ متوقف شد.");document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id===id));document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.tab===id));if(id==="workshop-team")renderWorkshopTeam()}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>showPage(b.dataset.tab));
document.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>$(b.dataset.cancel).classList.add("hidden"));
function fillActiveVehicleSelect(){
 const select=$("activeVehicle");if(!select)return;
 const placeholder=language==="fa"?"انتخاب خودرو":"Select vehicle";
 select.innerHTML='<option value="">'+esc(placeholder)+'</option>'+data.vehicles.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.make+" "+v.model+" "+(v.year||""))+'</option>').join("");
 select.value=data.selectedVehicleId||"";
 select.disabled=!data.vehicles.length;
 select.setAttribute("aria-label",language==="fa"?"خودروی فعال":"Active vehicle");
}
function fillVehicleSelects(){
 normalizeSelectedVehicle();
 document.querySelectorAll('select[name="vehicleId"]').forEach(s=>{
  s.innerHTML='<option value="">انتخاب خودرو</option>'+data.vehicles.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.make+" "+v.model+" "+(v.year||""))+'</option>').join("");
  s.value=data.selectedVehicleId||"";
 });
 fillActiveVehicleSelect();
 // Keep the AI vehicle context synchronized with the persisted global selection.
 // This also makes the initial render independent of script load/event ordering.
 const aiSelect=$("aiVehicle");
 if(aiSelect){
  const placeholder=language==="en"?"No vehicle (general question)":"بدون خودرو (پرسش عمومی)";
  aiSelect.innerHTML='<option value="">'+esc(placeholder)+'</option>'+data.vehicles.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.make+" "+v.model+" "+(v.year||""))+'</option>').join("");
  aiSelect.value=data.vehicles.some(v=>v.id===data.selectedVehicleId)?data.selectedVehicleId:"";
 }
}
$("activeVehicle").onchange=e=>{
 const id=e.target.value||"";
 if(id&&!data.vehicles.some(vehicle=>vehicle.id===id))return;
 if(data.selectedVehicleId!==id){data.selectedVehicleId=id;save()}
};
document.addEventListener("change",e=>{
 const target=e.target;
 if(!target.matches('select[name="vehicleId"],#aiVehicle'))return;
 const id=target.value||"";
 if(id&&!data.vehicles.some(vehicle=>vehicle.id===id))return;
 if(data.selectedVehicleId!==id){data.selectedVehicleId=id;save()}
});
const inspectionLabels={brakes:"ترمزها",tires:"لاستیک‌ها",lights:"چراغ‌ها",fluids:"مایعات و روغن‌ها",leaks:"نشتی‌ها",battery:"باتری",steering:"فرمان و تعلیق",safety:"تجهیزات ایمنی"};
const inspectionStates={not_checked:["بررسی نشده","inspection-unchecked"],good:["سالم","inspection-good"],monitor:["نیازمند پیگیری","inspection-monitor"],repair:["نیازمند اقدام","inspection-repair"]};
function renderInspectionRecord(x){
 const v=data.vehicles.find(row=>row.id===x.vehicleId);
 const checks=Object.entries(x.checks||{}).filter(([key,state])=>inspectionLabels[key]&&inspectionStates[state]);
 const flagged=checks.filter(([,state])=>state==="monitor"||state==="repair").length;
 const summary=flagged?flagged+" مورد نیازمند رسیدگی":checks.length?"بدون مورد نیازمند رسیدگی در موارد ثبت‌شده":"چک‌لیست تکمیل نشده";
 const pills=checks.map(([key,state])=>'<span class="inspection-pill '+inspectionStates[state][1]+'">'+esc(inspectionLabels[key])+": "+esc(inspectionStates[state][0])+'</span>').join("");
 return '<article class="item"><div class="item-head"><div><h3>'+esc(v?v.make+" "+v.model:"خودروی حذف‌شده")+'</h3><p>'+esc(fmtDate(x.date)||"—")+' · کیلومتر: '+esc(x.odometer||"—")+'</p></div><button class="danger" data-delete-inspection="'+esc(x.id)+'">حذف</button></div><p><b>'+esc(summary)+'</b></p><div class="inspection-status-list">'+pills+'</div><p>'+esc(x.notes||"بدون توضیحات تکمیلی")+'</p></article>';
}
function renderDashboardInsights(){
 const now=new Date(),today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
 const overdue=data.reminders.filter(reminder=>{
  if(reminder.done||!data.vehicles.some(vehicle=>vehicle.id===reminder.vehicleId))return false;
  const dateOverdue=Boolean(reminder.dueDate)&&reminder.dueDate<today;
  const dueKm=Number(reminder.dueKm);
  const kmOverdue=Number.isFinite(dueKm)&&dueKm>0&&currentVehicleOdometer(reminder.vehicleId)>=dueKm;
  return dateOverdue||kmOverdue;
 });
 const host=$("insights");
 if(!host)return;
 if(!overdue.length){host.innerHTML="";return}
 const heading=language==="fa"?"یادآورهای سررسیدگذشته":"Overdue reminders";
 const label=language==="fa"?"از موعد گذشته":"Overdue";
 host.innerHTML='<div class="panel"><div class="section-head"><h2>'+esc(heading)+'</h2><strong>'+money(overdue.length)+'</strong></div>'+overdue.map(reminder=>{
  const vehicle=data.vehicles.find(item=>item.id===reminder.vehicleId);
  const reasons=[];
  if(reminder.dueDate&&reminder.dueDate<today)reasons.push((language==="fa"?"تاریخ: ":"Date: ")+fmtDate(reminder.dueDate));
  if(Number(reminder.dueKm)>0&&currentVehicleOdometer(reminder.vehicleId)>=Number(reminder.dueKm))reasons.push((language==="fa"?"کیلومتر: ":"Odometer: ")+money(reminder.dueKm));
  return '<article class="item"><div class="item-head"><strong>'+esc(reminder.title)+'</strong><span class="chip">'+esc(label)+'</span></div><p>'+esc(vehicle?vehicle.make+" "+vehicle.model:"")+' · '+esc(reasons.join(" · "))+'</p></article>';
 }).join("")+'</div>';
}
function renderAll(){
 normalizeSelectedVehicle();
 renderDashboardInsights();
 $("mVehicles").textContent=money(data.vehicles.length);$("mServices").textContent=money(data.services.length);$("mReminders").textContent=money(data.reminders.filter(x=>!x.done).length);
 $("mCosts").textContent=money(data.services.reduce((a,x)=>a+Number(x.cost||0),0)+data.fuel.reduce((a,x)=>a+Number(x.cost||0),0)+data.ownershipExpenses.reduce((a,x)=>a+Number(x.amount||0),0));
 $("mInspections").textContent=money(data.inspections.length);
 $("vehicleList").innerHTML=data.vehicles.length?data.vehicles.map(v=>{const customer=data.customers.find(x=>x.id===v.customerId);const maskedVin=v.vin?"•••••••••••••"+String(v.vin).slice(-4):"ثبت نشده";return '<article class="item"><div class="item-head"><h3>'+esc(v.make)+" "+esc(v.model)+'</h3><button class="danger" data-delete-vehicle="'+esc(v.id)+'">حذف</button></div><p>سال: '+esc(v.year||"—")+" · موتور: "+esc(v.engine||"—")+"</p><p>مالک/مشتری: "+esc(customer?customer.name:"شخصی / نامشخص")+" · VIN: "+esc(maskedVin)+"</p><p>پلاک/شناسه: "+esc(v.plate||"—")+" · کیلومتر: "+money(v.odometer)+"</p></article>"}).join(""):empty("خودرویی ثبت نشده است.");
 $("serviceList").innerHTML=data.services.length?data.services.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s=>{const v=data.vehicles.find(x=>x.id===s.vehicleId);return '<article class="item"><div class="item-head"><h3>'+esc(s.type)+'</h3><button class="danger" data-delete-service="'+esc(s.id)+'">حذف</button></div><p>'+esc(v?v.make+" "+v.model:"خودروی حذف‌شده")+' · '+esc(fmtDate(s.date))+' · '+money(s.cost)+'</p><p>کیلومتر: '+esc(s.odometer||"—")+'</p><p>'+esc(s.notes||"بدون توضیحات")+'</p></article>'}).join(""):empty("سابقه‌ای ثبت نشده است.");
 $("reminderList").innerHTML=data.reminders.length?data.reminders.slice().sort((a,b)=>(a.dueDate||"9999").localeCompare(b.dueDate||"9999")).map(r=>{const v=data.vehicles.find(x=>x.id===r.vehicleId),repeat=[r.intervalDays?"هر "+money(r.intervalDays)+" روز":"",r.intervalKm?"هر "+money(r.intervalKm)+" کیلومتر":""].filter(Boolean).join(" · ");return '<article class="item"><div class="item-head"><h3 class="'+(r.done?"done":"")+'">'+esc(r.title)+'</h3><div><button class="ghost" data-toggle-reminder="'+esc(r.id)+'">'+(r.done?"بازگشایی":"انجام شد")+'</button> <button class="danger" data-delete-reminder="'+esc(r.id)+'">حذف</button></div></div><p>'+esc(v?v.make+" "+v.model:"خودروی حذف‌شده")+' · تاریخ: '+esc(fmtDate(r.dueDate)||"—")+' · کیلومتر: '+esc(r.dueKm||"—")+(repeat?" · تکرار: "+esc(repeat):"")+'</p></article>'}).join(""):empty("یادآوری وجود ندارد.");
 $("inspectionList").innerHTML=data.inspections.length?data.inspections.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(renderInspectionRecord).join(""):empty("هنوز بازرسی‌ای ثبت نشده است.");
 const recent=[...data.services.map(x=>({...x,kind:"service"})),...data.reminders.map(x=>({...x,kind:"reminder"})),...data.inspections.map(x=>({...x,kind:"inspection",title:"بازرسی خودرو"}))].sort((a,b)=>(b.date||b.dueDate||"").localeCompare(a.date||a.dueDate||"")).slice(0,5);
 $("recent").innerHTML=recent.length?recent.map(x=>'<div class="activity"><b>'+esc(x.kind==="service"?x.type:x.kind==="inspection"?"بازرسی خودرو":x.title)+'</b><span>'+esc(fmtDate(x.date||x.dueDate))+'</span></div>').join(""):empty("هنوز فعالیتی ثبت نشده است.");
 fillVehicleSelects();
 fillObdVehicleSelect();
 renderDiagnosticHistory();
 document.dispatchEvent(new CustomEvent("sj:render"));
}
$("addVehicleBtn").onclick=()=>{$("vehicleForm").classList.remove("hidden");$("vehicleForm").scrollIntoView({behavior:"smooth",block:"center"})};
$("vehicleForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const optional=name=>String(f.get(name)||"").trim();const modelYear=optional("modelYear");if(modelYear&&(!/^\d{4}$/.test(modelYear)||Number(modelYear)<1886||Number(modelYear)>2200)){alert("Model Year باید سال میلادی معتبر باشد.");return}const vinWmi=optional("vinWmi").toUpperCase();if(vinWmi&&!/^[A-HJ-NPR-Z0-9]{3}$/.test(vinWmi)){alert("WMI باید دقیقاً سه نویسه معتبر داشته باشد.");return}const rawVin=optional("vin");const vin=window.SJVehicleIdentity&&SJVehicleIdentity.normalizeVin(rawVin);if(rawVin&&!vin){alert("VIN باید دقیقاً ۱۷ نویسه معتبر داشته باشد و شامل I، O یا Q نباشد.");return}if(vin&&data.vehicles.some(v=>SJVehicleIdentity.normalizeVin(v.vin)===vin)){alert("این VIN قبلاً برای خودروی دیگری ثبت شده است.");return}const vehicleId=uid();data.vehicles.push({id:vehicleId,vin,vinSource:vin?"manual_entry":"",make:f.get("make").trim(),model:f.get("model").trim(),year:f.get("year"),engine:f.get("engine"),plate:f.get("plate"),odometer:f.get("odometer"),customerId:f.get("customerId")||"",market:optional("market").toUpperCase(),modelYear,generation:optional("generation"),platformCode:optional("platformCode"),engineCode:optional("engineCode"),transmissionCode:optional("transmissionCode"),ecuModule:optional("ecuModule"),trim:optional("trim"),drivetrain:optional("drivetrain"),bodyStyle:optional("bodyStyle"),engineDisplacementCc:optional("engineDisplacementCc"),cylinderCount:optional("cylinderCount"),fuelType:optional("fuelType"),induction:optional("induction"),powerKw:optional("powerKw"),torqueNm:optional("torqueNm"),transmissionType:optional("transmissionType"),gearCount:optional("gearCount"),emissionsStandard:optional("emissionsStandard"),driveLayout:optional("driveLayout"),vinWmi});if(!data.selectedVehicleId)data.selectedVehicleId=vehicleId;e.target.reset();e.target.classList.add("hidden");save()};
$("addServiceBtn").onclick=()=>{if(!data.vehicles.length){alert("ابتدا یک خودرو ثبت کن.");showPage("garage");return}$("serviceForm").classList.remove("hidden")};
$("serviceForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);if(!f.get("vehicleId"))return;data.services.push({id:uid(),vehicleId:f.get("vehicleId"),date:f.get("date"),type:f.get("type"),odometer:f.get("odometer"),cost:f.get("cost"),notes:f.get("notes")});e.target.reset();e.target.classList.add("hidden");save()};
$("addReminderBtn").onclick=()=>{if(!data.vehicles.length){alert("ابتدا یک خودرو ثبت کن.");showPage("garage");return}$("reminderForm").classList.remove("hidden")};
function currentVehicleOdometer(vehicleId){const v=data.vehicles.find(x=>x.id===vehicleId);return Math.max(0,Number(v&&v.odometer)||0,...[...data.services,...data.fuel,...data.inspections].filter(x=>x.vehicleId===vehicleId).map(x=>Number(x.odometer)||0))}
$("reminderForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const vehicleId=f.get("vehicleId");if(!vehicleId)return;let intervals;try{intervals=SJReminders.normalizeIntervals(f.get("intervalDays"),f.get("intervalKm"));if(intervals.intervalKm&&!currentVehicleOdometer(vehicleId))throw Error("برای یادآور کیلومتری ابتدا کیلومتر فعلی خودرو را در پرونده خودرو یا سوابق ثبت کن.")}catch(error){alert(error.message);return}data.reminders.push({id:uid(),vehicleId,title:f.get("title").trim(),dueDate:f.get("dueDate"),dueKm:f.get("dueKm"),...intervals,done:false});if(save()){e.target.reset();e.target.classList.add("hidden")}};
$("addInspectionBtn").onclick=()=>{if(!data.vehicles.length){alert("ابتدا یک خودرو ثبت کن.");showPage("garage");return} $("inspectionForm").classList.remove("hidden");$("inspectionForm").scrollIntoView({behavior:"smooth",block:"center"})};
$("inspectionForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const vehicleId=f.get("vehicleId");if(!vehicleId)return;const keys=Object.keys(inspectionLabels);const checks={};for(const key of keys){const value=f.get(key)||"not_checked";if(!Object.prototype.hasOwnProperty.call(inspectionStates,value)){alert("وضعیت یکی از موارد بازرسی معتبر نیست.");return}checks[key]=value}data.inspections.push({id:uid(),vehicleId,date:f.get("date"),odometer:f.get("odometer"),checks,notes:f.get("notes")});e.target.reset();e.target.classList.add("hidden");save()};
document.addEventListener("click",e=>{const t=e.target;if(t.dataset.deleteVehicle){if(confirm("خودرو به‌همراه تمام سوابق سرویس و یادآورهای وابسته به آن حذف شود؟ این عملیات قابل بازگشت نیست.")){const vehicleId=t.dataset.deleteVehicle;data.vehicles=data.vehicles.filter(x=>x.id!==vehicleId);if(data.selectedVehicleId===vehicleId)data.selectedVehicleId=data.vehicles.length===1?data.vehicles[0].id:"";data.services=data.services.filter(x=>x.vehicleId!==vehicleId);data.reminders=data.reminders.filter(x=>x.vehicleId!==vehicleId);data.inspections=data.inspections.filter(x=>x.vehicleId!==vehicleId);data.fuel=data.fuel.filter(x=>x.vehicleId!==vehicleId);data.ownershipExpenses=data.ownershipExpenses.filter(x=>x.vehicleId!==vehicleId);data.orders=data.orders.filter(x=>x.vehicleId!==vehicleId);data.diagnostics=data.diagnostics.filter(x=>x.vehicleId!==vehicleId);save()}}if(t.dataset.deleteService){data.services=data.services.filter(x=>x.id!==t.dataset.deleteService);save()}if(t.dataset.deleteReminder){data.reminders=data.reminders.filter(x=>x.id!==t.dataset.deleteReminder);save()}if(t.dataset.deleteInspection){data.inspections=data.inspections.filter(x=>x.id!==t.dataset.deleteInspection);save()}if(t.dataset.toggleReminder){const r=data.reminders.find(x=>x.id===t.dataset.toggleReminder);if(r){if(r.done){r.done=false}else{r.done=true;r.completedAt=SJUI.today();if((Number(r.intervalDays)>0||Number(r.intervalKm)>0)&&!r.nextReminderId){try{const next=SJReminders.createNext(r,{today:r.completedAt,currentOdometer:currentVehicleOdometer(r.vehicleId),id:uid()});if(next){r.nextReminderId=next.id;data.reminders.push(next)}}catch(error){alert("یادآور انجام‌شده ثبت شد، اما یادآور بعدی ساخته نشد: "+error.message)}}}save()}}});
function catalogStatus(t){$("catalogStatus").textContent=t}

function epaNumber(value, digits=1){return value===null||value===undefined||value===""?"—":Number(value).toLocaleString(language==="fa"?"fa-IR":"en-US",{maximumFractionDigits:digits})}
function renderEpaRows(rows){
 if(!rows.length){$("epaResults").innerHTML=empty("برای این عبارت در داده‌های بازار آمریکا رکوردی پیدا نشد.");return}
 $("epaResults").innerHTML=rows.map(r=>{
  const engine=[r.displacement_l?epaNumber(r.displacement_l,1)+" L":"",r.cylinders?epaNumber(r.cylinders,0)+" سیلندر":""].filter(Boolean).join(" · ")||"مشخصات موتور ثبت نشده";
  const economy="شهر "+epaNumber(r.city_mpg,0)+" · جاده "+epaNumber(r.highway_mpg,0)+" · ترکیبی "+epaNumber(r.combined_mpg,0)+" MPG";
  const electric=r.range_miles?'<p>برد برقی ثبت‌شده: '+epaNumber(r.range_miles,0)+' مایل</p>':"";
  return '<article class="item"><div class="item-head"><h3>'+esc(r.year+" · "+r.make+" "+r.model)+'</h3><span class="muted">EPA #'+esc(r.id)+'</span></div><p>'+esc(engine)+'</p><p>'+esc(r.transmission||"گیربکس نامشخص")+' · '+esc(r.drivetrain||"محرک نامشخص")+'</p><p>سوخت: '+esc(r.fuel_type||"—")+'</p><p><b>مصرف استاندارد:</b> '+esc(economy)+'</p>'+electric+'<p>کلاس: '+esc(r.vehicle_class||"—")+' · CO₂: '+esc(epaNumber(r.co2_g_mile,0))+' g/mi</p><p class="muted">منبع: FuelEconomy.gov · پیکربندی بازار آمریکا؛ این رکورد تأییدکننده سازگاری قطعه یا مشخصات تعمیراتی نیست.</p></article>';
 }).join("");
}
$("epaForm").onsubmit=e=>{
 e.preventDefault();const q=$("epaQuery").value.trim();
 if(q.length<2){$("epaStatus").textContent="حداقل دو نویسه وارد کنید.";return}
 if(!window.SJBridge||!SJBridge.searchEpa){$("epaStatus").textContent="بانک EPA فقط در نسخه Android قابل جست‌وجو است.";return}
 try{
  const state=JSON.parse(SJBridge.status());
  if(!state.epa_database_installed){$("epaStatus").textContent="بانک EPA هنوز نصب نشده است. APK را با اینترنت باز نگه دارید تا نصب اولیه انجام شود.";return}
  $("epaStatus").textContent="در حال جست‌وجو در بانک آفلاین EPA…";
  const rows=JSON.parse(SJBridge.searchEpa(q));renderEpaRows(rows);
  $("epaStatus").textContent=rows.length+" پیکربندی از بانک رسمی بازار آمریکا.";
 }catch(err){$("epaStatus").textContent="خطا در جست‌وجوی EPA: "+err.message}
};
async function search(){
 const q=$("query").value.trim();
 if(q.length<2){catalogStatus("حداقل دو نویسه وارد کن.");return}
 catalogStatus("در حال جست‌وجو…");
 try{
  let items;
  if(window.SJBridge){items=JSON.parse(SJBridge.search(q))}
  else{
   try{items=await SJData.searchCatalog(q)}
   catch(dataError){const r=await fetch("/api/search?q="+encodeURIComponent(q));if(!r.ok)throw dataError;items=(await r.json()).items}
  }
  items=window.SJData?SJData.iranMatches(q).concat(items):items;
  $("items").innerHTML=items.length?items.map(x=>{
   const years=x.year_start||x.year_end?"سال: "+(x.year_start||"—")+" تا "+(x.year_end||"—"):"بازه سال در این منبع ثبت نشده";
   const depth=Number(x.generations||0)||Number(x.engines||0)?"نسل: "+esc(x.generations||0)+" · گونه موتور: "+esc(x.engines||0):"اطلاعات نسل و موتور در منبع مکمل موجود نیست";
   const detailButton=window.SJBridge&&x.source==="vehicle-makes-models · ODbL-1.0"?'<button class="ghost" type="button" data-vehicle-detail data-make="'+esc(x.make)+'" data-model="'+esc(x.model)+'">مشاهده نسل‌ها و مشخصات موتور</button>':"";
   return '<article class="item"><h3>'+esc(x.make)+' · '+esc(x.model)+'</h3><p>'+esc(years)+'</p><p>'+depth+'</p><p class="muted">منبع: '+esc(x.source||"vehicle-makes-models")+' · '+esc(x.vehicle_kind||"car")+' · '+esc(x.body_type||"بدنه نامشخص")+'</p>'+detailButton+'</article>';
  }).join(""):empty("نتیجه‌ای پیدا نشد.");
  $("vehicleDetails").classList.add("hidden");
  catalogStatus("جست‌وجو در کاتالوگ‌های محلی و آفلاین انجام شد.");
 }catch(e){catalogStatus(e.message)}
}
function vehicleSpecText(value,unit="",digits=1){
 if(value===null||value===undefined||value==="")return "";
 const rendered=typeof value==="number"?epaNumber(value,digits):esc(value);
 return rendered+(unit?" "+unit:"");
}
function renderVehicleDetailRows(rows){
 if(!rows.length){$("vehicleDetailItems").innerHTML=empty("برای این مدل در دیتابیس فنی رکورد نسل یا موتور پیدا نشد.");return}
 $("vehicleDetailItems").innerHTML=rows.map((r,index)=>{
  const generation=r.generation||"نسل ثبت‌نشده";
  const years=(r.generation_year_start||r.model_year_start||"—")+" تا "+(r.generation_year_end||r.model_year_end||"—");
  const engine=r.engine_label||"گونه موتور در این رکورد ثبت نشده است";
  const fields=[
   ["نوع سوخت",r.fuel_type,""],["سیلندر",r.cylinders,"",0],["حجم موتور",r.displacement_cc,"cc",0],
   ["قدرت",r.power_hp,"hp",0],["گشتاور",r.torque_nm,"Nm",0],["گیربکس",r.transmission,""],
   ["محرک",r.drivetrain,""],["شتاب ۰ تا ۱۰۰",r.zero_to_hundred_s,"s",1],
   ["حداکثر سرعت",r.top_speed_kmh,"km/h",0],["مصرف ترکیبی ثبت‌شده",r.fuel_economy_combined_l100,"L/100km",1],
   ["طول",r.length_mm,"mm",0],["عرض",r.width_mm,"mm",0],["ارتفاع",r.height_mm,"mm",0],
   ["فاصله محوری",r.wheelbase_mm,"mm",0],["وزن خالص",r.curb_weight_kg,"kg",0]
  ].filter(x=>x[1]!==null&&x[1]!==undefined&&x[1]!=="");
  const specHtml=fields.map(x=>'<p><b>'+esc(x[0])+':</b> '+vehicleSpecText(x[1],x[2],x[3]===undefined?1:x[3])+'</p>').join("");
  const engineButton=r.engine_id!==null&&r.engine_id!==undefined?'<button class="ghost" type="button" data-engine-specs="'+esc(r.engine_id)+'">مشاهده مشخصات خام تکمیلی این موتور</button><div id="engineSpecs'+esc(r.engine_id)+'"></div>':"";
  return '<article class="item"><div class="item-head"><h3>'+esc(generation)+'</h3><span class="muted">'+esc(years)+'</span></div><h3>'+esc(engine)+'</h3>'+specHtml+engineButton+'<p class="muted">منبع رکورد: '+esc(r.source||"vehicle-makes-models · ODbL-1.0")+' · '+esc(r.source_attribution||"")+'</p></article>';
 }).join("");
}
async function openVehicleDetails(make,model){
 $("vehicleDetailTitle").textContent=make+" · "+model;
 $("vehicleDetailStatus").textContent="در حال خواندن نسل‌ها و گونه‌های موتور از دیتابیس محلی…";
 $("vehicleDetailItems").innerHTML="";
 $("vehicleDetails").classList.remove("hidden");
 $("vehicleDetails").scrollIntoView({behavior:"smooth",block:"start"});
 try{
  if(!window.SJBridge||!SJBridge.vehicleDetails)throw Error("جزئیات نسل و موتور فقط در نسخه Android دارای دیتابیس فنی در دسترس است.");
  const rows=JSON.parse(SJBridge.vehicleDetails(make,model));
  renderVehicleDetailRows(rows);
  $("vehicleDetailStatus").textContent=rows.length+" رکورد نسل/پیکربندی از دیتابیس محلی؛ حداکثر ۲۰۰ رکورد برای هر مدل نمایش داده می‌شود.";
 }catch(err){$("vehicleDetailStatus").textContent="دریافت جزئیات ناموفق بود: "+err.message}
}
async function loadVehicleEngineSpecs(engineId,button){
 const target=$("engineSpecs"+engineId);if(!target)return;
 if(target.dataset.loaded==="true"){
  target.classList.toggle("hidden");
  button.textContent=target.classList.contains("hidden")?"نمایش مشخصات تکمیلی":"پنهان‌کردن مشخصات تکمیلی";
  return;
 }
 button.disabled=true;button.textContent="در حال دریافت…";
 try{
  const rows=JSON.parse(SJBridge.vehicleEngineSpecs(String(engineId)));
  target.innerHTML=rows.length?'<div class="panel"><h3>مشخصات خام منبع برای موتور '+esc(engineId)+'</h3>'+rows.map(r=>'<p><b>'+esc(r.key)+':</b> '+esc(r.value??"—")+'</p>').join("")+'</div>':empty("مشخصه تکمیلی برای این موتور در جدول منبع ثبت نشده است.");
  target.dataset.loaded="true";
  button.disabled=false;
  button.textContent="پنهان‌کردن مشخصات تکمیلی";
 }catch(err){target.textContent="خواندن مشخصات تکمیلی ناموفق بود: "+err.message;button.disabled=false;button.textContent="تلاش دوباره"}
}
document.addEventListener("click",async e=>{
 const detail=e.target.closest("[data-vehicle-detail]");
 if(detail){await openVehicleDetails(detail.dataset.make,detail.dataset.model);return}
 const specs=e.target.closest("[data-engine-specs]");
 if(specs){await loadVehicleEngineSpecs(specs.dataset.engineSpecs,specs)}
});
$("closeVehicleDetails").onclick=()=>{$("vehicleDetails").classList.add("hidden")};
$("search").onclick=search;$("query").onkeydown=e=>{if(e.key==="Enter")search()};
function dbHealth(){
 try{
  const english=language==="en",locale=english?"en-US":"fa-IR";
  if(window.SJBridge){
   const d=JSON.parse(SJBridge.status());let label="";
   if(SJBridge.dataManifest){
    const m=JSON.parse(SJBridge.dataManifest());
    if(m.vehiclesdb&&m.obdex)label=Number(m.vehiclesdb.models||0).toLocaleString(locale)+(english?" reference models · ":" مدل مرجع · ")+Number(m.obdex.dtc_records||0).toLocaleString(locale)+(english?" generic DTC codes":" کد خطای عمومی");
    if(m.epa)label+=m.epa.available?" · "+Number(m.epa.records||0).toLocaleString(locale)+(english?" EPA configurations":" نسخه EPA"):(english?" · EPA temporarily unavailable":" · EPA موقتاً در دسترس نیست");
   }
   const engineState=d.database_installed?"دیتابیس نسل/موتور آماده":(d.database_installing?"دریافت دیتابیس فنی…":"دیتابیس نسل/موتور دریافت نشده");
   const engineStateLabel=english?(d.database_installed?"Generation / engine database ready":(d.database_installing?"Downloading technical database…":"Generation / engine database not installed")):engineState;
   $("dbState").textContent="● "+engineStateLabel+(label?" · "+label:"");
   return;
  }
  SJData.status().then(label=>$("dbState").textContent=label).catch(()=>fetch("/api/health").then(r=>r.json()).then(d=>$("dbState").textContent=d.database_installed?(english?"● Database ready":"● دیتابیس آماده"):(english?"● Database not installed":"● دیتابیس نصب نشده")).catch(()=>$("dbState").textContent=english?"● Database not installed":"● دیتابیس نصب نشده"));
 }catch(e){$("dbState").textContent=language==="en"?"● Error":"● خطا"}
}
window.SJRefreshStatus=()=>dbHealth();
$("retryVehicleDb").onclick=()=>{
 if(!window.SJBridge||!SJBridge.retryVehicleDatabase){catalogStatus("تلاش مجدد دیتابیس فنی در نسخه Android پشتیبانی می‌شود.");return}
 try{
  const d=JSON.parse(SJBridge.status());
  if(d.database_installed){catalogStatus("دیتابیس نسل و موتور قبلاً نصب و اعتبارسنجی شده است.");return}
  if(d.database_installing){catalogStatus("دریافت دیتابیس در حال انجام است؛ درخواست جدیدی در صف قرار ندادم.");return}
  catalogStatus("درخواست دریافت مجدد ثبت شد؛ وضعیت در نشانگر بالای برنامه به‌روزرسانی می‌شود.");
  SJBridge.retryVehicleDatabase();
 }catch(err){catalogStatus("ثبت درخواست مجدد ناموفق بود: "+err.message)}
};
$("language").onclick=()=>{language=language==="fa"?"en":"fa";document.documentElement.lang=language;document.documentElement.dir=language==="fa"?"rtl":"ltr";$("language").textContent=language==="fa"?"EN":"FA";document.querySelectorAll("[data-fa]").forEach(el=>el.textContent=el.dataset[language]);renderAll();dbHealth();if(document.querySelector("#workshop-team.active"))renderWorkshopTeam()};
const CORE_BACKUP_SCHEMA="sj-maintenance-backup";
const CORE_BACKUP_MAX_BYTES=10*1024*1024;
function createCoreBackupText(){
 const text=JSON.stringify({schema:CORE_BACKUP_SCHEMA,version:1,exportedAt:new Date().toISOString(),data},null,2);
 if(new Blob([text],{type:"application/json"}).size>CORE_BACKUP_MAX_BYTES)throw Error("حجم نسخه پشتیبان اصلی از سقف ۱۰ مگابایت بیشتر است؛ داده‌ها را در چند نسخه جداگانه صادر کن.");
 return text;
}
function validateCoreBackupData(value){
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("ساختار داده پشتیبان معتبر نیست.");
 const keys=["vehicles","services","reminders","inspections"];
 for(const key of keys){
  if(key==="inspections"&&value[key]===undefined)continue;
  if(!Array.isArray(value[key]))throw Error("بخش "+key+" در پشتیبان وجود ندارد یا معتبر نیست.");
  if(value[key].length>100000)throw Error("تعداد رکوردهای "+key+" از حد مجاز بیشتر است.");
  const ids=new Set();
  for(let i=0;i<value[key].length;i++){
   const row=value[key][i];
   if(!row||typeof row!=="object"||Array.isArray(row))throw Error("رکورد "+(i+1)+" در بخش "+key+" معتبر نیست.");
   if(typeof row.id!=="string"||!SAFE_ID.test(row.id))throw Error("شناسه رکورد "+(i+1)+" در بخش "+key+" معتبر نیست.");
   if(ids.has(row.id))throw Error("شناسه تکراری در بخش "+key+": "+row.id);
   ids.add(row.id);
   if(key==="vehicles"&&(typeof row.make!=="string"||typeof row.model!=="string"))throw Error("برند یا مدل خودرو در رکورد "+(i+1)+" معتبر نیست.");
   if(key==="services"&&(typeof row.vehicleId!=="string"||typeof row.type!=="string"))throw Error("سابقه سرویس شماره "+(i+1)+" معتبر نیست.");
   if(key==="reminders"&&(typeof row.vehicleId!=="string"||typeof row.title!=="string"))throw Error("یادآور شماره "+(i+1)+" معتبر نیست.");
   if(key==="inspections"){
    if(typeof row.vehicleId!=="string"||!row.vehicleId.trim()||typeof row.date!=="string"||!row.date.trim())throw Error("بازرسی شماره "+(i+1)+" خودرو یا تاریخ معتبر ندارد.");
    if(!row.checks||typeof row.checks!=="object"||Array.isArray(row.checks))throw Error("چک‌لیست بازرسی شماره "+(i+1)+" معتبر نیست.");
    for(const [check,status] of Object.entries(row.checks)){
     if(!Object.prototype.hasOwnProperty.call(inspectionLabels,check)||!Object.prototype.hasOwnProperty.call(inspectionStates,status))throw Error("وضعیت یک مورد در بازرسی شماره "+(i+1)+" معتبر نیست.");
    }
    if(row.notes!==undefined&&typeof row.notes!=="string")throw Error("یادداشت بازرسی شماره "+(i+1)+" معتبر نیست.");
   }
  }
 }
 const selectedVehicleId=value.selectedVehicleId===undefined?"":value.selectedVehicleId;
 if(typeof selectedVehicleId!=="string"||(selectedVehicleId&&(!SAFE_ID.test(selectedVehicleId)||!value.vehicles.some(vehicle=>vehicle.id===selectedVehicleId))))throw Error("خودروی فعال در نسخه پشتیبان معتبر نیست.");
 const extra={};
 for(const key of EXTRA_COLLECTIONS)extra[key]=validateExtraCollection(key,value[key]);
 const vehicleIds=new Set(value.vehicles.map(vehicle=>vehicle.id));
 for(const key of ["services","reminders","inspections","fuel","orders","diagnostics","ownershipExpenses"]){
  for(const [index,row] of (key==="services"?value.services:key==="reminders"?value.reminders:key==="inspections"?value.inspections||[]:extra[key]).entries()){
   if(typeof row.vehicleId==="string"&&row.vehicleId&&!vehicleIds.has(row.vehicleId))throw Error("رکورد "+(index+1)+" در بخش "+key+" به خودرویی اشاره می‌کند که وجود ندارد.");
  }
 }
 const expenseCategories=new Set(["insurance","tax","toll","tires","parts","parking","other"]);
 for(const [index,row] of extra.ownershipExpenses.entries()){
  const date=typeof row.date==="string"?row.date:"",parsed=new Date(date+"T00:00:00.000Z"),amount=Number(row.amount),odometer=row.odometer;
  if(!vehicleIds.has(row.vehicleId)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||!expenseCategories.has(row.category)||typeof row.title!=="string"||!row.title.trim()||row.title.length>160||!Number.isFinite(amount)||amount<=0||(odometer!==undefined&&odometer!==null&&odometer!==""&&(!Number.isFinite(Number(odometer))||Number(odometer)<0)))throw Error("هزینه مالکیت شماره "+(index+1)+" در نسخه پشتیبان معتبر نیست.");
 }
 return {vehicles:value.vehicles,services:value.services,reminders:value.reminders,inspections:value.inspections||[],selectedVehicleId,...extra};
}
function validateExtraCollection(key,rows){
 if(rows===undefined)return [];
 if(!Array.isArray(rows)||rows.length>100000)throw Error("بخش "+key+" در پشتیبان معتبر نیست.");
 const ids=new Set(),plain=v=>v===null||["string","number","boolean"].includes(typeof v)&&String(v).length<=5000,lineValue=v=>plain(v)||Array.isArray(v)&&v.length<=256&&v.every(plain);
 for(const row of rows){
  if(!row||typeof row!=="object"||Array.isArray(row)||typeof row.id!=="string"||!SAFE_ID.test(row.id)||ids.has(row.id))throw Error("رکورد نامعتبر یا تکراری در بخش "+key+".");
  ids.add(row.id);
  for(const [field,v] of Object.entries(row)){
   const lines=field==="lines"&&Array.isArray(v)&&v.length<=2400&&v.every(l=>l&&typeof l==="object"&&!Array.isArray(l)&&Object.values(l).every(lineValue));
   if(!plain(v)&&!lines)throw Error("فیلد نامعتبر در بخش "+key+".");
  }
 }
 return rows;
}
$("exportBtn").onclick=()=>{try{$("backupText").value=createCoreBackupText();$("backupStatus").textContent="متن پشتیبان آماده شد؛ می‌توانی آن را کپی یا بررسی کنی."}catch(err){$("backupStatus").textContent="ساخت پشتیبان ناموفق: "+err.message}};
$("downloadBackupBtn").onclick=()=>{
 try{
  const text=createCoreBackupText();
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");
  const filename="sj-maintenance-backup-"+stamp+".json";
  if(window.SJBridge&&SJBridge.saveJsonBackupFile){
   window.SJCoreBackupResult=raw=>{
    $("downloadBackupBtn").disabled=false;
    try{
     const result=JSON.parse(raw);
     $("backupStatus").textContent=result.ok
      ?"فایل پشتیبان در محل انتخاب‌شده ذخیره شد؛ آن را در محل امن دیگری هم نگه دار."
      :(result.cancelled?"ذخیره فایل لغو شد.":("ذخیره فایل ناموفق بود: "+(result.message||"خطای نامشخص")));
    }catch(err){$("backupStatus").textContent="پاسخ ذخیره فایل قابل‌خواندن نیست: "+err.message}
   };
   $("downloadBackupBtn").disabled=true;
   if(!SJBridge.saveJsonBackupFile(filename,text,"SJCoreBackupResult")){
    $("downloadBackupBtn").disabled=false;
    throw Error("Android نتوانست پنجره انتخاب محل ذخیره را باز کند.");
   }
   $("backupStatus").textContent="محل ذخیره فایل را در پنجره Android انتخاب کن…";
  }else{
   downloadJsonFile(filename,text);
   $("backupStatus").textContent="فایل پشتیبان JSON برای دانلود آماده شد. آن را خارج از دستگاه و در محل امن نگه دار.";
  }
 }catch(err){$("backupStatus").textContent="ساخت فایل پشتیبان ناموفق بود: "+err.message}
};
$("copyBackup").onclick=()=>{try{const t=$("backupText").value||createCoreBackupText();$("backupText").value=t;if(window.SJBridge){SJBridge.copyBackup(t);$("backupStatus").textContent="متن پشتیبان در کلیپ‌بورد کپی شد."}else navigator.clipboard.writeText(t).then(()=>$("backupStatus").textContent="کپی شد.").catch(()=>$("backupStatus").textContent="متن را دستی کپی کن.")}catch(err){$("backupStatus").textContent="کپی پشتیبان ناموفق: "+err.message}};
$("importFile").onchange=async e=>{
 const file=e.target.files&&e.target.files[0];if(!file)return;
 try{
  if(file.size>CORE_BACKUP_MAX_BYTES)throw Error("حجم فایل پشتیبان از سقف ۱۰ مگابایت بیشتر است.");
  const backup=JSON.parse(await file.text());
  if(backup.schema!==CORE_BACKUP_SCHEMA||backup.version!==1)throw Error("نسخه یا قالب فایل پشتیبان پشتیبانی نمی‌شود.");
  const candidate=validateCoreBackupData(backup.data);
  const count=candidate.vehicles.length+candidate.services.length+candidate.reminders.length+candidate.inspections.length;
  if(!confirm("اطلاعات فعلی با "+count+" رکورد موجود در فایل جایگزین شود؟ قبل از تأیید، از اطلاعات فعلی پشتیبان بگیر."))return;
  const previousData=data;
  data=candidate;
  if(!save()){data=previousData;renderAll();$("backupStatus").textContent="بازیابی انجام نشد؛ اطلاعات قبلی حفظ شد.";return}
  $("backupStatus").textContent="بازیابی "+count+" رکورد انجام و در حافظه ذخیره شد.";
 }catch(err){$("backupStatus").textContent="بازیابی ناموفق: "+err.message}
 finally{e.target.value=""}
};

/* The Android bridge already returns arrays; other sources may return JSON text. */
function dtcJson(value){if(Array.isArray(value))return value;try{return JSON.parse(value||"[]")}catch{return []}}
function renderDtcRows(rows){
 if(!rows.length){$("dtcResults").innerHTML=empty("برای این عبارت کدی پیدا نشد.");return}
 $("dtcResults").innerHTML=rows.map(r=>{
  const causes=dtcJson(r.causes).map(x=>"<li>"+esc((x.label&&x.label.en)||x.id||"")+" <span class=\"muted\">("+esc(x.likelihood||"")+")</span></li>").join("");
  const symptoms=dtcJson(r.symptoms).map(x=>"<li>"+esc(x.en||"")+"</li>").join("");
  const sources=dtcJson(r.sources).filter(x=>/^https:\/\//i.test(x)).map(x=>"<li><a href=\""+esc(x)+"\" target=\"_blank\" rel=\"noopener noreferrer\">"+esc(x)+"</a></li>").join("");
  const comps=dtcJson(r.components).map(esc).join(" · ");
  return "<article class=\"item\"><div class=\"item-head\"><h3>"+esc(r.code)+" · "+esc(r.title_en)+"</h3><span class=\"muted\">"+esc(r.reviewed||"")+"</span></div><p>"+esc(r.description_en)+"</p><p><b>اجزای مرتبط:</b> "+comps+"</p><details><summary>علت‌های محتمل و علائم</summary><ul>"+causes+symptoms+"</ul></details><details><summary>منابع اصلی</summary><ul>"+sources+"</ul></details><p class=\"muted\">OBDex · CC0-1.0 · داده عمومی OBD-II؛ پیش از تعویض قطعه، تست‌های تشخیصی و اطلاعات سازنده را بررسی کنید.</p></article>";
 }).join("");
}
$("dtcForm").onsubmit=e=>{
 e.preventDefault();const q=$("dtcQuery").value.trim();
 if(q.length<2){$("dtcStatus").textContent="حداقل دو نویسه وارد کنید.";return}
 if(!window.SJBridge){$("dtcStatus").textContent="در حال جست‌وجو…";SJData.searchDtc(q).then(rows=>{renderDtcRows(rows);$("dtcStatus").textContent=rows.length+" نتیجه از بانک عمومی OBDex."}).catch(err=>$("dtcStatus").textContent=err.message);return}
 if(!SJBridge.searchDtc){$("dtcStatus").textContent="این نسخه جست‌وجوی کد خطا ندارد.";return}
 try{const state=JSON.parse(SJBridge.status());if(!state.diagnostic_database_installed){$("dtcStatus").textContent="بانک DTC هنوز نصب یا اعتبارسنجی نشده است. APK را با اتصال اینترنت اجرا کنید و دوباره تلاش کنید.";return}}catch(err){$("dtcStatus").textContent="وضعیت بانک فنی قابل بررسی نیست: "+err.message;return}
 $("dtcStatus").textContent="در حال جست‌وجو در بانک آفلاین…";
 try{const rows=JSON.parse(SJBridge.searchDtc(q));renderDtcRows(rows);$("dtcStatus").textContent=rows.length+" نتیجه از بانک عمومی OBDex."}
 catch(err){$("dtcStatus").textContent="خطا در جست‌وجوی دیتابیس: "+err.message}
};

function renderPidRows(rows){
 if(!rows.length){$("pidResults").innerHTML=empty("پارامتری پیدا نشد.");return}
 $("pidResults").innerHTML=rows.map(r=>{
  const sources=dtcJson(r.sources).filter(x=>/^https:\/\//i.test(x)).map(x=>"<a href=\""+esc(x)+"\" target=\"_blank\" rel=\"noopener noreferrer\">منبع</a>").join(" · ");
  const range=Array.isArray(r.range)?r.range.join(" تا "):"ثبت نشده";
  return "<article class=\"item\"><div class=\"item-head\"><h3>Mode "+esc(r.mode)+" · PID "+esc(r.pid)+" · "+esc(r.name_en)+"</h3><span class=\"muted\">"+esc(r.unit||"بدون واحد")+"</span></div><p>"+esc(r.name_de||"")+"</p><p>طول پاسخ: "+esc(r.bytes||"—")+" بایت · فرمول: "+esc(r.formula||"تعریف نشده")+" · بازه: "+esc(range)+"</p><p>"+sources+"</p></article>";
 }).join("");
}
$("pidForm").onsubmit=e=>{
 e.preventDefault();const q=$("pidQuery").value.trim();
 if(q.length<1){$("pidStatus").textContent="کد یا نام پارامتر را وارد کنید.";return}
 if(!window.SJBridge){SJData.searchPid(q).then(rows=>{renderPidRows(rows);$("pidStatus").textContent=rows.length+" پارامتر در بانک آفلاین."}).catch(err=>$("pidStatus").textContent=err.message);return}
 if(!SJBridge.searchPid){$("pidStatus").textContent="این نسخه جست‌وجوی PID ندارد.";return}
 try{const state=JSON.parse(SJBridge.status());if(!state.diagnostic_database_installed){$("pidStatus").textContent="بانک فنی هنوز نصب نشده است.";return}const rows=JSON.parse(SJBridge.searchPid(q));renderPidRows(rows);$("pidStatus").textContent=rows.length+" پارامتر در بانک آفلاین."}
 catch(err){$("pidStatus").textContent="خطا: "+err.message}
};

function showJson(obj){return '<pre class="raw">'+esc(JSON.stringify(obj,null,2))+'</pre>'}
function renderNhtsaComplaints(data,error){
 if(error)return '<article class="item"><h3>گزارش شکایت مالکان NHTSA</h3><p>دریافت این بخش ناموفق بود: '+esc(error)+'</p></article>';
 if(!data)return '<article class="item"><h3>گزارش شکایت مالکان NHTSA</h3><p>داده‌ای از سرویس دریافت نشد.</p></article>';
 const rows=Array.isArray(data.results)?data.results:[];
 const count=Number.isFinite(Number(data.count))?Number(data.count):rows.length;
 const items=rows.slice(0,8).map(x=>{
  const facts=[['گزارش ODI',x.odiNumber],['سازنده گزارش‌شده',x.manufacturer],['تاریخ ثبت',x.dateComplaintFiled],['تاریخ رخداد',x.dateOfIncident],['تصادف',x.crash],['آتش‌سوزی',x.fire],['آسیب‌دیدگان',x.numberOfInjuries],['فوتی‌ها',x.numberOfDeaths],['بخش خودرو',x.components]];
  return '<div class="item"><div class="item-head"><h3>گزارش '+esc(x.odiNumber||'NHTSA ODI')+'</h3></div>'+facts.filter(y=>y[1]!==undefined&&y[1]!==null&&String(y[1])!=='').map(y=>'<p><b>'+esc(y[0])+':</b> '+esc(y[1])+'</p>').join('')+(x.summary?'<p>'+esc(String(x.summary).slice(0,700))+'</p>':'')+'</div>';
 }).join('');
 return '<article class="item"><h3>شکایت‌های ثبت‌شده مالکان (NHTSA ODI)</h3><p><b>'+count+'</b> گزارش در پایگاه برای ترکیب سال/برند/مدل انتخاب‌شده ثبت شده است. '+(data.truncated||rows.length>8?'نمایش حداکثر ۸ نمونه از گزارش‌ها؛ برای مشاهده همه موارد باید به پایگاه رسمی NHTSA مراجعه شود.':'')+'</p><p class="muted">این آمار مخصوص بازار آمریکا است؛ شکایت‌ها گزارش کاربران‌اند و به‌تنهایی خرابی تأییدشده، نرخ خرابی یا فراخوان فعال این خودرو را اثبات نمی‌کنند.</p></article>'+(items||'<article class="item"><p>برای این ترکیب، گزارشی در پاسخ فعلی برنگشت؛ این به معنی نبود ایراد یا فراخوان در سایر منابع نیست.</p></article>');
}
window.SJVinResult=function(raw){
 let r;try{r=JSON.parse(raw)}catch(e){$("vinStatus").textContent="پاسخ سرویس قابل‌خواندن نیست.";return}
 if(!r.ok){$("vinStatus").textContent="خطا: "+(r.error||"نامشخص");return}
 const v=r.decoded||{};
 const fields=[["سازنده",v.Make],["مدل",v.Model],["سال مدل",v.ModelYear],["تیپ",v.Trim],["نوع بدنه",v.BodyClass],["موتور",v.EngineModel],["حجم موتور (لیتر)",v.DisplacementL],["سیلندر",v.EngineCylinders],["سوخت",v.FuelTypePrimary],["کشور سازنده",v.PlantCountry],["گیربکس",v.TransmissionStyle]];
 $("vinResult").innerHTML='<article class="item"><h3>'+esc((v.ModelYear||"")+" "+(v.Make||"")+" "+(v.Model||""))+'</h3>'+fields.filter(x=>x[1]).map(x=>'<p><b>'+esc(x[0])+':</b> '+esc(x[1])+'</p>').join("")+'</article><article class="item"><h3>فراخوان‌های ایمنی NHTSA</h3>'+showJson(r.recalls||r.recallLookupError||"داده‌ای برنگشت.")+'</article>'+renderNhtsaComplaints(r.complaints,r.complaintLookupError)+'<article class="item"><p>'+esc(r.disclaimer||"")+'</p></article>';
 $("vinStatus").textContent="رمزگشایی انجام شد؛ جزئیات را با مشخصات بازار و برچسب خودرو تطبیق دهید.";
};
$("vinForm").onsubmit=e=>{e.preventDefault();const vin=new FormData(e.target).get("vin").trim().toUpperCase();$("vinStatus").textContent="در حال ارتباط با NHTSA…";$("vinResult").innerHTML="";if(window.SJBridge){SJBridge.decodeVin(vin,"SJVinResult")}else{$("vinStatus").textContent="رمزگشایی VIN در نسخه وب سرور فعال نیست؛ از APK اندروید استفاده کنید."}};
let obdProtocolReady=false;
let obdRequestQueue=Promise.resolve();
let obdSnapshotInProgress=false;
let liveDataRunning=false;
let liveDataHistory=[];
let activeDiagnosticSession=null;
let currentDetectedVin=null;
let obdIdentityReadState="not_read";
let obdVehicleBindingConfirmed=false;
let obdSupportedPidList=[];
const MAX_DIAGNOSTIC_SAMPLES=2400;
function obdCall(command){
 const execute=()=>new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("پاسخی از آداپتور دریافت نشد.")),command==="0902"?10000:6500);
  window.SJObdCommandResult=raw=>{clearTimeout(timer);try{const r=JSON.parse(raw);if(!r.ok)reject(Error(r.error||"OBD error"));else resolve(r.response||"")}catch(e){reject(e)}};
  try{SJBridge.sendObdCommand(command,"SJObdCommandResult")}catch(e){clearTimeout(timer);reject(e)}
 });
 const task=obdRequestQueue.then(execute,execute);
 obdRequestQueue=task.then(()=>undefined,()=>undefined);
 return task;
}
function setLiveDataStatus(message){const el=$("liveDataStatus");if(el)el.textContent=message}
function fillObdVehicleSelect(){
 const select=$("obdVehicle");if(!select)return;
 normalizeSelectedVehicle();
 select.innerHTML='<option value="">انتخاب خودرو</option>'+data.vehicles.map(v=>{const customer=data.customers.find(x=>x.id===v.customerId);return '<option value="'+esc(v.id)+'">'+esc(v.make+" "+v.model+" "+(v.year||"")+(customer?" · "+customer.name:"")+(v.vin?" · VIN …"+String(v.vin).slice(-4):""))+'</option>'}).join("");
 select.value=data.selectedVehicleId||"";
}
function renderDiagnosticHistory(){
 const target=$("diagnosticHistory");if(!target)return;
 const rows=Array.isArray(data.diagnostics)?data.diagnostics:[];
 const ordered=rows.slice().sort((a,b)=>String(b.startedAt||"").localeCompare(String(a.startedAt||"")));
 target.innerHTML=ordered.length?ordered.map(session=>{
  const vehicle=data.vehicles.find(v=>v.id===session.vehicleId);
  const started=session.startedAt?new Date(session.startedAt).toLocaleString(language==="fa"?"fa-IR":"en-US"):"—";
  const ended=session.endedAt?new Date(session.endedAt).toLocaleString(language==="fa"?"fa-IR":"en-US"):"در حال اجرا";
  const sampleCount=Array.isArray(session.lines)?session.lines.filter(x=>x.eventType==="sample").length:0;
  const eventCount=Array.isArray(session.lines)?session.lines.filter(x=>x.eventType&&x.eventType!=="sample").length:0;
  return '<article class="item"><div class="item-head"><h3>'+esc(vehicle?vehicle.make+" "+vehicle.model:"خودروی حذف‌شده")+'</h3><button class="danger" data-delete-diagnostic="'+esc(session.id)+'">حذف</button></div><p>شروع: '+esc(started)+' · پایان: '+esc(ended)+'</p><p>آداپتور: '+esc(session.adapter||"نامشخص")+' · انتقال: '+esc(session.transport||"نامشخص")+'</p><p>نمونه‌های ثبت‌شده: '+money(sampleCount)+' · رویدادهای دیاگ: '+money(eventCount)+' · وضعیت: '+esc(session.status||"نامشخص")+'</p></article>';
 }).join(""):empty("هنوز جلسه دیاگی ثبت نشده است.");
}
function createDiagnosticSession(){
 const vehicleId=$("obdVehicle")&&$("obdVehicle").value;
 if(!vehicleId||!data.vehicles.some(v=>v.id===vehicleId))throw Error("برای ثبت تاریخچه، ابتدا خودرو را انتخاب کن.");
 if(!obdVehicleBindingConfirmed)throw Error("هویت خودرو برای این اتصال تأیید نشده است. ابتدا VIN را از ECU تشخیص بده یا خودرو را دستی انتخاب و تأیید کن.");
 const option=$("obdDevices")&&$("obdDevices").selectedOptions[0];
 return {
  id:uid(),vehicleId,startedAt:new Date().toISOString(),endedAt:null,
  adapter:option?option.textContent:"ELM327",
  transport:"Bluetooth Classic SPP",vehicleVin:currentDetectedVin||data.vehicles.find(v=>v.id===vehicleId)?.vin||"",identityMethod:currentDetectedVin?"obd_mode09_vin":obdIdentityReadState==="unavailable"?"manual_selection_vin_unavailable":"manual_selection",status:"running",lines:[]
 };
}
function finishDiagnosticSession(status){
 if(!activeDiagnosticSession)return;
 activeDiagnosticSession.endedAt=new Date().toISOString();
 activeDiagnosticSession.status=status||"completed";
 activeDiagnosticSession=null;
 save();
}
function recordDiagnosticEvent(eventType,values){
 let ownSession=false;
 if(!activeDiagnosticSession){
  try{activeDiagnosticSession=createDiagnosticSession();data.diagnostics.push(activeDiagnosticSession);ownSession=true}
  catch(e){setLiveDataStatus(e.message);return}
 }
 activeDiagnosticSession.lines.push({eventType,capturedAt:new Date().toISOString(),...values});
 if(activeDiagnosticSession.lines.length>MAX_DIAGNOSTIC_SAMPLES)activeDiagnosticSession.lines.shift();
 if(ownSession)finishDiagnosticSession("completed");else save();
}
function stopLiveDataMonitor(message){
 liveDataRunning=false;
 if(activeDiagnosticSession)finishDiagnosticSession("stopped");
 const start=$("startLiveData"),stop=$("stopLiveData");
 if(start)start.disabled=!obdProtocolReady;if(stop)stop.disabled=true;
 if(message)setLiveDataStatus(message)
}
document.addEventListener("click",e=>{
 const button=e.target.closest("[data-delete-diagnostic]");
 if(!button)return;
 if(!confirm("جلسه دیاگ و تمام نمونه‌های زمانی آن حذف شود؟"))return;
 data.diagnostics=data.diagnostics.filter(x=>x.id!==button.dataset.deleteDiagnostic);
 save();
});
function setObdIdentityStatus(message){const el=$("obdIdentityStatus");if(el)el.textContent=message}
function updateObdCapabilityControls(){const scan=$("scanSupportedPids"),read=$("readSupportedPids");const ready=obdProtocolReady&&obdVehicleBindingConfirmed;if(scan)scan.disabled=!ready;if(read)read.disabled=!ready||!obdSupportedPidList.length}
function setObdVehicleChoice(id){const select=$("obdVehicle");if(select)select.value=id||""}
async function identifyConnectedVehicle(){
 const button=$("readVehicleIdentity"),bind=$("bindDetectedVin"),select=$("obdVehicle");
 if(!obdProtocolReady||!window.SJVehicleIdentity)return;
 if(button)button.disabled=true;if(bind)bind.classList.add("hidden");
 currentDetectedVin=null;obdIdentityReadState="reading";obdVehicleBindingConfirmed=false;obdSupportedPidList=[];updateObdCapabilityControls();$("obdCapabilityResults").innerHTML="";$("obdCapabilityStatus").textContent="برای خودروی فعلی باید قابلیت‌ها دوباره اسکن شوند.";setObdVehicleChoice("");
 setObdIdentityStatus("در حال خواندن VIN از ECU با OBD-II Mode 09 PID 02؛ این عملیات فقط‌خواندنی است…");
 try{
  const raw=await obdCall("0902");
  const parsed=SJVehicleIdentity.parseMode09Vin(raw);
  if(!parsed){
   obdIdentityReadState="unavailable";
   setObdIdentityStatus("ECU یک VIN معتبر برنگرداند یا Mode 09 PID 02 را پشتیبانی نمی‌کند. این موضوع طبیعی است؛ VIN حدس زده نمی‌شود. خودرو را از فهرست انتخاب و دستی تأیید کن.");
   return;
  }
  if(parsed.ambiguous){
   obdIdentityReadState="ambiguous";
   setObdIdentityStatus("چند VIN متفاوت از ECUها دریافت شد؛ انتخاب خودکار متوقف شد. خودرو را از روی VIN روی بدنه/مدارک بررسی و دستی تأیید کن.");
   return;
  }
  currentDetectedVin=parsed.vin;obdIdentityReadState="matched";
  const matches=data.vehicles.filter(v=>SJVehicleIdentity.normalizeVin(v.vin)===currentDetectedVin);
  if(matches.length===1){
   const vehicle=matches[0];obdVehicleBindingConfirmed=true;data.selectedVehicleId=vehicle.id;setObdVehicleChoice(vehicle.id);updateObdCapabilityControls();
   if(!save())throw Error("ذخیره انتخاب خودرو ناموفق بود.");
   setObdIdentityStatus("خودرو به‌صورت خودکار و با تطبیق VIN شناسایی شد: "+vehicle.make+" "+vehicle.model+" · VIN …"+currentDetectedVin.slice(-4)+". داده‌های این جلسه فقط به همین خودرو متصل می‌شوند.");
  }else if(matches.length>1){
   obdVehicleBindingConfirmed=false;obdIdentityReadState="duplicate";
   setObdIdentityStatus("این VIN در چند پرونده ثبت شده است. برای جلوگیری از اختلاط سوابق، تشخیص خودکار متوقف شد؛ ابتدا پرونده‌های تکراری را اصلاح کن.");
  }else{
   obdVehicleBindingConfirmed=false;obdIdentityReadState="unregistered";
   setObdIdentityStatus("VIN از ECU خوانده شد اما در گاراژ ثبت نشده است: …"+currentDetectedVin.slice(-4)+". خودروی صحیح را از فهرست انتخاب و دکمه «تطبیق VIN» را بزن؛ هیچ پرونده‌ای خودکار تغییر نمی‌کند.");
   if(bind)bind.classList.remove("hidden");
  }
 }catch(error){
  obdIdentityReadState="unavailable";obdVehicleBindingConfirmed=false;
  setObdIdentityStatus("خواندن VIN ناموفق بود: "+error.message+". برای خودروهایی که VIN را از OBD ارائه نمی‌کنند، انتخاب دستی و تأیید خودرو لازم است.");
 }finally{if(button)button.disabled=!obdProtocolReady;updateObdCapabilityControls()}
}
window.SJObdConnectionResult=function(raw){try{const r=JSON.parse(raw);obdProtocolReady=!!r.ok&&r.protocolReady===true;$("obdStatus").textContent=r.state||"بدون وضعیت";if(r.ok)$("obdStatus").textContent=(r.protocolReady?"آداپتور آماده است":"بلوتوث برقرار است؛ پروتکل تأیید نشده")+" · "+(r.device||r.address)+" · "+r.state;const start=$("startLiveData");if(start)start.disabled=!obdProtocolReady;updateObdCapabilityControls();const identify=$("readVehicleIdentity");if(identify)identify.disabled=!obdProtocolReady;if(obdProtocolReady)identifyConnectedVehicle();else{obdVehicleBindingConfirmed=false;stopLiveDataMonitor("برای شروع پایش، اتصال و راه‌اندازی ELM327 باید تأیید شود.");setObdIdentityStatus("اتصال OBD آماده نیست؛ هیچ خودرویی به این اتصال نسبت داده نمی‌شود.")}}catch(e){obdProtocolReady=false;obdVehicleBindingConfirmed=false;stopLiveDataMonitor("پاسخ اتصال قابل‌خواندن نیست: "+e.message);$("obdStatus").textContent="پاسخ اتصال نامعتبر است."}};
$("readVehicleIdentity").onclick=()=>identifyConnectedVehicle();
$("obdVehicle").onchange=e=>{
 const id=e.target.value||"";const vehicle=data.vehicles.find(v=>v.id===id);
 obdVehicleBindingConfirmed=false;
 if(!vehicle){if($("bindDetectedVin"))$("bindDetectedVin").classList.add("hidden");return}
 if(currentDetectedVin){
  obdSupportedPidList=[];updateObdCapabilityControls();$("obdCapabilityResults").innerHTML="";$("obdCapabilityStatus").textContent="خودرو تغییر کرده؛ اسکن PID قبلی پاک شد.";
  const other=data.vehicles.find(v=>v.id!==id&&SJVehicleIdentity.normalizeVin(v.vin)===currentDetectedVin);
  if(other){setObdVehicleChoice("");setObdIdentityStatus("VIN در پرونده دیگری ثبت شده است؛ انتخاب فعلی رد شد.");return}
  if(vehicle.vin&&SJVehicleIdentity.normalizeVin(vehicle.vin)!==currentDetectedVin){setObdVehicleChoice("");setObdIdentityStatus("VIN خودروی انتخاب‌شده با VIN دریافتی ECU متفاوت است؛ این دو خودرو را به هم متصل نمی‌کنیم.");return}
  if(vehicle.vin&&SJVehicleIdentity.normalizeVin(vehicle.vin)===currentDetectedVin){
   obdVehicleBindingConfirmed=true;data.selectedVehicleId=id;if(save()){updateObdCapabilityControls();setObdIdentityStatus("VIN با پرونده انتخاب‌شده مطابقت دارد؛ هویت خودرو تأیید شد.")}else{obdVehicleBindingConfirmed=false;updateObdCapabilityControls()}return
  }
  if($("bindDetectedVin"))$("bindDetectedVin").classList.remove("hidden");
  setObdIdentityStatus("VIN تشخیص داده‌شده هنوز به این پرونده متصل نشده است. برای ثبت پیوند، دکمه تطبیق VIN را بزن.");
  return
 }
 obdSupportedPidList=[];updateObdCapabilityControls();$("obdCapabilityResults").innerHTML="";$("obdCapabilityStatus").textContent="خودرو تغییر کرده؛ اسکن PID قبلی پاک شد.";
 const warning=obdIdentityReadState==="ambiguous"?"چند VIN متفاوت از ECU برگشت؛ تطبیق خودکار ممکن نیست. ":"VIN از ECU در دسترس نبود. ";
 if(!confirm(warning+"آیا تأیید می‌کنی اتصال فعلی متعلق به "+vehicle.make+" "+vehicle.model+" است؟")){setObdVehicleChoice("");return}
 obdVehicleBindingConfirmed=true;data.selectedVehicleId=id;
 if(save()){updateObdCapabilityControls();setObdIdentityStatus("خودرو با انتخاب دستی شما برای این جلسه تأیید شد؛ VIN از ECU تأیید نشده است.")}else{obdVehicleBindingConfirmed=false;updateObdCapabilityControls()}
};
$("bindDetectedVin").onclick=()=>{
 const id=$("obdVehicle").value||"",vehicle=data.vehicles.find(v=>v.id===id);
 if(!currentDetectedVin||!vehicle){setObdIdentityStatus("ابتدا VIN را از ECU بخوان و خودروی صحیح را انتخاب کن.");return}
 if(data.vehicles.some(v=>v.id!==id&&SJVehicleIdentity.normalizeVin(v.vin)===currentDetectedVin)){setObdIdentityStatus("این VIN قبلاً به پرونده دیگری متصل شده است.");return}
 if(vehicle.vin&&SJVehicleIdentity.normalizeVin(vehicle.vin)!==currentDetectedVin){setObdIdentityStatus("VIN پرونده با VIN دریافتی متفاوت است؛ ثبت پیوند لغو شد.");return}
 if(!confirm("VIN …"+currentDetectedVin.slice(-4)+" به پرونده "+vehicle.make+" "+vehicle.model+" متصل شود؟ مطمئن شو این همان خودرو است."))return;
 vehicle.vin=currentDetectedVin;vehicle.vinSource="obd_mode09";vehicle.vinVerifiedAt=new Date().toISOString();
 obdVehicleBindingConfirmed=true;data.selectedVehicleId=id;
 if(save()){if($("bindDetectedVin"))$("bindDetectedVin").classList.add("hidden");updateObdCapabilityControls();setObdIdentityStatus("VIN با تأیید شما به پرونده خودرو متصل شد؛ جلسات بعدی این خودرو به‌صورت خودکار شناسایی می‌شوند.")}else{obdVehicleBindingConfirmed=false;updateObdCapabilityControls()}
};
function renderObdCapabilityResults(rows,summary){
 const host=$("obdCapabilityResults");if(!host)return;
 const table=rows.length?'<div class="table-wrap"><table><thead><tr><th>PID</th><th>پارامتر</th><th>مقدار</th><th>واحد</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.pid)+'</td><td>'+esc(x.name)+'</td><td>'+esc(x.value)+'</td><td>'+esc(x.unit)+'</td></tr>').join("")+'</tbody></table></div>':empty("برای این ECU مقدار قابل‌خواندن از فهرست عمومی پیدا نشد.");
 host.innerHTML='<article class="item"><p>'+esc(summary)+'</p>'+table+'</article>';
}
$("scanSupportedPids").onclick=async()=>{
 if(!obdProtocolReady||!obdVehicleBindingConfirmed){$("obdCapabilityStatus").textContent="ابتدا اتصال و هویت خودرو را تأیید کن.";return}
 const button=$("scanSupportedPids");button.disabled=true;$("readSupportedPids").disabled=true;
 obdSupportedPidList=[];$("obdCapabilityResults").innerHTML="";
 let session;
 try{
  session=createDiagnosticSession();activeDiagnosticSession=session;data.diagnostics.push(session);
  if(!save())throw Error("ذخیره شروع جلسه اسکن ناموفق بود.");
  const found=new Set(),ranges=[];let queried=0;
  for(const base of [0x00,0x20,0x40,0x60,0x80,0xA0,0xC0,0xE0]){
   const range=base.toString(16).padStart(2,"0").toUpperCase();
   $("obdCapabilityStatus").textContent="در حال بررسی محدوده PID "+range+"؛ فقط bitmapهای استاندارد خوانده می‌شوند…";
   const raw=await obdCall("01"+range);queried++;
   const parsed=SJObdCapabilities.parseSupportBitmap(raw,base);
   if(!parsed){if(base===0)throw Error("ECU به درخواست پشتیبانی PID 01 00 پاسخ معتبر نداد.");break}
   parsed.supported.forEach(pid=>found.add(pid));ranges.push({base,raw:parsed.raw});
   if(!parsed.next)break;
  }
  obdSupportedPidList=[...found].sort((a,b)=>a-b);
  const known=SJObdCapabilities.knownSupportedPids(obdSupportedPidList);
  session.lines.push({eventType:"supported-pid-discovery",capturedAt:new Date().toISOString(),supportedPids:obdSupportedPidList.map(x=>x.toString(16).padStart(2,"0").toUpperCase()),ranges:ranges.map(x=>x.base.toString(16).padStart(2,"0").toUpperCase()+":"+x.raw)});
  finishDiagnosticSession("capability_scan_completed");
  const label=obdSupportedPidList.map(x=>x.toString(16).padStart(2,"0").toUpperCase());
  $("obdCapabilityStatus").textContent=label.length+" PID استاندارد توسط ECU اعلام شده؛ "+known.length+" مورد از آن‌ها در SJ رمزگشایی داده دارند. "+queried+" محدوده بررسی شد.";
  renderObdCapabilityResults(known.map(x=>({pid:x.pid,name:x.name,value:"پشتیبانی اعلام‌شده",unit:"—"})),"فهرست قابلیت‌های اعلام‌شده ECU؛ پشتیبانی bitmap تضمین نمی‌کند که هر درخواست در همه شرایط پاسخ دهد.");
  $("readSupportedPids").disabled=!known.length||!obdVehicleBindingConfirmed;
 }catch(error){
  if(session&&activeDiagnosticSession)finishDiagnosticSession("capability_scan_partial");
  $("obdCapabilityStatus").textContent="اسکن قابلیت‌ها کامل نشد: "+error.message;
 }finally{button.disabled=!obdProtocolReady||!obdVehicleBindingConfirmed;updateObdCapabilityControls()}
};
$("readSupportedPids").onclick=async()=>{
 if(!obdProtocolReady||!obdVehicleBindingConfirmed||!obdSupportedPidList.length){$("obdCapabilityStatus").textContent="ابتدا اسکن قابلیت‌های ECU را اجرا کن.";return}
 const button=$("readSupportedPids");button.disabled=true;
 let session;const values=[],failed=[];const known=SJObdCapabilities.knownSupportedPids(obdSupportedPidList).slice(0,20);
 try{
  session=createDiagnosticSession();activeDiagnosticSession=session;data.diagnostics.push(session);
  if(!save())throw Error("ذخیره شروع جلسه دریافت داده ناموفق بود.");
  for(let i=0;i<known.length;i++){
   const spec=known[i],pid=spec.pid,pidHex=Number(pid).toString(16).padStart(2,"0").toUpperCase();
   $("obdCapabilityStatus").textContent="خواندن داده "+(i+1)+" از "+known.length+" · PID "+pidHex+"…";
   try{
    const raw=await obdCall("01"+pidHex),decoded=SJObdCapabilities.decodeKnownPid(raw,spec.pid);
    if(!decoded){failed.push(pid);continue}
    const row={...decoded,value:typeof decoded.value==="number"?Number(decoded.value.toFixed(3)):decoded.value};
    values.push(row);
    session.lines.push({eventType:"supported-pid-sample",capturedAt:new Date().toISOString(),...row,raw});
    if(session.lines.length%5===0)save();
   }catch(error){failed.push(pid);session.lines.push({eventType:"supported-pid-no-response",capturedAt:new Date().toISOString(),pid,error:error.message})}
  }
  finishDiagnosticSession("supported_pid_read_completed");
  const skipped=SJObdCapabilities.knownSupportedPids(obdSupportedPidList).length-known.length;
  $("obdCapabilityStatus").textContent=values.length+" مقدار واقعی خوانده شد؛ "+failed.length+" PID پاسخ معتبر نداد؛ "+skipped+" مورد به‌دلیل سقف این نوبت خوانده نشد.";
  renderObdCapabilityResults(values.map(x=>({...x,value:typeof x.value==="number"?x.value.toLocaleString(language==="fa"?"fa-IR":"en-US",{maximumFractionDigits:3}):x.value})),
   "داده‌های Mode 01 فقط از PIDهای اعلام‌شده توسط ECU درخواست شده‌اند. نبود پاسخ یا مقدار غیرعادی به‌معنی خرابی قطعه نیست.");
 }catch(error){
  if(session&&activeDiagnosticSession)finishDiagnosticSession("supported_pid_read_partial");
  $("obdCapabilityStatus").textContent="خواندن داده‌ها کامل نشد: "+error.message;
 }finally{button.disabled=!obdProtocolReady||!obdVehicleBindingConfirmed||!obdSupportedPidList.length}
};
window.SJBleDiscoveryResult = raw => {
 const button=$("scanBleDevices"), status=$("bleDiscoveryStatus"), target=$("bleDiscoveryResults");
 if(button)button.disabled=false;
 try{
  const result=typeof raw==="string"?JSON.parse(raw):raw;
  if(!result||result.ok!==true){
   if(status)status.textContent=(result&&result.error)||"BLE discovery failed.";
   return;
  }
  const devices=Array.isArray(result.devices)?result.devices:[];
  if(status)status.textContent=devices.length
   ? (language==="fa"?devices.length+" دستگاه BLE در محدوده پویش پیدا شد. این نتیجه فقط تبلیغ BLE را تأیید می‌کند، نه ارتباط ECU را.":devices.length+" BLE devices found. This confirms BLE advertising only, not ECU connectivity.")
   : (language==="fa"?"در این بازه دستگاه BLE قابل مشاهده‌ای پیدا نشد.":"No BLE advertisements were found during this scan.");
  if(!target)return;
  target.replaceChildren();
  devices.sort((a,b)=>(Number(b.rssi)||-127)-(Number(a.rssi)||-127)).forEach(device=>{
   const article=document.createElement("article");article.className="item";
   const heading=document.createElement("h3");heading.textContent=device.name||"BLE device";
   const address=document.createElement("p");address.textContent=(language==="fa"?"شناسه موقت: ":"Temporary address: ")+String(device.address||"").replace(/^(.{2}).*(.{5})$/,"$1••:••:$2");
   const details=document.createElement("p");
   const profile=device.profileHint==="nordic_uart_advertised"
    ? (language==="fa"?"سرویس Nordic UART در آگهی دیده شد؛ سازگاری OBD هنوز تأیید نشده است.":"Nordic UART service advertised; OBD compatibility is not verified.")
    : device.profileHint==="ffe0_uart_like_advertised"
     ? (language==="fa"?"سرویس UART شبیه FFE0 دیده شد؛ سازگاری OBD هنوز تأیید نشده است.":"FFE0-like UART service advertised; OBD compatibility is not verified.")
     : (language==="fa"?"پروفایل شناخته‌شده‌ای در آگهی دیده نشد.":"No recognized service profile was advertised.");
   details.textContent=profile+" · RSSI "+(Number.isFinite(Number(device.rssi))?device.rssi:"—")+" dBm";
   article.append(heading,address,details);
   if(device.connectable!==false && device.address){
    const connect=document.createElement("button");connect.type="button";connect.className="ghost";
    connect.textContent=language==="fa"?"اتصال و بررسی GATT":"Connect & inspect GATT";
    connect.addEventListener("click",()=>{connect.disabled=true;details.textContent=language==="fa"?"در حال اتصال BLE و کشف سرویس‌ها…":"Connecting to BLE and discovering services…";if(!window.SJBridge||!SJBridge.connectBleGatt){connect.disabled=false;details.textContent=language==="fa"?"اتصال GATT در این نسخه در دسترس نیست.":"GATT connection is unavailable in this build.";return}try{SJBridge.connectBleGatt(String(device.address),"SJBleGattResult")}catch(error){connect.disabled=false;details.textContent=error.message}});
    article.append(connect);
   }
   target.append(article);
  });
 }catch(error){if(status)status.textContent=(language==="fa"?"پاسخ پویش قابل‌خواندن نیست: ":"Unreadable scan result: ")+error.message}
};
window.SJBleGattResult = raw => {
 const status=$("bleDiscoveryStatus");
 try{
  const result=typeof raw==="string"?JSON.parse(raw):raw;
  if(!result||result.ok!==true){
   document.querySelectorAll("#bleDiscoveryResults button").forEach(button=>{button.disabled=false});
   if(status)status.textContent=(result&&result.error)||"BLE GATT connection failed.";
   return;
  }
  const services=Array.isArray(result.services)?result.services:[];
  const serviceCount=services.length;
  const profile=window.SJBLEProfile&&typeof SJBLEProfile.inspectGattProfile==="function"
   ? SJBLEProfile.inspectGattProfile(services)
   : {classification:"classifier_unavailable",profileId:"unknown",transportCandidate:false,protocolReady:false,canStartObdSession:false,requiresHardwareVerification:true,reason:"BLE profile classifier is unavailable in this build."};
  document.querySelectorAll("#bleDiscoveryResults button").forEach(button=>{button.disabled=false});
  const report=document.createElement("article");report.className="item ble-gatt-report";
  const heading=document.createElement("h3");heading.textContent=language==="fa"?"گزارش سرویس‌های GATT":"GATT service report";report.append(heading);
  services.forEach(service=>{
   const line=document.createElement("p");const characteristics=Array.isArray(service.characteristics)?service.characteristics:[];
   line.textContent=String(service.uuid||"unknown service")+" · "+characteristics.map(characteristic=>{
    const flags=[];if(characteristic.read)flags.push("read");if(characteristic.write)flags.push("write");if(characteristic.writeWithoutResponse)flags.push("write-no-response");if(characteristic.notify)flags.push("notify");if(characteristic.indicate)flags.push("indicate");
    return String(characteristic.uuid||"unknown")+" ["+flags.join(", ")+"]";
   }).join(" | ");
   report.append(line);
  });
  const profileLine=document.createElement("p");
  profileLine.textContent=(language==="fa"?"ارزیابی پروفایل: ":"Profile assessment: ")+profile.profileId+" · "+profile.reason;
  report.append(profileLine);
  const safetyLine=document.createElement("p");safetyLine.className="muted";
  safetyLine.textContent=language==="fa"?"وضعیت: فقط نامزد انتقال UART؛ پروتکل ELM327 و دسترسی ECU تأیید نشده است. هیچ فرمانی ارسال نمی‌شود.":"Status: UART transport candidate only; ELM327 protocol and ECU access are unverified. No commands are sent.";
  report.append(safetyLine);
  const results=$("bleDiscoveryResults");if(results)results.append(report);
  if(status)status.textContent=(language==="fa"?"اتصال GATT برقرار شد؛ "+serviceCount+" سرویس کشف شد. آمادگی دیاگ: خیر.":"GATT connected; "+serviceCount+" services discovered. Diagnostic readiness: no.");
 }catch(error){
  document.querySelectorAll("#bleDiscoveryResults button").forEach(button=>{button.disabled=false});
  if(status)status.textContent=error.message;
 }
};
$("scanBleDevices").onclick=()=>{
 if(!window.SJBridge||!SJBridge.startBleDiscovery){$("bleDiscoveryStatus").textContent=language==="fa"?"پویش BLE در این نسخه اندروید در دسترس نیست.":"BLE discovery is unavailable in this Android build.";return}
 $("scanBleDevices").disabled=true;
 $("bleDiscoveryResults").replaceChildren();
 $("bleDiscoveryStatus").textContent=language==="fa"?"پویش ۱۲ ثانیه‌ای آغاز شد…":"Starting 12-second BLE scan…";
 try{SJBridge.startBleDiscovery("SJBleDiscoveryResult")}catch(error){$("scanBleDevices").disabled=false;$("bleDiscoveryStatus").textContent=error.message}
};
$("disconnectBleGatt").onclick=()=>{if(window.SJBridge&&SJBridge.disconnectBleGatt){SJBridge.disconnectBleGatt();$("bleDiscoveryStatus").textContent=language==="fa"?"درخواست قطع اتصال BLE ارسال شد.":"BLE disconnect requested."}};
$("stopBleDevices").onclick=()=>{
 if(window.SJBridge&&SJBridge.stopBleDiscovery){SJBridge.stopBleDiscovery();$("bleDiscoveryStatus").textContent=language==="fa"?"درخواست توقف پویش ارسال شد.":"BLE scan stop requested."}
};
$("loadObdDevices").onclick=()=>{try{const r=JSON.parse(SJBridge.pairedBluetoothDevices());const s=$("obdDevices");s.innerHTML='<option value="">انتخاب آداپتور جفت‌شده</option>';if(r.error){$("obdStatus").textContent=r.error;return}(r.devices||[]).forEach(d=>{const o=document.createElement("option");o.value=d.address;o.textContent=(d.name||"Bluetooth device")+" · "+d.address;s.appendChild(o)});$("obdStatus").textContent=(r.devices||[]).length+" دستگاه جفت‌شده پیدا شد."}catch(e){$("obdStatus").textContent=e.message}};
$("connectObd").onclick=()=>{const address=$("obdDevices").value;if(!address){$("obdStatus").textContent="ابتدا آداپتور را انتخاب کنید.";return}currentDetectedVin=null;obdIdentityReadState="not_read";obdVehicleBindingConfirmed=false;obdSupportedPidList=[];updateObdCapabilityControls();$("obdCapabilityStatus").textContent="اتصال جدید؛ قابلیت‌های ECU باید دوباره اسکن شوند.";$("obdCapabilityResults").innerHTML="";setObdVehicleChoice("");setObdIdentityStatus("اتصال جدید آغاز شد؛ VIN باید از ECU همین خودرو خوانده شود.");$("obdStatus").textContent="در حال اتصال…";SJBridge.connectObdBluetooth(address,"SJObdConnectionResult")};
$("disconnectObd").onclick=()=>{stopLiveDataMonitor("اتصال قطع شد.");obdProtocolReady=false;obdVehicleBindingConfirmed=false;currentDetectedVin=null;obdIdentityReadState="not_read";obdSupportedPidList=[];updateObdCapabilityControls();$("obdCapabilityResults").innerHTML="";$("obdCapabilityStatus").textContent="اتصال قطع شد." ;const identify=$("readVehicleIdentity");if(identify)identify.disabled=true;setObdVehicleChoice("");SJBridge.disconnectObd();$("obdStatus").textContent="درخواست قطع اتصال انجام شد.";setObdIdentityStatus("اتصال قطع است؛ برای خودروی بعدی دوباره وصل شو تا VIN آن خودرو جداگانه بررسی شود.")};

function parseDtc(response){const h=String(response||"").replace(/[^0-9A-F]/gi,"").toUpperCase();const p=h.indexOf("43");if(p<0)return [];const data=h.slice(p+2);const out=[];for(let i=0;i+3<data.length;i+=4){const a=parseInt(data.slice(i,i+2),16),b=parseInt(data.slice(i+2,i+4),16);if(!Number.isFinite(a)||!Number.isFinite(b))break;if(a===0&&b===0)continue;const family=["P","C","B","U"][(a>>6)&3];out.push(family+((a>>4)&3).toString(16).toUpperCase()+(a&15).toString(16).toUpperCase()+(b>>4).toString(16).toUpperCase()+(b&15).toString(16).toUpperCase())}return out}
$("readFreezeFrame").onclick=async()=>{
 if(!window.SJBridge){$("freezeFrameResult").textContent="این قابلیت فقط در APK اندروید قابل استفاده است.";return}
 $("freezeFrameResult").textContent="در حال خواندن Freeze Frame با سرویس Mode 02…";
 const specs=[["0202","02"],["020C","0C"],["020D","0D"],["0205","05"],["0204","04"]];
 const rows=[],raws=[];
 try{
  for(const [cmd,pid] of specs){
   try{
    const raw=await obdCall(cmd);raws.push(cmd+": "+raw);
    if(pid==="02"){const dtc=parseFreezeFrameDtc(raw);rows.push(["کد خطای ثبت‌شده در لحظه Freeze Frame",dtc||"در پاسخ معتبر نبود"])}
    else{
     const v=pidModeValue(raw,"42",pid);
     if(!v){rows.push([({ "0C":"دور موتور","0D":"سرعت خودرو","05":"دمای مایع خنک‌کننده","04":"بار محاسبه‌شده موتور"})[pid],"پشتیبانی‌نشده یا پاسخ نامعتبر"]);continue}
     const value=pid==="0C"?Math.round((v.a*256+v.b)/4)+" rpm":pid==="0D"?v.a+" km/h":pid==="05"?(v.a-40)+" °C":(v.a*100/255).toFixed(1)+" %";
     rows.push([({"0C":"دور موتور","0D":"سرعت خودرو","05":"دمای مایع خنک‌کننده","04":"بار محاسبه‌شده موتور"})[pid],value]);
    }
   }catch(err){rows.push([cmd,"خطا/عدم پاسخ: "+err.message])}
  }
  $("freezeFrameResult").innerHTML='<article class="item"><h3>داده‌های Freeze Frame</h3>'+rows.map(x=>'<p><b>'+esc(x[0])+':</b> '+esc(x[1])+'</p>').join('')+'<p class="muted">Freeze Frame snapshot ثبت‌شده توسط ECU است؛ ممکن است فقط یک فریم موجود باشد یا برخی PIDها پشتیبانی نشوند.</p></article>';
  $("obdRaw").textContent=raws.join("\\n");
  recordDiagnosticEvent("freeze-frame",{summary:rows.map(x=>x[0]+": "+x[1]).join(" | "),raw:raws.join(" | ")});
 }catch(e){$("freezeFrameResult").textContent="خطا در خواندن Freeze Frame: "+e.message}
};
$("readDtc").onclick=async()=>{try{$("dtcResult").textContent="در حال خواندن کدهای خطای استاندارد…";const raw=await obdCall("03");const codes=parseDtc(raw);recordDiagnosticEvent("dtc-read",{codes:codes.join(","),raw});$("dtcResult").textContent=codes.length?"کدهای دریافتی ECU: "+codes.join(" · ")+" — برای شرح دقیق و کاربرد خودرویی، به منبع تعمیراتی همان مدل مراجعه کنید.":"ECU کد خطای استانداردی برنگرداند یا پاسخ قابل‌تفسیر نبود. پاسخ خام: "+raw}catch(e){$("dtcResult").textContent="خطا در خواندن DTC: "+e.message}};

function pidModeValue(response,mode,pid){
 const h=String(response||"").replace(/[^0-9A-F]/gi,"").toUpperCase();
 const marker=mode+pid;
 const p=h.indexOf(marker);
 if(p<0)return null;
 const a=parseInt(h.substr(p+4,2),16),b=parseInt(h.substr(p+6,2),16);
 if(!Number.isFinite(a))return null;
 return {a,b:Number.isFinite(b)?b:0,raw:h};
}
function parseFreezeFrameDtc(response){
 const v=pidModeValue(response,"42","02");
 if(!v)return null;
 const n=(v.a*256+v.b)&0x3fff;
 if(!n)return null;
 const prefix=["P","C","B","U"][(v.a>>6)&3];
 return prefix+((v.a>>4)&3).toString(16)+(v.a&15).toString(16)+(v.b>>4).toString(16)+(v.b&15).toString(16);
}
function pidValue(response,pid){const h=String(response||"").replace(/[^0-9A-F]/gi,"").toUpperCase();const marker="41"+pid;if(!h.includes(marker))return null;const p=h.indexOf(marker)+4;const a=parseInt(h.substr(p,2),16);if(!Number.isFinite(a))return null;const b=parseInt(h.substr(p+2,2),16);return {a,b:Number.isFinite(b)?b:0,raw:h}}

$("readOdometer").onclick=async()=>{
 const vehicleId=$("obdVehicle")?.value||"";
 if(!window.SJBridge||!obdProtocolReady){$("odometerStatus").textContent="ابتدا نسخه Android و اتصال آماده ELM327 لازم است.";return}
 const vehicle=data.vehicles.find(v=>v.id===vehicleId);
 if(!vehicle){$("odometerStatus").textContent="ابتدا خودروی مربوط به این کیلومتر را انتخاب کن.";return}
 if(!obdVehicleBindingConfirmed){$("odometerStatus").textContent="ابتدا هویت خودرو را با VIN یا انتخاب دستی تأیید کن.";return}
 const button=$("readOdometer");button.disabled=true;
 try{
  $("odometerStatus").textContent="در حال درخواست کیلومتر از PID استاندارد 01 A6…";
  const raw=await obdCall("01A6");
  const reading=window.SJODOMETER&&SJODOMETER.parsePidA6(raw);
  if(!reading)throw Error("ECU پاسخ معتبر PID A6 نداد؛ این خودرو ممکن است از کیلومتر استاندارد OBD پشتیبانی نکند. کیلومتر تغییری نکرد.");
  const known=currentVehicleOdometer(vehicleId);
  if(reading.kilometres<known){
   $("odometerStatus").textContent=`مغایرت: مقدار ECU (${reading.kilometres.toLocaleString("en-US")} km) از آخرین کیلومتر ثبت‌شده (${known.toLocaleString("en-US")} km) کمتر است. هیچ تغییری ذخیره نشد.`;
   data.diagnostics.push({id:uid(),vehicleId,startedAt:new Date().toISOString(),endedAt:new Date().toISOString(),status:"odometer_discrepancy",adapter:"ELM327",transport:"Bluetooth Classic SPP",lines:[{eventType:"odometer-rejected",capturedAt:new Date().toISOString(),kilometres:reading.kilometres,knownOdometer:known,source:reading.source,raw:reading.raw}]});
   save();return;
  }
  $("odometerStatus").textContent="مقدار دریافتی: "+reading.kilometres.toLocaleString("en-US")+" km · منبع: ECU / PID A6.";
  if(!confirm("کیلومتر دریافتی از ECU: "+reading.kilometres.toLocaleString("en-US")+" km\nخودرو: "+vehicle.make+" "+vehicle.model+"\nاین مقدار در پرونده خودرو ثبت شود؟"))return;
  vehicle.odometer=String(reading.kilometres);
  vehicle.odometerSource=reading.source;
  vehicle.odometerReadAt=new Date().toISOString();
  data.diagnostics.push({id:uid(),vehicleId,startedAt:vehicle.odometerReadAt,endedAt:vehicle.odometerReadAt,status:"odometer_captured",adapter:"ELM327",transport:"Bluetooth Classic SPP",lines:[{eventType:"odometer-confirmed",capturedAt:vehicle.odometerReadAt,kilometres:reading.kilometres,source:reading.source,raw:reading.raw}]});
  if(!save())throw Error("ذخیره امن کیلومتر ناموفق بود؛ نسخه قبلی اطلاعات حفظ شد.");
  $("odometerStatus").textContent="کیلومتر با تأیید شما در پرونده خودرو ثبت شد: "+reading.kilometres.toLocaleString("en-US")+" km.";
 }catch(error){$("odometerStatus").textContent="خواندن کیلومتر ناموفق بود: "+error.message}
 finally{button.disabled=false}
};
const livePidSpecs=[
 {cmd:"010C",pid:"0C",key:"rpm",elementId:"pidRpm",label:"دور موتور",unit:"rpm",max:8000,format:v=>Math.round(v)+" rpm"},
 {cmd:"010D",pid:"0D",key:"speed",elementId:"pidSpeed",label:"سرعت",unit:"km/h",max:260,format:v=>Math.round(v)+" km/h"},
 {cmd:"0105",pid:"05",key:"coolant",elementId:"pidCoolant",label:"دمای آب",unit:"°C",min:-40,max:215,format:v=>Math.round(v)+" °C"},
 {cmd:"0104",pid:"04",key:"load",elementId:"pidLoad",label:"بار موتور",unit:"%",max:100,format:v=>v.toFixed(1)+" %"},
 {cmd:"010B",pid:"0B",key:"map",elementId:"pidMap",label:"فشار مطلق منیفولد",unit:"kPa",max:255,format:v=>Math.round(v)+" kPa"},
 {cmd:"010F",pid:"0F",key:"intakeAir",elementId:"pidIntakeAir",label:"دمای هوای ورودی",unit:"°C",min:-40,max:215,format:v=>Math.round(v)+" °C"},
 {cmd:"0111",pid:"11",key:"throttle",elementId:"pidThrottle",label:"موقعیت مطلق دریچه گاز",unit:"%",max:100,format:v=>v.toFixed(1)+" %"},
 {cmd:"0142",pid:"42",key:"voltage",elementId:"pidVoltage",label:"ولتاژ تغذیه ماژول",unit:"V",min:0,max:20,format:v=>v.toFixed(2)+" V"}
];
function parseLivePidValue(response,pid,key){
 const v=pidValue(response,pid);if(!v)return null;
 if(key==="rpm")return Math.round((v.a*256+v.b)/4);
 if(key==="speed"||key==="map")return v.a;
 if(key==="coolant"||key==="intakeAir")return v.a-40;
 if(key==="load"||key==="throttle")return v.a*100/255;
 if(key==="voltage")return (v.a*256+v.b)/1000;
 return null;
}
function updateLiveMetrics(values){
 for(const spec of livePidSpecs){
  const element=$(spec.elementId);
  if(!element)continue;
  const value=values[spec.key];
  element.textContent=Number.isFinite(value)?spec.format(value):"پاسخ ندارد";
 }
}
function renderLiveDataChart(){
 const svg=$("liveDataChart");if(!svg)return;
 const width=640,left=118,right=625,top=8,rowHeight=31;
 const series=livePidSpecs.map((spec,index)=>{
  const values=liveDataHistory.map(x=>x[spec.key]);
  const points=[];let segment="";
  values.forEach((value,i)=>{
   if(!Number.isFinite(value)){if(segment){points.push(segment);segment=""}return}
   const x=left+(values.length<=1?0:i*(right-left)/(values.length-1));
   const min=spec.min===undefined?0:spec.min,max=spec.max;
   const ratio=Math.max(0,Math.min(1,(value-min)/(max-min)));
   const y=top+index*rowHeight+(rowHeight-7)*(1-ratio);
   segment+=(segment?" L":"M")+x.toFixed(1)+" "+y.toFixed(1);
  });
  if(segment)points.push(segment);
  return '<text class="live-chart-label" x="6" y="'+(top+index*rowHeight+19)+'">'+esc(spec.label)+'</text>'+
   '<line class="live-chart-grid" x1="'+left+'" y1="'+(top+index*rowHeight+rowHeight-4)+'" x2="'+right+'" y2="'+(top+index*rowHeight+rowHeight-4)+'"></line>'+
   points.map(p=>'<path class="live-chart-line live-'+spec.key+'" d="'+p+'"></path>').join("");
 }).join("");
 svg.innerHTML=series;
}
async function readObdSnapshot(){
 if(obdSnapshotInProgress)throw Error("یک چرخه خواندن داده در حال اجراست.");
 obdSnapshotInProgress=true;
 const values={},raws=[];
 try{
  for(const spec of livePidSpecs){
   const raw=await obdCall(spec.cmd);raws.push(spec.cmd+": "+raw);
   values[spec.key]=parseLivePidValue(raw,spec.pid,spec.key);
  }
  updateLiveMetrics(values);
  $("obdRaw").textContent=raws.join("\\n");
  const sample={time:Date.now(),...values};
  liveDataHistory.push(sample);if(liveDataHistory.length>60)liveDataHistory.shift();
  if(activeDiagnosticSession){
   activeDiagnosticSession.lines.push({eventType:"sample",capturedAt:new Date(sample.time).toISOString(),...values});
   if(activeDiagnosticSession.lines.length>MAX_DIAGNOSTIC_SAMPLES)activeDiagnosticSession.lines.shift();
   if(activeDiagnosticSession.lines.length%10===0)save();
   if(activeDiagnosticSession.lines.length>=MAX_DIAGNOSTIC_SAMPLES)liveDataRunning=false;
  }
  renderLiveDataChart();
  const validCount=livePidSpecs.filter(spec=>Number.isFinite(values[spec.key])).length;
  return {values,validCount};
 }finally{obdSnapshotInProgress=false}
}
$("readObd").onclick=async()=>{
 if(!window.SJBridge){$("obdStatus").textContent="این قابلیت فقط در APK اندروید قابل استفاده است.";return}
 if(!obdProtocolReady){$("obdStatus").textContent="ابتدا آداپتور را متصل و آماده‌سازی آن را تأیید کنید.";return}
 try{activeDiagnosticSession=createDiagnosticSession();data.diagnostics.push(activeDiagnosticSession);save()}
 catch(e){$("obdStatus").textContent=e.message;return}
 $("obdStatus").textContent="در حال خواندن PIDهای استاندارد…";
 try{const result=await readObdSnapshot();$("obdStatus").textContent=result.validCount+" از "+livePidSpecs.length+" پارامتر پاسخ معتبر داشتند؛ جلسه با زمان دقیق ذخیره شد.";finishDiagnosticSession("completed")}
 catch(e){finishDiagnosticSession("failed");$("obdStatus").textContent="خطا در خواندن داده زنده: "+e.message}
};
$("startLiveData").onclick=async()=>{
 if(!window.SJBridge||!obdProtocolReady){setLiveDataStatus("اتصال ELM327 آماده نیست.");return}
 if(liveDataRunning)return;
 try{activeDiagnosticSession=createDiagnosticSession();data.diagnostics.push(activeDiagnosticSession);save()}
 catch(e){setLiveDataStatus(e.message);return}
 liveDataRunning=true;$("startLiveData").disabled=true;$("stopLiveData").disabled=false;
 setLiveDataStatus("پایش زنده شروع شد؛ نمونه‌ها با زمان دقیق در پرونده همین خودرو ذخیره می‌شوند.");
 while(liveDataRunning){
  try{
   const result=await readObdSnapshot();
   setLiveDataStatus(result.validCount+" از "+livePidSpecs.length+" پارامتر · آخرین نمونه: "+new Date().toLocaleTimeString());
  }catch(e){
   setLiveDataStatus("پایش متوقف شد: "+e.message);liveDataRunning=false;break;
  }
  if(liveDataRunning)await new Promise(resolve=>setTimeout(resolve,1500));
 }
 if(activeDiagnosticSession)finishDiagnosticSession(activeDiagnosticSession.lines.length>=MAX_DIAGNOSTIC_SAMPLES?"sample_limit":"completed");
 $("startLiveData").disabled=!obdProtocolReady;$("stopLiveData").disabled=true;
};
$("stopLiveData").onclick=()=>stopLiveDataMonitor("پایش زنده متوقف شد.");



let techDb=null,techItems=[],techObjectUrls=[];
function openTechDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open("SJMaintenanceTechnicalLibrary",2);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains("documents"))db.createObjectStore("documents",{keyPath:"id"})};req.onsuccess=()=>{techDb=req.result;resolve(techDb)};req.onerror=()=>reject(req.error)})}
async function loadTech(){try{const db=await openTechDb();techItems=await new Promise((resolve,reject)=>{const tx=db.transaction("documents","readonly"),req=tx.objectStore("documents").getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)});renderTech()}catch(e){$("techStatus").textContent="ذخیره‌ساز فنی در دسترس نیست: "+e.message}}
function renderTech(){techObjectUrls.forEach(url=>URL.revokeObjectURL(url));techObjectUrls=[];$("techCount").textContent=techItems.length;$("techList").innerHTML=techItems.length?techItems.map(x=>{const fileUrl=x.blob?(techObjectUrls.push(URL.createObjectURL(x.blob)),techObjectUrls[techObjectUrls.length-1]):"";const media=x.blob?(x.fileType==="application/pdf"?'<p><a href="'+fileUrl+'" download="'+esc(x.title)+'.pdf">دانلود / مشاهده سند PDF</a></p>':'<img class="tech-image" src="'+fileUrl+'" alt="'+esc(x.title)+'">'):"";return '<article class="item"><div class="item-head"><h3>'+esc(x.title)+'</h3><button class="danger" data-delete-tech="'+x.id+'">حذف</button></div><p>'+esc(x.make)+' '+esc(x.model)+' · '+esc(x.year||"")+' · '+esc(x.kind)+'</p><p>نسل/پلتفرم: '+esc(x.generation||"—")+' · موتور: '+esc(x.engineCode||"—")+' · گیربکس: '+esc(x.transmissionCode||"—")+'</p><p>بازار: '+esc(x.market||"—")+' · نسخه سند: '+esc(x.documentRevision||"—")+'</p><p>منبع: '+esc(x.source)+' · مجوز: '+esc(x.rights)+'</p>'+media+(x.notes?'<p>'+esc(x.notes)+'</p>':"")+'</article>'}).join(""):empty("هنوز مدرکی اضافه نشده است.")}
$("techForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),file=f.get("file");if(file&&file.size>30*1024*1024){$("techStatus").textContent="حجم فایل باید کمتر از ۳۰ مگابایت باشد.";return}if(file&&file.size&&!(file.type==="application/pdf"||["image/png","image/jpeg","image/webp"].includes(file.type))){$("techStatus").textContent="فقط PDF، PNG، JPEG و WEBP پشتیبانی می‌شوند.";return}if(!f.get("source").trim()||!f.get("rights")){ $("techStatus").textContent="ثبت منبع و مجوز الزامی است.";return}try{const db=await openTechDb();const item={id:uid(),kind:f.get("kind"),make:f.get("make").trim(),model:f.get("model").trim(),year:f.get("year"),generation:f.get("generation").trim(),engineCode:f.get("engineCode").trim(),transmissionCode:f.get("transmissionCode").trim(),market:f.get("market").trim(),documentRevision:f.get("documentRevision").trim(),fileType:file&&file.size?file.type:"",title:f.get("title").trim(),source:f.get("source").trim(),rights:f.get("rights"),notes:f.get("notes").trim(),blob:file&&file.size?file:null,createdAt:new Date().toISOString()};await new Promise((resolve,reject)=>{const tx=db.transaction("documents","readwrite");tx.objectStore("documents").put(item);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});e.target.reset();$("techStatus").textContent="مدرک در حافظه محلی ذخیره شد.";await loadTech()}catch(err){$("techStatus").textContent="ذخیره ناموفق: "+err.message}};
document.addEventListener("click",async e=>{const id=e.target.dataset.deleteTech;if(!id)return;if(!confirm("این مدرک از کتابخانه محلی حذف شود؟"))return;const db=await openTechDb();await new Promise((resolve,reject)=>{const tx=db.transaction("documents","readwrite");tx.objectStore("documents").delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});await loadTech()});



const TECH_BACKUP_SCHEMA="sj-maintenance-technical-library";
const TECH_BACKUP_MAX_BYTES=40*1024*1024;
const TECH_BACKUP_JSON_MAX_BYTES=60*1024*1024;
function blobToBase64(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>{const value=String(reader.result||"");const comma=value.indexOf(",");if(comma<0){reject(Error("تبدیل فایل به Base64 ناموفق بود."));return}resolve(value.slice(comma+1))};
  reader.onerror=()=>reject(reader.error||Error("خواندن فایل ناموفق بود."));
  reader.readAsDataURL(blob);
 });
}
function base64ToBlob(value,type){
 if(typeof value!=="string"||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))throw Error("داده فایل پشتیبان معتبر نیست.");
 const binary=atob(value),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return new Blob([bytes],{type});
}
function downloadJsonFile(filename,content){
 const blob=new Blob([content],{type:"application/json;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=filename;a.style.display="none";document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$("exportTechBtn").onclick=async()=>{
 const status=$("techBackupStatus");status.textContent="در حال آماده‌سازی نسخه پشتیبان کتابخانه فنی…";
 try{
  const db=await openTechDb();
  const records=await new Promise((resolve,reject)=>{
   const tx=db.transaction("documents","readonly"),req=tx.objectStore("documents").getAll();
   req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);
  });
  const totalBytes=records.reduce((sum,item)=>sum+(item.blob&&Number(item.blob.size)||0),0);
  if(totalBytes>TECH_BACKUP_MAX_BYTES)throw Error("مجموع فایل‌ها از سقف ۴۰ مگابایت بیشتر است؛ فایل‌های بزرگ را جداگانه صادر کن.");
  const documents=[];
  for(const item of records){
   const copy={...item};
   if(item.blob instanceof Blob){
    copy.blobBase64=await blobToBase64(item.blob);
    copy.blobType=item.fileType||item.blob.type||"application/octet-stream";
   }else{copy.blobBase64="";copy.blobType=item.fileType||""}
   delete copy.blob;
   documents.push(copy);
  }
  const backup={schema:TECH_BACKUP_SCHEMA,version:1,createdAt:new Date().toISOString(),documentCount:documents.length,totalFileBytes:totalBytes,documents};
  const json=JSON.stringify(backup);
  const jsonBytes=new Blob([json],{type:"application/json;charset=utf-8"}).size;
  if(jsonBytes>TECH_BACKUP_JSON_MAX_BYTES)throw Error("حجم نسخه پشتیبان از سقف ۶۰ مگابایت بیشتر است؛ تعداد یا حجم فایل‌ها را کاهش بده و دوباره تلاش کن.");
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");
  const filename="sj-technical-library-"+stamp+".json";
  const exportSuccess=documents.length+" مدرک و "+totalBytes.toLocaleString("fa-IR")+" بایت فایل در نسخه پشتیبان صادر شد. فایل دانلودشده را در محل امن نگه دار.";
  if(window.SJBridge&&SJBridge.saveJsonBackupFile){
   window.SJTechBackupResult=raw=>{
    $("exportTechBtn").disabled=false;
    try{
     const result=JSON.parse(raw);
     status.textContent=result.ok
      ?"فایل کتابخانه فنی در محل انتخاب‌شده ذخیره شد؛ "+exportSuccess
      :(result.cancelled?"ذخیره فایل کتابخانه فنی لغو شد.":("ذخیره فایل کتابخانه فنی ناموفق بود: "+(result.message||"خطای نامشخص")));
    }catch(err){status.textContent="پاسخ ذخیره فایل کتابخانه فنی قابل‌خواندن نیست: "+err.message}
   };
   $("exportTechBtn").disabled=true;
   if(!SJBridge.saveJsonBackupFile(filename,json,"SJTechBackupResult")){
    $("exportTechBtn").disabled=false;
    throw Error("Android نتوانست پنجره انتخاب محل ذخیره را باز کند.");
   }
   status.textContent="محل ذخیره فایل کتابخانه فنی را در پنجره Android انتخاب کن…";
  }else{
   downloadJsonFile(filename,json);
   status.textContent=exportSuccess;
  }
 }catch(err){status.textContent="ساخت نسخه پشتیبان ناموفق بود: "+err.message}
};
$("importTechFile").onchange=async e=>{
 const file=e.target.files&&e.target.files[0];if(!file)return;
 const status=$("techBackupStatus");status.textContent="در حال بررسی نسخه پشتیبان کتابخانه فنی…";
 try{
  if(file.size>60*1024*1024)throw Error("حجم فایل پشتیبان از سقف ۶۰ مگابایت بیشتر است.");
  const backup=JSON.parse(await file.text());
  if(backup.schema!==TECH_BACKUP_SCHEMA||backup.version!==1||!Array.isArray(backup.documents))throw Error("ساختار نسخه پشتیبان کتابخانه فنی معتبر نیست.");
  let total=0;
  const restored=backup.documents.map((item,index)=>{
   if(!item||typeof item!=="object")throw Error("رکورد شماره "+(index+1)+" معتبر نیست.");
   for(const key of ["id","kind","make","model","title","source","rights"])if(typeof item[key]!=="string"||!item[key].trim())throw Error("فیلد "+key+" در رکورد "+(index+1)+" ناقص است.");
   if(!["exploded","wiring","repair","other"].includes(item.kind))throw Error("نوع مدرک در رکورد "+(index+1)+" معتبر نیست.");
   const type=String(item.blobType||item.fileType||"");
   let blob=null;
   if(item.blobBase64){
    if(!["application/pdf","image/png","image/jpeg","image/webp"].includes(type))throw Error("نوع فایل رکورد "+(index+1)+" مجاز نیست.");
    total+=Math.floor(item.blobBase64.length*3/4);
    if(total>TECH_BACKUP_MAX_BYTES)throw Error("مجموع فایل‌های بازیابی از سقف ۴۰ مگابایت بیشتر است.");
    blob=base64ToBlob(item.blobBase64,type);
   }
   return {
    id:item.id,kind:item.kind,make:item.make,model:item.model,year:String(item.year||""),
    generation:String(item.generation||""),engineCode:String(item.engineCode||""),
    transmissionCode:String(item.transmissionCode||""),market:String(item.market||""),
    documentRevision:String(item.documentRevision||""),fileType:type,title:item.title,
    source:item.source,rights:item.rights,notes:String(item.notes||""),
    blob,createdAt:String(item.createdAt||new Date().toISOString())
   };
  });
  if(!confirm(restored.length+" مدرک به کتابخانه اضافه شود؟ مدارک فعلی حفظ می‌شوند؛ شناسه‌های تکراری با نسخه واردشده جایگزین می‌شوند."))return;
  const db=await openTechDb();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction("documents","readwrite"),store=tx.objectStore("documents");
   restored.forEach(item=>store.put(item));
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("بازیابی لغو شد."));
  });
  status.textContent=restored.length+" مدرک بازیابی شد؛ "+total.toLocaleString("fa-IR")+" بایت فایل بازیابی شد.";
  await loadTech();
 }catch(err){status.textContent="بازیابی ناموفق بود: "+err.message}
 finally{e.target.value=""}
};


const CLOUD_CFG="sj-cloud-config-v1";
const CLOUD_SYNC_META="sj-cloud-sync-meta-v1";
const CLOUD_OWNER_KEY="sj-cloud-data-owner-v1";
let cloudSession=null,cloudSyncTimer=null,cloudSyncPollTimer=null,cloudSyncBusy=false,cloudSyncRequested=false;
function trimSlash(u){return String(u||"").replace(/\/+$/,"")}
const DEFAULT_CLOUD_CONFIG=Object.freeze({
 url:"https://fnvqddktjvtsxfjfukmx.supabase.co",
 key:"sb_publishable_HIB2-k4LZMeNSLtzcwkJzQ_nMTk4J6T"
});
function cloudConfig(){try{return {url:DEFAULT_CLOUD_CONFIG.url,key:DEFAULT_CLOUD_CONFIG.key,autoSync:true,...JSON.parse(localStorage.getItem(CLOUD_CFG)||"{}")}}catch{return {url:DEFAULT_CLOUD_CONFIG.url,key:DEFAULT_CLOUD_CONFIG.key,autoSync:true}}}
function cloudSetStatus(t){const el=$("cloudStatus");if(el)el.textContent=t}
function cloudSaveSession(s){
 const serialized=JSON.stringify(s);
 if(window.SJBridge){
  if(!SJBridge.secureSessionSave(serialized))throw Error("ذخیره امن نشست انجام نشد.");
 }else if(window.SJSessionStore){
  if(!SJSessionStore.save(serialized))throw Error("ذخیره امن نشست سیستم‌عامل انجام نشد.");
 }else sessionStorage.setItem("sj-cloud-session",serialized);
 cloudSession=s;
}
function cloudLoadSession(){
 try{
  let result;
  if(window.SJBridge)result=JSON.parse(SJBridge.secureSessionLoad());
  else if(window.SJSessionStore)result=SJSessionStore.load();
  else{
   const stored=sessionStorage.getItem("sj-cloud-session");
   result={ok:true,data:stored||""};
  }
  if(result&&result.ok&&result.data)cloudSession=JSON.parse(result.data);
  else if(result&&!result.ok)throw Error(result.error||"حافظه امن نشست قابل خواندن نیست.");
 }catch(e){cloudSession=null;cloudSetStatus("نشست امن قابل بازیابی نیست؛ دوباره وارد حساب شو.");console.error("Cloud session could not be loaded",e)}
}
async function cloudFetch(path,options={}){
 const cfg=cloudConfig(),base=trimSlash(cfg.url);
 if(!base||!cfg.key)throw Error("ابتدا URL و کلید عمومی Supabase را ذخیره کنید.");
 if(!base.startsWith("https://"))throw Error("برای جلوگیری از ارسال گذرواژه یا Refresh Token بدون رمزنگاری، فقط آدرس HTTPS مجاز است.");
 const headers={apikey:cfg.key,"Content-Type":"application/json",...(options.headers||{})};
 const res=await fetch(base+path,{...options,headers});
 const text=await res.text();let body={};
 try{body=text?JSON.parse(text):{}}catch{body={message:text}}
 if(!res.ok)throw Error(body.msg||body.message||body.error_description||body.error||("HTTP "+res.status));
 return body;
}
async function cloudRefresh(){
 if(!cloudSession||!cloudSession.refresh_token)throw Error("ابتدا وارد حساب شوید.");
 const s=await cloudFetch("/auth/v1/token?grant_type=refresh_token",{method:"POST",body:JSON.stringify({refresh_token:cloudSession.refresh_token})});
 cloudSession={...s,expires_at:Date.now()+Number(s.expires_in||3600)*1000};
 cloudSaveSession(cloudSession);return cloudSession;
}
async function cloudEnsureSession(){
 if(!cloudSession)throw Error("وارد حساب نشده‌اید.");
 if(!cloudSession.expires_at||cloudSession.expires_at<Date.now()+60000)await cloudRefresh();
 if(!cloudSession.user||!cloudSession.user.id||!cloudSession.access_token)throw Error("نشست حساب معتبر نیست؛ دوباره وارد شوید.");
 return cloudSession;
}
async function cloudAssertCurrentAccount(userId){
 if(!cloudSession||!cloudSession.user||cloudSession.user.id!==userId)throw Error("حساب هنگام عملیات ابری تغییر کرده است؛ برای جلوگیری از جابه‌جایی اطلاعات، عملیات متوقف شد.");
}
async function cloudApiRequest(path,options={}){
 const s=await cloudEnsureSession(),cfg=cloudConfig();
 if(!cfg.url||!cfg.key||!trimSlash(cfg.url).startsWith("https://"))throw Error("برای اتصال ابری، ابتدا آدرس HTTPS و کلید عمومی پروژه Supabase را ذخیره کنید.");
 const headers={apikey:cfg.key,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json",...(options.headers||{})};
 const res=await fetch(trimSlash(cfg.url)+path,{...options,headers});
 const text=await res.text();let body={};
 try{body=text?JSON.parse(text):{}}catch{body={message:text}}
 if(!res.ok)throw Error(body.message||body.msg||body.details||body.hint||body.error||("HTTP "+res.status));
 return body;
}
function cloudApplyConfig(){
 const cfg=cloudConfig();
 $("cloudConfig").elements.url.value=cfg.url||"";
 $("cloudConfig").elements.key.value=cfg.key||"";
 $("cloudAutoSync").checked=cfg.autoSync!==false;
}
function cloudMetaKey(userId){return CLOUD_SYNC_META+":"+userId}
function cloudLoadBaseline(userId){
 try{const value=JSON.parse(localStorage.getItem(cloudMetaKey(userId))||"null");return value&&value.userId===userId?value:null}
 catch{return null}
}
function cloudSaveBaseline(userId,value){
 localStorage.setItem(cloudMetaKey(userId),JSON.stringify({userId,updatedAt:value.updatedAt,localFingerprint:value.localFingerprint}));
}
async function cloudReadRemote(userId){
 const rows=await cloudApiRequest("/rest/v1/sj_user_backups?select=payload,updated_at&user_id=eq."+encodeURIComponent(userId));
 if(!Array.isArray(rows)||rows.length>1)throw Error("پاسخ جدول نسخه پشتیبان معتبر نیست.");
 if(!rows.length)return null;
 const row=rows[0];
 return {payload:validateCoreBackupData(row.payload),updated_at:row.updated_at};
}
async function cloudInsertRemote(userId,payload){
 const rows=await cloudApiRequest("/rest/v1/sj_user_backups",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({user_id:userId,payload,updated_at:new Date().toISOString()})});
 return Array.isArray(rows)&&rows.length===1?{payload:validateCoreBackupData(rows[0].payload),updated_at:rows[0].updated_at}:null;
}
async function cloudUpdateRemote(userId,expectedUpdatedAt,payload){
 const path="/rest/v1/sj_user_backups?user_id=eq."+encodeURIComponent(userId)+"&updated_at=eq."+encodeURIComponent(expectedUpdatedAt);
 const rows=await cloudApiRequest(path,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({payload,updated_at:new Date().toISOString()})});
 return Array.isArray(rows)&&rows.length===1?{payload:validateCoreBackupData(rows[0].payload),updated_at:rows[0].updated_at}:null;
}
function cloudPersistLocalData(value){
 const validated=validateCoreBackupData(value),serialized=JSON.stringify(validated);
 if(window.SJBridge){
  if(secureStorageFatal)throw Error("حافظه امن قبلی قابل خواندن نیست؛ بازیابی برای جلوگیری از بازنویسی داده مسدود شد.");
  if(!SJBridge.secureSave(serialized))throw Error("ذخیره امن محلی ناموفق بود؛ داده فعلی حفظ شد.");
  if(secureMigrationPending){try{localStorage.removeItem(KEY);secureMigrationPending=false}catch(e){console.error("Legacy backup cleanup deferred.",e)}}
 }else if(desktopStore){
  if(secureStorageFatal||!desktopStore.save(serialized))throw Error("ذخیره امن محلی ناموفق بود؛ داده فعلی حفظ شد.");
  localStorage.removeItem(KEY);
 }else localStorage.setItem(KEY,serialized);
 data=validated;lastPersistedData=serialized;renderAll();
}
async function cloudRunSync(reason="manual"){
 if(!cloudSession){cloudSetStatus("برای همگام‌سازی وارد حساب شوید.");return}
 if(cloudSyncBusy){cloudSyncRequested=true;return}
 const cfg=cloudConfig();
 if(reason!=="manual"&&cfg.autoSync===false)return;
 const sessionUserId=cloudSession.user&&cloudSession.user.id;
 if(!sessionUserId){cloudSetStatus("شناسه حساب معتبر نیست؛ دوباره وارد شوید.");return}
 const boundOwner=localStorage.getItem(CLOUD_OWNER_KEY);
 const existingBaseline=cloudLoadBaseline(sessionUserId);
 const localSnapshot=JSON.parse(JSON.stringify(data));
 const localFingerprint=SJCloudSyncCore.fingerprint(localSnapshot);
 if(boundOwner&&boundOwner!==sessionUserId){
  cloudSetStatus("اطلاعات محلی این دستگاه به حساب دیگری متصل است. برای جلوگیری از انتقال ناخواسته، همگام‌سازی خودکار متوقف شد؛ ابتدا آگاهانه «جایگزینی نسخه ابری» یا «بازیابی نسخه ابری» را انتخاب کن.");
  return;
 }
 if(!boundOwner&&!existingBaseline&&!SJCloudSyncCore.isEmptyData(localSnapshot)){
  cloudSetStatus("این دستگاه هنوز به حساب ابری متصل نشده و داده محلی دارد. برای اولین اتصال، از دکمه «جایگزینی نسخه ابری» یا «بازیابی نسخه ابری» استفاده کن تا مقصد داده با تأیید تو مشخص شود.");
  return;
 }
 cloudSyncBusy=true;
 try{
  const result=await SJCloudSyncCore.synchronize({
   userId:sessionUserId,localData:localSnapshot,
   loadBaseline:cloudLoadBaseline,saveBaseline:cloudSaveBaseline,
   readRemote:cloudReadRemote,insertRemote:cloudInsertRemote,updateRemote:cloudUpdateRemote,
   applyRemote:async payload=>{
    if(!cloudSession||!cloudSession.user||cloudSession.user.id!==sessionUserId)throw Error("حساب هنگام همگام‌سازی تغییر کرد؛ عملیات متوقف شد.");
    if(SJCloudSyncCore.fingerprint(data)!==localFingerprint)throw Error("اطلاعات محلی هنگام همگام‌سازی تغییر کرد؛ برای جلوگیری از حذف تغییرات، دوباره تلاش کنید.");
    cloudPersistLocalData(payload);
   },
   onStatus:(state,message)=>cloudSetStatus(message)
  });
  if(["uploaded","downloaded","unchanged"].includes(result.state))localStorage.setItem(CLOUD_OWNER_KEY,sessionUserId);
  const timestamp=result.updatedAt?new Date(result.updatedAt).toLocaleString(language==="fa"?"fa-IR":"en-US"):"";
  if(result.state!=="conflict"&&timestamp)cloudSetStatus("همگام‌سازی "+(result.state==="uploaded"?"ارسال شد":result.state==="downloaded"?"دریافت شد":"تأیید شد")+" · "+timestamp);
 }catch(e){cloudSetStatus("همگام‌سازی ناموفق: "+e.message)}
 finally{
  cloudSyncBusy=false;
  if(cloudSyncRequested){cloudSyncRequested=false;setTimeout(()=>cloudRunSync("queued"),250)}
 }
}
function cloudScheduleSync(){
 if(!cloudSession||cloudConfig().autoSync===false)return;
 clearTimeout(cloudSyncTimer);
 cloudSyncTimer=setTimeout(()=>cloudRunSync("local-edit"),1100);
}
function cloudStopAutoSync(){
 clearTimeout(cloudSyncTimer);clearInterval(cloudSyncPollTimer);
 cloudSyncTimer=null;cloudSyncPollTimer=null;
}
function cloudStartAutoSync(){
 cloudStopAutoSync();
 if(!cloudSession||cloudConfig().autoSync===false){cloudSetStatus("ورود انجام شده؛ همگام‌سازی خودکار خاموش است.");return}
 cloudRunSync("startup");
 cloudSyncPollTimer=setInterval(()=>{
  if(document.visibilityState==="hidden"||!navigator.onLine)return;
  cloudRunSync("poll");
 },25000);
}
$("cloudConfig").onsubmit=e=>{
 e.preventDefault();const f=new FormData(e.target);
 const url=trimSlash(f.get("url").trim()),key=f.get("key").trim();
 if(!url.startsWith("https://")||url.includes(" ")||!key){cloudSetStatus("آدرس پروژه یا کلید عمومی معتبر نیست.");return}
 localStorage.setItem(CLOUD_CFG,JSON.stringify({url,key,autoSync:$("cloudAutoSync").checked}));
 cloudSetStatus("تنظیمات اتصال ذخیره شد؛ برای شروع همگام‌سازی وارد حساب شوید.");
};
$("cloudAutoSync").onchange=()=>{
 const cfg=cloudConfig();cfg.autoSync=$("cloudAutoSync").checked;localStorage.setItem(CLOUD_CFG,JSON.stringify(cfg));
 if(cfg.autoSync)cloudStartAutoSync();else{cloudStopAutoSync();cloudSetStatus("همگام‌سازی خودکار خاموش شد؛ همگام‌سازی دستی همچنان در دسترس است.")}
};
async function cloudAuth(mode){
 try{
  const cfg=cloudConfig();if(!cfg.url||!cfg.key)throw Error("تنظیمات Supabase را ذخیره کنید.");
  const f=new FormData($("cloudAuth")),email=f.get("email").trim(),password=f.get("password");
  if(!email||password.length<8)throw Error("ایمیل و گذرواژه حداقل ۸ نویسه‌ای لازم است.");
  const endpoint=mode==="signup"?"/auth/v1/signup":"/auth/v1/token?grant_type=password";
  const s=await cloudFetch(endpoint,{method:"POST",body:JSON.stringify({email,password})});
  if(!s.access_token){cloudSetStatus("درخواست ثبت‌نام ارسال شد. اگر تأیید ایمیل فعال است، ایمیل را تأیید و سپس وارد شوید.");return}
  cloudSaveSession({...s,expires_at:Date.now()+Number(s.expires_in||3600)*1000});
  teamHideAdminPanel();
  cloudSetStatus("ورود موفق: "+(s.user?.email||email));
  cloudStartAutoSync();
  loadNotificationPreferences();
  if(document.querySelector("#workshop-team.active"))renderWorkshopTeam();
 }catch(e){cloudSetStatus("خطا: "+e.message)}
}


function notificationSetStatus(message){const el=$("notificationStatus");if(el)el.textContent=message}
function notificationApiUrl(){const cfg=cloudConfig();if(!cfg.url||!cfg.key||!trimSlash(cfg.url).startsWith("https://"))throw Error("ابتدا اتصال امن Supabase را در بخش حساب تنظیم کن.");return trimSlash(cfg.url)+"/functions/v1/sj-reminder-worker"}
async function notificationFunctionRequest(action,payload={},expectedUserId=""){
 const session=await cloudEnsureSession(),cfg=cloudConfig();
 if(expectedUserId)cloudAssertCurrentAccount(expectedUserId);
 const response=await fetch(notificationApiUrl(),{method:"POST",headers:{apikey:cfg.key,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({action,...payload})});
 const raw=await response.text();let body={};try{body=raw?JSON.parse(raw):{}}catch{body={}}
 if(expectedUserId)cloudAssertCurrentAccount(expectedUserId);
 if(!response.ok)throw Error(body.error||("HTTP "+response.status));
 return body;
}
async function notificationPublicConfig(){
 const cfg=cloudConfig(),url=notificationApiUrl()+"?action=public-config";
 const response=await fetch(url,{headers:{apikey:cfg.key}});
 const raw=await response.text();let body={};try{body=raw?JSON.parse(raw):{}}catch{body={}}
 if(!response.ok)throw Error(body.error||("HTTP "+response.status));
 return body;
}
function notificationBase64UrlBytes(value){
 const normalized=String(value||"").replace(/-/g,"+").replace(/_/g,"/");
 const padded=normalized+"=".repeat((4-normalized.length%4)%4);
 const binary=atob(padded),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}
let notificationPushConfigReady=false;
async function loadNotificationPreferences(){
 const email=$("notificationEmailEnabled"),push=$("notificationPushEnabled"),button=$("saveNotificationPreferences");
 if(!email||!push||!button)return;
 email.disabled=true;push.disabled=true;button.disabled=true;
 try{
  const session=await cloudEnsureSession(),userId=session.user.id;
  const rows=await cloudApiRequest("/rest/v1/sj_notification_preferences?select=email_enabled,push_enabled,timezone&user_id=eq."+encodeURIComponent(userId));
  cloudAssertCurrentAccount(userId);
  if(!Array.isArray(rows)||rows.length>1)throw Error("notification_preferences_response_invalid");
  const prefs=rows[0]||{};
  let pushConfigReady=false;
  try{
   const config=await notificationPublicConfig();
   pushConfigReady=config.pushEnabled===true&&typeof config.vapidPublicKey==="string"&&config.vapidPublicKey.length>0;
  }catch{/* Email preferences remain usable when Web Push is not configured. */}
  cloudAssertCurrentAccount(userId);
  notificationPushConfigReady=pushConfigReady;
  email.checked=prefs.email_enabled===true;push.checked=prefs.push_enabled===true;
  notificationSetStatus(language==="fa"?"تنظیمات اعلان از حساب ابری خوانده شد.":"Notification settings loaded from your cloud account.");
  email.disabled=false;push.disabled=!pushConfigReady&&prefs.push_enabled!==true;button.disabled=false;
 }catch(error){
  // Do not replace unknown server state with unchecked boxes. Block edits until
  // the account's preference row can be read reliably.
  notificationSetStatus((language==="fa"?"خواندن تنظیمات اعلان ناموفق بود؛ اتصال را بررسی و دوباره وارد شوید: ":"Could not load notification preferences. Check connectivity and sign in again: ")+error.message);
 }
}
async function saveNotificationPreferences(){
 const button=$("saveNotificationPreferences"),emailEnabled=$("notificationEmailEnabled").checked,pushEnabled=$("notificationPushEnabled").checked;
 // Start the browser permission request synchronously in the click handler.
 // Waiting for auth/database requests first can lose the browser's transient user activation.
 let permissionRequest=null;
 if(pushEnabled&&notificationPushConfigReady&&"Notification" in window&&Notification.permission==="default"){
  try{permissionRequest=Notification.requestPermission();permissionRequest.catch(()=>{})}catch(error){permissionRequest=Promise.reject(error);permissionRequest.catch(()=>{})}
 }
 button.disabled=true;
 try{
  const session=await cloudEnsureSession(),userId=session.user.id;
  cloudAssertCurrentAccount(userId);
  const authUser=await cloudApiRequest("/auth/v1/user");
  cloudAssertCurrentAccount(userId);
  if(authUser.id!==userId)throw Error(language==="fa"?"حساب کاربری در طول عملیات تغییر کرده است. دوباره وارد شوید.":"The signed-in account changed during this operation. Sign in again.");
  if(emailEnabled&&!authUser.email_confirmed_at)throw Error(language==="fa"?"برای فعال‌کردن ایمیل ابتدا نشانی ایمیل حساب را تأیید کن.":"Verify your account email before enabling email alerts.");

  const preferencePath="/rest/v1/sj_notification_preferences?select=user_id,email_enabled,push_enabled,timezone&user_id=eq."+encodeURIComponent(userId);
  const existingRows=await cloudApiRequest(preferencePath);
  cloudAssertCurrentAccount(userId);
  if(!Array.isArray(existingRows)||existingRows.length>1)throw Error("notification_preferences_response_invalid");
  const previousPushEnabled=existingRows.length===1&&existingRows[0].push_enabled===true;

  const outcome=await window.SJNotificationFlow.save({
   pushEnabled,
   previousPushEnabled,
   preparePush:async()=>{
    if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))throw Error(language==="fa"?"این مرورگر از Web Push پشتیبانی نمی‌کند.":"This browser does not support Web Push.");
    if(!notificationPushConfigReady)throw Error(language==="fa"?"سرویس Push آماده نیست؛ ابتدا VAPID_SUBJECT را در Supabase پیکربندی کن.":"Push is not ready; configure VAPID_SUBJECT in Supabase first.");
    if(Notification.permission==="denied")throw Error(language==="fa"?"مجوز اعلان در تنظیمات مرورگر مسدود شده است.":"Notifications are blocked in browser settings.");
    if(permissionRequest){
     const permission=await permissionRequest;
     if(permission!=="granted")throw Error(language==="fa"?"مجوز اعلان داده نشد.":"Notification permission was not granted.");
    }else if(Notification.permission!=="granted"){
     throw Error(language==="fa"?"مجوز اعلان آماده نیست؛ دوباره دکمه ذخیره را بزن.":"Notification permission is not ready; click Save again.");
    }
    cloudAssertCurrentAccount(userId);
    const config=await notificationPublicConfig();
    if(!config.pushEnabled||!config.vapidPublicKey){
     notificationPushConfigReady=false;
     push.disabled=true;
     throw Error(language==="fa"?"سرویس Push هنوز سمت سرور پیکربندی نشده است؛ VAPID_SUBJECT باید در Supabase تنظیم شود.":"Push is not configured server-side yet; configure VAPID_SUBJECT in Supabase.");
    }
    notificationPushConfigReady=true;
    const registration=await navigator.serviceWorker.ready;
    cloudAssertCurrentAccount(userId);
    let subscription=await registration.pushManager.getSubscription();
    const createdHere=!subscription;
    if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:notificationBase64UrlBytes(config.vapidPublicKey)});
    try{
     const registered=await notificationFunctionRequest("subscribe",{subscription:subscription.toJSON()},userId);
     if(registered.subscribed!==true)throw Error("push_subscription_not_confirmed");
     cloudAssertCurrentAccount(userId);
    }catch(error){
     try{await notificationFunctionRequest("unsubscribe",{endpoint:subscription.endpoint},userId)}catch{}
     if(createdHere){try{await subscription.unsubscribe()}catch{}}
     throw error;
    }
    return {
     rollback:async()=>{
      let remoteError=null;
      try{
       const result=await notificationFunctionRequest("unsubscribe",{endpoint:subscription.endpoint},userId);
       if(result.subscribed!==false)throw Error("push_unsubscribe_not_confirmed");
      }catch(error){remoteError=error}
      if(createdHere){
       const unsubscribed=await subscription.unsubscribe();
       if(unsubscribed===false&&!remoteError)remoteError=Error("browser_push_unsubscribe_failed");
      }
      if(remoteError)throw remoteError;
     }
    };
   },
   persistPreferences:async()=>{
    cloudAssertCurrentAccount(userId);
    const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
    const savedRows=await cloudApiRequest("/rest/v1/sj_notification_preferences?on_conflict=user_id",{
     method:"POST",
     headers:{Prefer:"resolution=merge-duplicates,return=representation"},
     body:JSON.stringify({user_id:userId,email_enabled:emailEnabled,push_enabled:pushEnabled,timezone,updated_at:new Date().toISOString()})
    });
    cloudAssertCurrentAccount(userId);
    if(!Array.isArray(savedRows)||savedRows.length!==1||savedRows[0].user_id!==userId||
       savedRows[0].email_enabled!==emailEnabled||savedRows[0].push_enabled!==pushEnabled){
     throw Error("notification_preferences_save_not_confirmed");
    }
    return savedRows[0];
   },
   cleanupPush:async()=>{
    cloudAssertCurrentAccount(userId);
    if(!("serviceWorker" in navigator)||!("PushManager" in window))throw Error("push_cleanup_unsupported");
    const registration=await navigator.serviceWorker.ready;
    cloudAssertCurrentAccount(userId);
    const subscription=await registration.pushManager.getSubscription();
    if(!subscription)return;
    const result=await notificationFunctionRequest("unsubscribe",{endpoint:subscription.endpoint},userId);
    if(result.subscribed!==false)throw Error("push_unsubscribe_not_confirmed");
    const unsubscribed=await subscription.unsubscribe();
    if(unsubscribed===false)throw Error("browser_push_unsubscribe_failed");
   }
  });

  if(outcome.cleanupPending){
   notificationSetStatus(language==="fa"?"تنظیمات خاموش‌سازی در حساب ذخیره شد، اما پاک‌سازی اشتراک این دستگاه کامل نشد. اتصال اینترنت و حساب را بررسی و دوباره خاموش‌سازی را ذخیره کن.":"Settings were saved with push disabled, but this device's subscription cleanup is pending. Check connectivity and retry.");
  }else{
   notificationSetStatus(language==="fa"?"تنظیمات اعلان در حساب ذخیره و تأیید شد. ایمیل به پیکربندی Resend و Push به VAPID و مرورگر پشتیبانی‌شده نیاز دارد.":"Notification preferences were saved and verified. Email still requires Resend configuration; push requires VAPID and a supported browser.");
  }
 }catch(error){
  const cleanupNote=error&&error.rollbackError?(language==="fa"?" (پاک‌سازی اشتراک قبلی هم کامل نشد؛ اعلان سمت سرور تا زمان ذخیره ترجیح خاموش می‌ماند.)":" (Subscription rollback also needs retry; server delivery remains disabled until the preference is saved.)"):"";
  notificationSetStatus((language==="fa"?"ذخیره تنظیمات ناموفق بود: ":"Could not save notification settings: ")+error.message+cleanupNote);
 }finally{button.disabled=false}
}
$("saveNotificationPreferences").addEventListener("click",saveNotificationPreferences);

let teamSelectedOrgId="";
let teamLoading=false;
let teamPendingRender=false;
function teamText(fa,en){return language==="en"?en:fa}
function teamSetStatus(message){const el=$("teamStatus");if(el)el.textContent=message}
function teamSetAccountStatus(message){const el=$("teamAccountStatus");if(el)el.textContent=message}
function teamHideAdminPanel(){const panel=$("teamAdminPanel");if(panel)panel.classList.add("hidden");["teamMembers","teamInvitations","teamDeliveryStatus"].forEach(id=>{const el=$(id);if(el){el.replaceChildren();if(id==="teamDeliveryStatus")el.classList.add("hidden")}})}
function teamRoleLabel(role){
 const labels={owner:teamText("مالک","Owner"),admin:teamText("مدیر","Admin"),technician:teamText("مکانیک","Technician"),fleet_manager:teamText("مدیر ناوگان","Fleet manager"),viewer:teamText("مشاهده‌گر","Viewer")};
 return labels[role]||role;
}
function teamRpc(name,args){
 return cloudApiRequest("/rest/v1/rpc/"+encodeURIComponent(name),{method:"POST",body:JSON.stringify(args)});
}
function teamRenderMembers(members,actorRole){
 const host=$("teamMembers");
 if(!Array.isArray(members)||!members.length){host.innerHTML=empty(teamText("عضوی برای نمایش وجود ندارد.","No members to display."));return}
 host.innerHTML=members.map(member=>{
  const immutable=member.member_role==="owner";
  const choices=["technician","fleet_manager","viewer",...(actorRole==="owner"?["admin"]:[])];
  const controls=immutable?"":'<div class="form-actions"><label>'+teamText("نقش جدید","New role")+'<select data-team-role="'+esc(member.member_user_id)+'">'+choices.map(role=>'<option value="'+role+'" '+(role===member.member_role?"selected":"")+'>'+esc(teamRoleLabel(role))+'</option>').join("")+'</select></label><button class="ghost" type="button" data-team-act="role" data-id="'+esc(member.member_user_id)+'">'+teamText("ذخیره نقش","Save role")+'</button><button class="danger" type="button" data-team-act="remove" data-id="'+esc(member.member_user_id)+'">'+teamText("حذف دسترسی","Remove access")+'</button></div>';
  return '<article class="item"><div class="item-head"><h3>'+esc(member.member_email||member.member_user_id)+'</h3><span class="badge">'+esc(teamRoleLabel(member.member_role))+'</span></div><p class="muted">'+teamText("شناسه حساب: ","Account ID: ")+esc(member.member_user_id)+'</p>'+controls+'</article>';
 }).join("");
}
function teamRenderInvitations(invitations,actorRole){
 const host=$("teamInvitations");
 if(!Array.isArray(invitations)||!invitations.length){host.innerHTML=empty(teamText("دعوت‌نامه فعالی وجود ندارد.","No pending invitations."));return}
 host.innerHTML=invitations.map(inv=>{
  const expired=Date.parse(inv.expires_at)<=Date.now();
  const canRevoke=inv.invited_role!=="admin"||actorRole==="owner";
  return '<article class="item"><div class="item-head"><h3>'+esc(inv.invited_email)+'</h3><span class="badge">'+esc(teamRoleLabel(inv.invited_role))+'</span></div><p class="muted">'+teamText("انقضا: ","Expires: ")+esc(new Date(inv.expires_at).toLocaleString(language==="fa"?"fa-IR":"en-US"))+'</p>'+(canRevoke?'<button class="danger" type="button" data-team-act="revoke-invite" data-id="'+esc(inv.invitation_id)+'">'+teamText("لغو دعوت‌نامه","Revoke invitation")+'</button>':"")+(expired?'<span class="muted">'+teamText("منقضی شده","Expired")+'</span>':"")+'</article>';
 }).join("");
}
async function renderWorkshopTeam(){
 if(teamLoading){teamPendingRender=true;return}
 teamLoading=true;
 const adminPanel=$("teamAdminPanel"),select=$("teamOrgSelect");
 try{
  if(!cloudSession){teamSetAccountStatus(teamText("برای مدیریت تعمیرگاه ابتدا از بخش حساب کاربری وارد شوید.","Sign in from Account & Cloud before managing a workshop."));select.innerHTML='<option value="">'+teamText("ابتدا وارد حساب شوید","Sign in first")+'</option>';teamHideAdminPanel();teamSetStatus("");return}
  const session=await cloudEnsureSession(),userId=session.user.id;
  teamSetAccountStatus(teamText("حساب متصل: ","Signed in: ")+(session.user.email||userId));
  const orgs=await cloudApiRequest("/rest/v1/sj_organizations?select=id,name,created_at&order=created_at.desc");
  await cloudAssertCurrentAccount(userId);
  if(!Array.isArray(orgs))throw Error(teamText("پاسخ فهرست تعمیرگاه‌ها معتبر نیست.","Invalid organization list response."));
  if(!orgs.length){select.innerHTML='<option value="">'+teamText("هنوز تعمیرگاهی ایجاد یا به آن دعوت نشده‌اید","No workshop membership yet")+'</option>';teamHideAdminPanel();teamSetStatus(teamText("برای شروع، نام تعمیرگاه را وارد و ایجاد کنید یا پس از دریافت دعوت‌نامه آن را بپذیرید.","Create a workshop or accept an invitation to join one."));return}
  if(!orgs.some(org=>org.id===teamSelectedOrgId))teamSelectedOrgId=orgs[0].id;
  select.innerHTML=orgs.map(org=>'<option value="'+esc(org.id)+'">'+esc(org.name)+'</option>').join("");
  select.value=teamSelectedOrgId;
  const requestedOrgId=teamSelectedOrgId;
  const membership=await cloudApiRequest("/rest/v1/sj_organization_members?select=role&organization_id=eq."+encodeURIComponent(requestedOrgId)+"&user_id=eq."+encodeURIComponent(userId));
  await cloudAssertCurrentAccount(userId);
  if(teamSelectedOrgId!==requestedOrgId)return;
  const actorRole=Array.isArray(membership)&&membership[0]?membership[0].role:"";
  if(!actorRole)throw Error(teamText("عضویت فعال این حساب در تعمیرگاه تأیید نشد.","This account's active workshop membership could not be verified."));
  if(!["owner","admin"].includes(actorRole)){
   teamHideAdminPanel();
   teamSetStatus(teamText("نقش شما: ","Your role: ")+teamRoleLabel(actorRole)+teamText("؛ مشاهده فهرست اعضا و مدیریت دعوت‌ها فقط برای مالک و مدیر مجاز است.","; member directory and invitation controls are restricted to owners and admins."));
   return;
  }
  adminPanel.classList.remove("hidden");
  const [members,invitations]=await Promise.all([
   teamRpc("sj_list_org_members",{target_organization_id:requestedOrgId}),
   teamRpc("sj_list_org_invitations",{target_organization_id:requestedOrgId})
  ]);
  await cloudAssertCurrentAccount(userId);
  if(teamSelectedOrgId!==requestedOrgId)return;
  teamRenderMembers(members,actorRole);
  teamRenderInvitations(invitations,actorRole);
  const roleSelect=$("teamInviteForm").elements.role;
  const adminOption=roleSelect.querySelector('option[value="admin"]');
  if(adminOption)adminOption.disabled=actorRole!=="owner";
  teamSetStatus(teamText("تعمیرگاه فعال: ","Active workshop: ")+orgs.find(org=>org.id===requestedOrgId).name+" · "+teamRoleLabel(actorRole));
 }catch(error){
  teamHideAdminPanel();
  teamSetStatus(teamText("مدیریت تعمیرگاه بارگذاری نشد: ","Workshop management could not be loaded: ")+error.message);
 }finally{teamLoading=false;if(teamPendingRender){teamPendingRender=false;renderWorkshopTeam()}}
}
$("teamOrgCreate").addEventListener("submit",async event=>{
 event.preventDefault();
 try{
  const form=event.currentTarget,name=String(new FormData(form).get("organization_name")||"").trim();
  if(name.length<2||name.length>120)throw Error(teamText("نام تعمیرگاه باید بین ۲ تا ۱۲۰ نویسه باشد.","Workshop name must be 2–120 characters."));
  const created=await teamRpc("sj_create_organization",{organization_name:name});
  teamSelectedOrgId=typeof created==="string"?created:created?.id||"";
  if(!teamSelectedOrgId)throw Error(teamText("سرور شناسه تعمیرگاه را برنگرداند.","Server did not return the new workshop ID."));
  form.reset();
  await renderWorkshopTeam();
  teamSetStatus(teamText("تعمیرگاه ایجاد شد و حساب فعلی مالک آن است.","Workshop created; the current account is its owner."));
 }catch(error){teamSetStatus(teamText("ایجاد تعمیرگاه ناموفق بود: ","Workshop creation failed: ")+error.message)}
});
$("teamOrgSelect").addEventListener("change",event=>{teamHideAdminPanel();teamSelectedOrgId=event.target.value;renderWorkshopTeam()});
$("teamReload").addEventListener("click",()=>renderWorkshopTeam());
$("teamInviteForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const form=event.currentTarget;
 const submit=form.querySelector('button[type="submit"]');
 if(submit)submit.disabled=true;
 try{
  if(!teamSelectedOrgId)throw Error(teamText("ابتدا تعمیرگاه فعال را انتخاب کنید.","Select an active workshop first."));
  const values=new FormData(form),email=String(values.get("email")||"").trim().toLowerCase(),role=String(values.get("role")||"");
  if(!email||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error(teamText("ایمیل معتبر وارد کنید.","Enter a valid email address."));
  const result=await cloudApiRequest("/functions/v1/sj-send-org-invitation",{method:"POST",body:JSON.stringify({organization_id:teamSelectedOrgId,email,role,locale:language==="fa"?"fa":"en"})});
  if(!result||result.sent!==true||typeof result.invitation_id!=="string"||result.email!==email)throw Error(teamText("سرور رسید معتبر ارسال ایمیل برنگرداند.","Server returned no valid email delivery receipt."));
  const output=$("teamDeliveryStatus");
  if(output){output.textContent=teamText("دعوت‌نامه با موفقیت به ایمیل ","Invitation email accepted for ")+email;output.classList.remove("hidden")}
  form.reset();
  await renderWorkshopTeam();
  teamSetStatus(teamText("سرویس ایمیل دعوت‌نامه را پذیرفت. تحویل به صندوق ورودی گیرنده تضمین‌شده نیست.","The email provider accepted the invitation. Inbox delivery is not guaranteed."));
 }catch(error){teamSetStatus(teamText("ارسال دعوت‌نامه ناموفق بود: ","Invitation email could not be sent: ")+error.message)}
 finally{if(submit)submit.disabled=false}
});
$("teamAcceptForm").addEventListener("submit",async event=>{
 event.preventDefault();
 try{
  const form=event.currentTarget,token=String(new FormData(form).get("token")||"").trim();
  if(!/^[a-f0-9]{64}$/.test(token))throw Error(teamText("توکن باید ۶۴ نویسه هگزادسیمال باشد.","Token must be 64 hexadecimal characters."));
  teamHideAdminPanel();
  const organizationId=await teamRpc("sj_accept_org_invitation",{invitation_token:token});
  teamSelectedOrgId=typeof organizationId==="string"?organizationId:"";
  form.reset();
  await renderWorkshopTeam();
  teamSetStatus(teamText("دعوت‌نامه پذیرفته شد و عضویت تعمیرگاه ثبت شد.","Invitation accepted and workshop membership created."));
 }catch(error){teamSetStatus(teamText("پذیرش دعوت‌نامه ناموفق بود: ","Invitation acceptance failed: ")+error.message)}
});
$("teamMembers").addEventListener("click",async event=>{
 const button=event.target.closest("[data-team-act]");if(!button)return;
 try{
  const act=button.dataset.teamAct,userId=button.dataset.id;
  if(act==="role"){
   const role=$("teamMembers").querySelector('[data-team-role="'+CSS.escape(userId)+'"]')?.value;
   if(!role)throw Error(teamText("نقش جدید انتخاب نشده است.","Select a new role."));
   if(!confirm(teamText("نقش این عضو تغییر کند؟","Change this member's role?")))return;
   await teamRpc("sj_set_org_member_role",{target_organization_id:teamSelectedOrgId,target_user_id:userId,requested_role:role});
  }else if(act==="remove"){
   if(!confirm(teamText("دسترسی این عضو از تعمیرگاه حذف شود؟","Remove this member from the workshop?")))return;
   await teamRpc("sj_remove_org_member",{target_organization_id:teamSelectedOrgId,target_user_id:userId});
  }
  await renderWorkshopTeam();
  teamSetStatus(teamText("تغییر عضویت با موفقیت ثبت شد.","Membership change saved."));
 }catch(error){teamSetStatus(teamText("تغییر عضویت انجام نشد: ","Membership change failed: ")+error.message)}
});
$("teamInvitations").addEventListener("click",async event=>{
 const button=event.target.closest('[data-team-act="revoke-invite"]');if(!button)return;
 try{
  if(!confirm(teamText("این دعوت‌نامه لغو شود؟","Revoke this invitation?")))return;
  await teamRpc("sj_revoke_org_invitation",{invitation_id:button.dataset.id});
  await renderWorkshopTeam();
  teamSetStatus(teamText("دعوت‌نامه لغو شد.","Invitation revoked."));
 }catch(error){teamSetStatus(teamText("لغو دعوت‌نامه ناموفق بود: ","Could not revoke invitation: ")+error.message)}
});
$("cloudSignIn").onclick=()=>cloudAuth("signin");
$("cloudSignUp").onclick=()=>cloudAuth("signup");
$("cloudLogout").onclick=()=>{if(window.SJBridge){if(!SJBridge.secureSessionSave("")){cloudSetStatus("خروج امن کامل نشد؛ نشست قبلی هنوز ممکن است قابل بازیابی باشد. دوباره تلاش کن.");return}}else if(window.SJSessionStore){if(!SJSessionStore.save("")){cloudSetStatus("حذف امن نشست این دستگاه ناموفق بود؛ نشست قبلی هنوز ممکن است قابل بازیابی باشد.");return}}else sessionStorage.removeItem("sj-cloud-session");cloudStopAutoSync();cloudSession=null;notificationPushConfigReady=false;if(document.querySelector("#workshop-team.active"))renderWorkshopTeam();$("notificationEmailEnabled").checked=false;$("notificationPushEnabled").checked=false;$("notificationEmailEnabled").disabled=false;$("notificationPushEnabled").disabled=false;$("saveNotificationPreferences").disabled=false;notificationSetStatus("برای مدیریت اعلان‌ها وارد حساب شوید.");cloudSetStatus("از حساب خارج شدید؛ اطلاعات محلی این دستگاه حذف نشد.")};
$("cloudSyncNow").onclick=()=>cloudRunSync("manual");
$("cloudUpload").onclick=async()=>{
 try{
  if(!confirm("نسخه ابری حساب فعلی با تمام اطلاعات محلی این دستگاه جایگزین می‌شود. اگر قبلاً با حساب دیگری کار کرده‌ای، همه داده‌های محلی به حساب فعلی ارسال می‌شوند. ابتدا نسخه پشتیبان بگیر. ادامه می‌دهی؟"))return;
  const s=await cloudEnsureSession(),localSnapshot=JSON.parse(JSON.stringify(data));
  cloudAssertCurrentAccount(s.user.id);
  const remote=await cloudReadRemote(s.user.id);
  cloudAssertCurrentAccount(s.user.id);
  const row=remote
   ?await cloudUpdateRemote(s.user.id,remote.updated_at,localSnapshot)
   :await cloudInsertRemote(s.user.id,localSnapshot);
  cloudAssertCurrentAccount(s.user.id);
  if(!row)throw Error("نسخه ابری هم‌زمان تغییر کرد؛ عملیات انجام نشد. دوباره همگام‌سازی کن.");
  cloudSaveBaseline(s.user.id,{updatedAt:row.updated_at,localFingerprint:SJCloudSyncCore.fingerprint(localSnapshot)});
  localStorage.setItem(CLOUD_OWNER_KEY,s.user.id);
  cloudSetStatus("نسخه همین دستگاه با تأیید تو در ابر ذخیره شد.");
 }catch(e){cloudSetStatus("ارسال پشتیبان ناموفق: "+e.message)}
};
$("cloudDownload").onclick=async()=>{
 try{
  if(!confirm("اطلاعات فعلی این دستگاه با نسخه ابری جایگزین شود؟ پیش از ادامه از اطلاعات فعلی پشتیبان بگیر."))return;
  const localFingerprintBefore=SJCloudSyncCore.fingerprint(data);
  const s=await cloudEnsureSession();
  cloudAssertCurrentAccount(s.user.id);
  const remote=await cloudReadRemote(s.user.id);
  cloudAssertCurrentAccount(s.user.id);
  if(!remote)throw Error("برای این حساب نسخه پشتیبانی پیدا نشد.");
  const validatedRemote=validateCoreBackupData(remote.payload);
  if(SJCloudSyncCore.fingerprint(data)!==localFingerprintBefore)throw Error("اطلاعات محلی هنگام دریافت نسخه ابری تغییر کرد؛ بازیابی برای جلوگیری از حذف تغییرات متوقف شد.");
  cloudPersistLocalData(validatedRemote);
  cloudSaveBaseline(s.user.id,{updatedAt:remote.updated_at,localFingerprint:SJCloudSyncCore.fingerprint(data)});
  localStorage.setItem(CLOUD_OWNER_KEY,s.user.id);
  cloudSetStatus("نسخه ابری بازیابی شد و مبنای همگام‌سازی تنظیم شد.");
 }catch(e){cloudSetStatus("بازیابی ناموفق: "+e.message)}
};
window.addEventListener("online",()=>{if(cloudSession)cloudRunSync("online")});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&cloudSession)cloudRunSync("visible")});

if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1")){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("SJ PWA service worker registration failed",error)))}
function setMobileMenuOpen(open){
 const side=$("side"),scrim=$("scrim"),button=$("menuBtn");
 if(!side||!scrim||!button)return;
 const visible=Boolean(open)&&window.matchMedia("(max-width: 980px)").matches;
 side.classList.toggle("open",visible);
 scrim.classList.toggle("open",visible);
 button.setAttribute("aria-expanded",String(visible));
 side.setAttribute("aria-hidden",String(window.matchMedia("(max-width: 980px)").matches&&!visible));
 document.body.classList.toggle("menu-open",visible);
}
$("menuBtn").addEventListener("click",()=>setMobileMenuOpen(!$("side").classList.contains("open")));
$("scrim").addEventListener("click",()=>setMobileMenuOpen(false));
$("side").addEventListener("click",event=>{if(event.target.closest(".tab"))setMobileMenuOpen(false)});
document.addEventListener("keydown",event=>{if(event.key==="Escape")setMobileMenuOpen(false)});
window.addEventListener("resize",()=>{if(!window.matchMedia("(max-width: 980px)").matches)setMobileMenuOpen(false)});
setMobileMenuOpen(false);
renderAll();dbHealth();loadTech();cloudLoadSession();cloudApplyConfig();if(cloudSession){cloudStartAutoSync();loadNotificationPreferences()}setInterval(dbHealth,6000);
(function consumeWorkshopInvitationLink(){
 const params=new URLSearchParams(String(location.hash||"").replace(/^#/,""));
 if(!params.has("invite"))return;
 const token=String(params.get("invite")||"").trim();
 history.replaceState(history.state,"",location.pathname+location.search);
 showPage("workshop-team");
 if(!/^[a-f0-9]{64}$/.test(token)){
  teamSetStatus(teamText("پیوند دعوت معتبر نیست یا ناقص است.","The invitation link is invalid or incomplete."));
  return;
 }
 const input=$("teamAcceptForm")?.elements?.token;
 if(input)input.value=token;
 teamSetStatus(teamText("پیوند دعوت دریافت شد. با حسابی وارد شوید که ایمیل دعوت‌نامه به آن ارسال شده است.","Invitation link loaded. Sign in with the account that received the invitation."));
})();