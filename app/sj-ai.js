/*
 * SJ Auto Expert: offline, source-labelled car assistant with an optional online model behind the owner's server.
 * It only reads local records and knowledge. It has no path to send commands to a vehicle.
 */
(()=>{
const KB=window.SJKnowledge;
const TECHNICAL_RETRIEVAL=window.SJTechnicalRetrieval||null;
const DIAGNOSTIC_TRIAGE=window.SJDiagnosticTriage||null;
const LEVEL={stop:["bad","ادامه رانندگی را متوقف کن"],soon:["warn","به‌زودی بررسی شود"],plan:["ok","نگهداری و آگاهی"]};
const CFG_KEY="sj-ai-config-v1";

function normalize(text){
 return String(text||"").toLowerCase()
  .replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[أإآ]/g,"ا").replace(/ة|ۀ/g,"ه")
  .replace(/[ً-ْٔ]/g,"")
  .replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d))
  .replace(/‌/g," ")
  .replace(/می /g,"می").replace(/[^a-z0-9؀-ۿ ]+/g," ").replace(/\s+/g," ").trim();
}
const STOP=new Set("و در به از که را با برای من ما ماشین خودرو ماشینم خودروم یه یک هم چرا چی چیه کنم شده میشه میشود هست است دارم داره دارد وقتی خیلی the a my car is".split(" ").map(normalize));
const stem=w=>w.length>4?w.replace(/(هایم|هایش|های|ها|شده|مون|ام|ش|م)$/,""):w;
const words=text=>normalize(text).split(" ").filter(w=>w&&!STOP.has(w)).map(stem);
const index=KB.entries.map(e=>({entry:e,title:words(e.title),keys:e.keys.map(k=>({text:normalize(k),words:words(k)}))}));

function search(question){
 const text=" "+normalize(question)+" ",q=new Set(words(question));
 return index.map(item=>{
  let score=0;
  for(const key of item.keys){
   if(text.includes(" "+key.text+" ")||(key.text.length>6&&text.includes(key.text)))score=Math.max(score,8+key.words.length*3);
   else if(key.words.length>1&&key.words.every(w=>q.has(w)))score=Math.max(score,6+key.words.length*2);
  }
  score+=item.title.filter(w=>q.has(w)).length*2;
  return {entry:item.entry,score};
 }).filter(x=>x.score>=4).sort((a,b)=>b.score-a.score);
}

function describeCode(code){
 const system={P:"موتور و انتقال قدرت",C:"شاسی (ترمز، فرمان، تعلیق)",B:"بدنه و کابین",U:"شبکه ارتباطی"}[code[0]];
 const generic=code[1]==="0"||(code[0]==="P"&&code[1]==="2");
 let title=KB.codes[code]||"",source=title?KB.source:"";
 if(window.SJBridge&&SJBridge.searchDtc){
  try{const row=JSON.parse(SJBridge.searchDtc(code)).find(r=>r.code===code);if(row){title=title||row.title_en;source="OBDex (CC0) و "+KB.source}}catch{}
 }else if(window.SJData&&SJData.title(code)){title=title||SJData.title(code);source="OBDex (CC0) و "+KB.source}
 return {code,system,generic,title,source:source||KB.source};
}

function lastService(vehicleId,type){
 return data.services.filter(s=>s.vehicleId===vehicleId&&s.type===type).sort((a,b)=>String(b.date).localeCompare(a.date))[0];
}
function storedDiagnosticSessions(vehicleId){
 const pattern=/^[PBCU][0-3][0-9A-F]{3}$/;
 const bounds={rpm:[0,8000],speed:[0,260],coolant:[-40,215],load:[0,100],map:[0,255],intakeAir:[-40,215],throttle:[0,100],voltage:[0,20]};
 return (Array.isArray(data.diagnostics)?data.diagnostics:[])
  .filter(s=>s&&s.vehicleId===vehicleId).slice()
  .sort((a,b)=>String(a.startedAt||"").localeCompare(String(b.startedAt||""))).slice(-3)
  .map(session=>{
   const lines=Array.isArray(session.lines)?session.lines:[];
   const dtcCodes=[...new Set(lines.filter(x=>x&&x.eventType==="dtc-read")
    .flatMap(x=>String(x.codes||"").split(",")).map(x=>x.trim().toUpperCase()).filter(x=>pattern.test(x)))].slice(0,8);
   const freezeFrame=lines.filter(x=>x&&x.eventType==="freeze-frame").slice(-1).map(x=>({
    capturedAt:String(x.capturedAt||"").slice(0,40),summary:String(x.summary||"").slice(0,1200)
   }));
   const liveSamples=lines.filter(x=>x&&x.eventType==="sample").slice(-5).map(x=>{
    const values={};
    for(const [key,range] of Object.entries(bounds)){
     const value=x[key];
     if(typeof value==="number"&&Number.isFinite(value)&&value>=range[0]&&value<=range[1])values[key]=value;
    }
    return {capturedAt:String(x.capturedAt||"").slice(0,40),values};
   }).filter(x=>Object.keys(x.values).length);
   return {
    startedAt:String(session.startedAt||"").slice(0,40),endedAt:String(session.endedAt||"").slice(0,40),
    status:["running","completed","stopped","failed","sample_limit"].includes(session.status)?session.status:"unknown",
    dtcCodes,freezeFrame,liveSamples
   };
  });
}
function storedDiagnosticCodes(sessions){
 return (sessions||[]).flatMap(s=>(s.dtcCodes||[]).map(code=>({
  code,system:({P:"powertrain",C:"chassis",B:"body",U:"network"})[code[0]]||"unknown",
  generic:code[1]==="0"||(code[0]==="P"&&code[1]==="2"),
  source:"Stored vehicle diagnostic session",
  verification:"Recorded in a prior OBD-II session; current fault state has not been re-read."
 }))).slice(0,6);
}

/* Only licensed, verified and exact-fitment records can enter technical evidence. */
function technicalKnowledge(question,vehicleId){
 if(!TECHNICAL_RETRIEVAL)return [];
 const vehicle=vehicleId?vehicleContext(vehicleId):null;
 return TECHNICAL_RETRIEVAL.search(question,vehicle,3)
  .map(hit=>TECHNICAL_RETRIEVAL.toKnowledge(hit)).filter(Boolean);
}

/* Offline answer: structured, never invented. */
function answer(question,vehicleId){
 const codes=[...new Set((normalize(question).match(/\b[pcbu][0-3][0-9a-f]{3}\b/g)||[]).map(c=>c.toUpperCase()))].slice(0,4).map(describeCode);
 const hits=search(question);
 if(!hits.length&&codes.some(c=>/^P030/.test(c.code)))hits.push({entry:KB.entries.find(e=>e.id==="misfire"),score:9});
 const best=hits[0];
 const vehicle=data.vehicles.find(v=>v.id===vehicleId),notes=[];
 if(vehicle&&best){
  if(["oil-change","oil-light","smoke-blue","knock","periodic"].includes(best.entry.id)){
   const oil=lastService(vehicle.id,"تعویض روغن");
   notes.push(oil?"آخرین تعویض روغن ثبت‌شده: "+fmtDate(oil.date)+(oil.odometer?" در "+money(oil.odometer)+" کیلومتر":""):"برای این خودرو تعویض روغنی ثبت نشده است.");
  }
  const flagged=data.inspections.filter(i=>i.vehicleId===vehicle.id).sort((a,b)=>String(b.date).localeCompare(a.date))[0];
  if(flagged){const bad=Object.entries(flagged.checks||{}).filter(([k,s])=>s!=="good"&&s!=="not_checked"&&inspectionLabels[k]).map(([k])=>inspectionLabels[k]);if(bad.length)notes.push("در آخرین بازرسی نیازمند توجه بود: "+bad.join("، "))}
 }
 return {
  codes,notes,
  entry:best?best.entry:null,
  confidence:!best?"":best.score>=11?"بالا":best.score>=7?"متوسط":"کم",
  related:hits.slice(1,4).map(h=>h.entry),
  technicalEvidence:technicalKnowledge(question,vehicleId),
  diagnosticTriage:DIAGNOSTIC_TRIAGE?DIAGNOSTIC_TRIAGE.assess(question,storedDiagnosticSessions(vehicleId)):[]
 };
}

const list=items=>"<ul>"+items.map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul>";
function renderSafetyAssessment(items){
 if(!Array.isArray(items)||!items.length)return "";
 const isEnglish=typeof language!=="undefined"&&language==="en";
 const rows=items.map(item=>{
  const title=isEnglish?item.title_en:item.title_fa;
  const action=isEnglish?item.action_en:item.action_fa;
  const provenance=item.historical?(isEnglish?"Historical stored session; not a current ECU reading.":"ثبت‌شده در جلسه قبلی؛ وضعیت فعلی ECU نیست."):(isEnglish?"Code typed by the user; active ECU status is not confirmed.":"کد واردشده در پرسش؛ فعال بودن آن در ECU تأیید نشده است.");
  const level=item.severity==="stop"?"bad":"warn";
  return '<li><strong>'+esc(title)+'</strong><div class="alert '+level+'">'+esc(action)+'</div><small class="muted">'+esc(provenance)+(item.code?" · "+esc(item.code):"")+(item.capturedAt?" · "+esc(item.capturedAt):"")+'</small></li>';
 }).join("");
 return '<section class="src"><strong>'+(isEnglish?"Deterministic safety triage":"ارزیابی ایمنی و اولویت بررسی")+'</strong><ul>'+rows+'</ul><p class="muted">'+(isEnglish?"This is a safety triage aid, not a diagnosis or proof of a currently active fault.":"این ارزیابی فقط برای اولویت‌بندی ایمنی است؛ تشخیص قطعی یا اثبات فعال بودن خطا نیست.")+'</p></section>';
}
function renderAnswer(a){
 let html=renderSafetyAssessment(a.diagnosticTriage);
 for(const c of a.codes)html+='<h3>'+esc(c.code)+(c.title?" · "+esc(c.title):"")+'</h3><p>سیستم: '+c.system+' · '+(c.generic?"کد استاندارد عمومی":"کد اختصاصی سازنده؛ معنی دقیق آن فقط از منبع همان خودرو معلوم می‌شود")+'</p>';
 if(a.entry){
  const e=a.entry,level=LEVEL[e.level];
  html+='<h3>'+esc(e.title)+'</h3><div class="alert '+level[0]+'">'+level[1]+'</div><h4>علت‌های محتمل (رایج‌ترین اول)</h4>'+list(e.causes)+'<h4>چه چیزی را بررسی کنی</h4>'+list(e.checks)+'<p>'+esc(e.advice)+'</p>';
 }else if(!a.codes.length&&!(a.technicalEvidence||[]).length&&!(a.diagnosticTriage||[]).length){
  html+='<p>در بانک دانش من مورد مطمئنی برای این پرسش پیدا نشد و حدس نمی‌زنم. لطفاً دقیق‌تر بگو: چه علامتی می‌بینی یا می‌شنوی، چه زمانی (سرد/گرم، ترمز، سرعت) و کدام چراغ روشن است؟</p>';
 }
 if(a.notes.length)html+='<h4>از پرونده خودروی تو</h4>'+list(a.notes);
 const technical=(a.technicalEvidence||[]).map(item=>{
  const p=item.provenance||{},record=item.technical_record||{};
  const details=[p.publisher,p.document_revision,p.market_scope,p.generation,p.platform_code,p.engine_code,p.transmission_code,p.ecu_module,p.vehicle_fitment,p.verification_state,p.source_url].filter(Boolean).map(esc).join(" · ");
  const data=record.data&&typeof record.data==="object"?"<details><summary>داده ساختاریافته منبع</summary><pre>"+esc(JSON.stringify(record.data,null,2))+"</pre></details>":"";
  return "<li><strong>"+esc(item.title||item.id)+"</strong><br>"+details+data+"</li>";
 }).join("");
 if(technical)html+='<div class="src"><strong>رکوردهای فنی بازیابی‌شده و دارای منبع</strong><ul>'+technical+'</ul></div>';
 if(a.entry||a.codes.length)html+='<div class="src">منبع: '+esc(a.codes[0]?.source||KB.source)+(a.confidence?" · میزان تطابق با پرسش: "+a.confidence:"")+' · تشخیص قطعی نیست.</div>';
 return html;
}

/* Online mode */
function config(){try{return JSON.parse(localStorage.getItem(CFG_KEY)||"{}")}catch{return {}}}
function loadToken(){try{if(window.SJBridge&&SJBridge.secureAiLoad){const r=JSON.parse(SJBridge.secureAiLoad());return r.ok?r.data:""}return sessionStorage.getItem("sj-ai-token")||""}catch{return ""}}
function saveToken(token){if(window.SJBridge&&SJBridge.secureAiSave){if(!SJBridge.secureAiSave(token))throw Error("ذخیره امن توکن انجام نشد.")}else sessionStorage.setItem("sj-ai-token",token)}
/* Only non-identifying vehicle facts leave the device: no plate, VIN, notes or customer data. */
function vehicleContext(vehicleId){
 const v=data.vehicles.find(x=>x.id===vehicleId);if(!v)return null;
 const inspectionLabels={brakes:"ترمزها",tires:"لاستیک‌ها",lights:"چراغ‌ها",fluids:"مایعات و روغن‌ها",leaks:"نشتی‌ها",battery:"باتری",steering:"فرمان و تعلیق",safety:"تجهیزات ایمنی"};
 const inspectionStates=new Set(["not_checked","good","monitor","repair"]);
 const inspections=(Array.isArray(data.inspections)?data.inspections:[])
  .filter(row=>row&&row.vehicleId===v.id)
  .slice().sort((a,b)=>String(b.date||"").localeCompare(String(a.date||""))).slice(0,3)
  .map(row=>({
   date:String(row.date||"").slice(0,32),
   km:String(row.odometer||"").slice(0,32),
   checks:Object.entries(row.checks||{})
    .filter(([key,status])=>inspectionLabels[key]&&inspectionStates.has(status))
    .slice(0,8).map(([key,status])=>({item:inspectionLabels[key],status}))
  }));
 return {
  make:String(v.make),model:String(v.model),year:String(v.year||""),
  modelYear:String(v.modelYear||v.model_year||""),
  generation:String(v.generation||""),platformCode:String(v.platformCode||v.platform_code||""),
  engine:String(v.engine||""),engineCode:String(v.engineCode||v.engine_code||""),
  transmission:String(v.transmission||""),transmissionCode:String(v.transmissionCode||v.transmission_code||""),
  trim:String(v.trim||""),market:String(v.market||""),drivetrain:String(v.drivetrain||""),bodyStyle:String(v.bodyStyle||v.body_style||""),
  engineDisplacementCc:String(v.engineDisplacementCc||v.engine_displacement_cc||""),cylinderCount:String(v.cylinderCount||v.cylinder_count||""),
  fuelType:String(v.fuelType||v.fuel_type||""),induction:String(v.induction||""),powerKw:String(v.powerKw||v.power_kw||""),torqueNm:String(v.torqueNm||v.torque_nm||""),
  transmissionType:String(v.transmissionType||v.transmission_type||""),gearCount:String(v.gearCount||v.gear_count||""),emissionsStandard:String(v.emissionsStandard||v.emissions_standard||""),driveLayout:String(v.driveLayout||v.drive_layout||""),
  ecuModule:String(v.ecuModule||v.ecu_module||""),vinWmi:String(v.vinWmi||v.vin_wmi||"").toUpperCase(),
  km:String(SJGarage.currentKm(v)||""),
  services:data.services.filter(s=>s.vehicleId===v.id).sort((a,b)=>String(b.date).localeCompare(a.date)).slice(0,6).map(s=>({type:String(s.type),date:String(s.date||""),km:String(s.odometer||"")})),
  inspections
 };
}
const history=[];
async function readBoundedJson(response,maxBytes=512*1024){
 const mediaType=(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(mediaType!=="application/json"&&!mediaType.endsWith("+json"))throw Error("پاسخ سرور JSON نیست.");
 const declared=Number(response.headers.get("content-length")||0);
 if(Number.isFinite(declared)&&declared>maxBytes)throw Error("پاسخ سرور از سقف مجاز بزرگ‌تر است.");
 if(!response.body||typeof response.body.getReader!=="function")throw Error("خواندن محدود پاسخ در این محیط پشتیبانی نمی‌شود.");
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{
  while(true){
   const part=await reader.read();if(part.done)break;
   total+=part.value.byteLength;
   if(total>maxBytes){try{await reader.cancel()}catch{}throw Error("پاسخ سرور از سقف مجاز بزرگ‌تر است.");}
   chunks.push(part.value);
  }
 }finally{try{reader.releaseLock()}catch{}}
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 let payload;
 try{payload=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))}
 catch{throw Error("ساختار پاسخ سرور JSON معتبر نیست.")}
 if(!payload||typeof payload!=="object"||Array.isArray(payload))throw Error("ساختار پاسخ سرور معتبر نیست.");
 return payload;
}
async function askOnline(question,vehicleId,offline,diagnosticSessions,externalSources){
 const cfg=config();
 let endpoint;
 try{endpoint=new URL(cfg.endpoint)}catch{throw Error("آدرس سرور معتبر نیست.")}
 if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password||endpoint.search||endpoint.hash)
  throw Error("آدرس سرور باید HTTPS و بدون اطلاعات ورود، توکن query یا fragment باشد.");
 let token=loadToken();
 /* The signed-in Supabase session is only ever sent to that same Supabase project. */
 if(!token&&typeof cloudConfig==="function"&&cloudConfig().url&&new URL(cloudConfig().url).origin===endpoint.origin)token=(await cloudEnsureSession()).access_token;
 const selectedVehicle=vehicleContext(vehicleId);
 const technical=technicalKnowledge(question,vehicleId);
 const editorial=search(question).slice(0,Math.max(0,5-technical.length)).map(h=>({
  id:h.entry.id,title:h.entry.title,level:h.entry.level,causes:h.entry.causes,checks:h.entry.checks,advice:h.entry.advice,
  source:KB.source,verification:"راهنمای عمومی و ویرایشی SJ؛ تأیید اختصاصی سازنده یا خودرو نیست",
  provenance:{publisher:"SJ Maintenance editorial knowledge base",revision:KB.version,market_scope:"general; market unspecified",vehicle_fitment:"not vehicle-specific",verification_state:"editorial-general-not-OEM"}
 }));
 const knowledge=[...technical,...editorial].slice(0,5);
 const sessionCodes=storedDiagnosticCodes(diagnosticSessions);
 const diagnosticCodes=await enrichDtcEvidence([...(offline?.codes||[]),...sessionCodes]);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
 try{
  const response=await fetch(endpoint.href,{method:"POST",redirect:"error",credentials:"omit",cache:"no-store",signal:controller.signal,
   headers:{"Accept":"application/json","Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
   body:JSON.stringify({messages:[...history.slice(-6),{role:"user",content:question}],vehicle:selectedVehicle,knowledge,diagnosticCodes,diagnosticSessions,externalSources:externalSources||[],language})});
  if(new URL(response.url||endpoint.href).origin!==endpoint.origin)throw Error("مقصد پاسخ با سرور تنظیم‌شده یکسان نیست.");
  const body=await readBoundedJson(response);
  if(!response.ok||typeof body.reply!=="string")throw Error(body.error||"پاسخ سرور معتبر نبود ("+response.status+")");
  return {...body,diagnosticEvidence:diagnosticCodes,diagnosticSessions,inspectionEvidence:selectedVehicle?.inspections||[],technicalEvidence:knowledge.filter(item=>item&&item.technical_record),externalSourceEvidence:externalSources||[]};
 }finally{clearTimeout(timer)}
}

function bubble(kind,html){
 const box=document.createElement("div");box.className="msg "+kind;box.innerHTML=html;$("aiChat").append(box);
 if($("ai").classList.contains("active"))box.scrollIntoView({behavior:"smooth",block:"nearest"});
 return box;
}
const chips=items=>{$("aiChips").innerHTML=items.map(t=>'<button type="button" class="chip">'+esc(t)+'</button>').join("")};
const STARTERS=["ماشین جوش می‌آورد","چراغ چک روشن شده","پدال ترمز نرم شده","فرمان در سرعت می‌لرزد","مصرف سوخت زیاد شده","کی روغن عوض کنم؟"];

async function enrichDtcEvidence(codes){
 const output=[];
 for(const item of codes||[]){
  let enriched={...item,source:item.source||"SJ local DTC index",verification:item.generic?"کد عمومی OBD-II؛ توضیح کد به‌تنهایی تشخیص خرابی نیست":"کد غیرعمومی/دامنه نامشخص؛ معنی دقیق به ECU و سازنده وابسته است"};
  if(window.SJData&&typeof SJData.searchDtc==="function"){
   try{
    const rows=await SJData.searchDtc(item.code),row=rows.find(x=>String(x.code).toUpperCase()===item.code);
    if(row){
     const label=x=>typeof x==="string"?x:(x&&x.en)||"";
     enriched={...enriched,title:row.title_en||item.title,description:row.description_en||"",causes:(row.causes||[]).map(x=>label(x.label||x)).filter(Boolean).slice(0,8),symptoms:(row.symptoms||[]).map(label).filter(Boolean).slice(0,8),source:"OBDex · CC0-1.0",sources:(row.sources||[]).slice(0,4),reviewed:row.reviewed||"",verification:"بانک عمومی DTC؛ OEM-اختصاصی یا تشخیص قطعی نیست"};
    }
   }catch{}
  }
  output.push(enriched);
 }
 return output;
}
async function ask(question){
 const vehicleId=$("aiVehicle").value,cfg=config();
 bubble("user",esc(question));
 if(!window.SJBridge&&window.SJData&&/[pcbu][0-3۰-۳]/i.test(question))await SJData.loadTitles().catch(()=>{});
 const offline=answer(question,vehicleId);
 const recordedSessions=vehicleId?storedDiagnosticSessions(vehicleId):[];
 const sessionCodes=storedDiagnosticCodes(recordedSessions);
 const localExternalSources=window.SJApiSources?window.SJApiSources.forAssistant("local"):[];
 if(cfg.localEnabled){
  const wait=bubble("bot","<p>در حال تحلیل با مدل محلی روی همین دستگاه…</p>");
  try{
   if(!window.SJLocalAI)throw Error("ماژول هوش مصنوعی محلی بارگذاری نشده است.");
   const technical=technicalKnowledge(question,vehicleId);
   const editorial=search(question).slice(0,Math.max(0,5-technical.length)).map(h=>({
    id:h.entry.id,title:h.entry.title,level:h.entry.level,causes:h.entry.causes,
    checks:h.entry.checks,advice:h.entry.advice,source:KB.source,
    verification:"راهنمای عمومی SJ؛ تأیید اختصاصی سازنده نیست",
    provenance:{publisher:"SJ Maintenance editorial knowledge base",revision:KB.version,market_scope:"general; market unspecified",vehicle_fitment:"not vehicle-specific",verification_state:"editorial-general-not-OEM"}
   }));
   const knowledge=[...technical,...editorial].slice(0,5);
   const result=await SJLocalAI.chat({model:cfg.localModel,question,vehicle:vehicleContext(vehicleId),knowledge,diagnosticCodes:await enrichDtcEvidence([...(offline.codes||[]),...sessionCodes]),diagnosticSessions:recordedSessions,externalSources:localExternalSources,history:history.slice(-6),language});
   history.push({role:"user",content:question},{role:"assistant",content:result.reply.slice(0,2000)});
   const safety=(offline.entry&&offline.entry.level==="stop"?'<div class="alert bad">'+LEVEL.stop[1]+'</div>':"")+renderSafetyAssessment(offline.diagnosticTriage);
   const sources=(result.evidence||[]).map(x=>{
    const p=x.provenance||{};
    const details=[x.source,x.verification,p.publisher,p.revision?( "نسخه "+p.revision):"",p.record_type,p.market_scope,p.generation,p.platform_code,p.engine_code,p.transmission_code,p.ecu_module,p.vehicle_fitment,p.source_url].filter(Boolean);
    return '<li>'+esc(x.title||x.id)+' · '+details.map(esc).join(" · ")+'</li>';
   }).join("");
   const externalSourcesHtml=localExternalSources.length?'<div class="src"><strong>منابع API خارجی (تأییدنشده)</strong><ul>'+localExternalSources.map(x=>'<li>'+esc(x.provider)+' · '+esc(x.source_url)+' · '+esc(x.market_scope)+' · '+esc(x.verification_state)+'</li>').join("")+'</ul></div>':"";
   wait.innerHTML=safety+'<div class="text">'+esc(result.reply).replace(/\n/g,"<br>")+'</div><div class="src">مدل محلی Ollama · '+esc(result.model)+' · داده‌های ارسالی فقط به سرویس محلی همین دستگاه می‌روند.</div>'+(sources?'<div class="src"><strong>زمینه دانش بازیابی‌شده</strong><ul>'+sources+'</ul></div>':"");
   wait.innerHTML += externalSourcesHtml;
   chips(offline.related.length?offline.related.map(e=>e.title):STARTERS);
   return;
  }catch(err){
   wait.innerHTML='<p class="muted">هوش مصنوعی محلی پاسخ نداد ('+esc(err.message)+'). پاسخ موجود در بانک دانش SJ:</p>'+renderAnswer(offline);
   chips(offline.related.length?offline.related.map(e=>e.title):STARTERS);
   return;
  }
 }
 if(cfg.online&&cfg.endpoint){
  const wait=bubble("bot","<p>در حال فکر کردن…</p>");
  try{
   const onlineExternalSources=window.SJApiSources?window.SJApiSources.forAssistant("online"):[];
   const result=await askOnline(question,vehicleId,offline,recordedSessions,onlineExternalSources);
   history.push({role:"user",content:question},{role:"assistant",content:result.reply.slice(0,2000)});
   const safety=(offline.entry&&offline.entry.level==="stop"?'<div class="alert bad">'+LEVEL.stop[1]+'</div>':"")+renderSafetyAssessment(offline.diagnosticTriage);
   const evidence=(result.diagnosticEvidence||[]).map(x=>'<li><strong>'+esc(x.code)+'</strong> · '+esc(x.title||"شرح کد در دسترس نیست")+' · '+esc(x.source)+' · '+esc(x.verification)+'</li>').join("");
   const sessionEvidence=(result.diagnosticSessions||[]).map((s,i)=>'<li>جلسه '+(i+1)+' · '+esc(s.startedAt||"زمان نامشخص")+' · وضعیت: '+esc(s.status||"unknown")+' · کدهای ثبت‌شده: '+esc((s.dtcCodes||[]).join(", ")||"ندارد")+' · نمونه‌های تاریخی: '+esc((s.liveSamples||[]).length)+'</li>').join("");
   const inspectionEvidence=(result.inspectionEvidence||[]).map((record,i)=>'<li>بازرسی '+(i+1)+' · '+esc(record.date||"تاریخ نامشخص")+' · '+esc(record.km||"کیلومتر نامشخص")+' · '+(record.checks||[]).map(check=>esc(check.item)+": "+esc(check.status)).join("، ")+'</li>').join("");
   const technicalEvidence=(result.technicalEvidence||[]).map(item=>{const p=item.provenance||{};return '<li><strong>'+esc(item.title||item.id)+'</strong> · '+[p.publisher,p.record_type,p.document_revision,p.market_scope,p.generation,p.platform_code,p.engine_code,p.transmission_code,p.ecu_module,p.vehicle_fitment,p.verification_state,p.source_url].filter(Boolean).map(esc).join(" · ")+'</li>'}).join("");
   const externalSourcesHtml=(result.externalSourceEvidence||[]).length?'<div class="src"><strong>منابع API خارجی (تأییدنشده)</strong><ul>'+result.externalSourceEvidence.map(x=>'<li>'+esc(x.provider)+' · '+esc(x.source_url)+' · '+esc(x.market_scope)+' · '+esc(x.verification_state)+'</li>').join("")+'</ul></div>':"";
   wait.innerHTML=safety+'<div class="text">'+esc(result.reply)+'</div><div class="src">پاسخ مدل زبانی'+(result.model?" · "+esc(result.model):"")+' · ممکن است خطا داشته باشد؛ مقادیر فنی را با دفترچه خودرو تطبیق بده.</div>'+(evidence?'<div class="src"><strong>مراجع کد خطای ارسالی یا ثبت‌شده</strong><ul>'+evidence+'</ul><p>کد خطا به‌تنهایی تشخیص قطعی یا اندازه‌گیری مستقیم ECU نیست.</p></div>':"")+(sessionEvidence?'<div class="src"><strong>تاریخچه دیاگ خودرو (ثبت‌های قبلی، نه داده زنده)</strong><ul>'+sessionEvidence+'</ul></div>':"")+(inspectionEvidence?'<div class="src"><strong>چک‌لیست‌های بازرسی ثبت‌شده توسط کاربر (نه اندازه‌گیری مستقل)</strong><ul>'+inspectionEvidence+'</ul></div>':"")+(technicalEvidence?'<div class="src"><strong>رکوردهای فنی بازیابی‌شده و دارای منبع</strong><ul>'+technicalEvidence+'</ul></div>':"");
   wait.innerHTML += externalSourcesHtml;
   return;
  }catch(err){wait.innerHTML='<p class="muted">پاسخ آنلاین ناموفق بود ('+esc(err.message)+'). پاسخ آفلاین:</p>'+renderAnswer(offline)}
 }else bubble("bot",renderAnswer(offline));
 chips(offline.related.length?offline.related.map(e=>e.title):STARTERS);
}

$("aiForm").onsubmit=e=>{e.preventDefault();const q=$("aiInput").value.trim();if(!q)return;$("aiInput").value="";ask(q)};
$("aiChips").onclick=e=>{const b=e.target.closest(".chip");if(b)ask(b.textContent)};
$("aiSettingsBtn").onclick=()=>{
 const form=$("aiSettings"),cfg=config();form.classList.toggle("hidden");
 form.elements.endpoint.value=cfg.endpoint||"";form.elements.online.checked=!!cfg.online;form.elements.token.value=loadToken();
 form.elements.localEnabled.checked=!!cfg.localEnabled;
 refreshLocalModels(cfg.localModel||"");
};
async function refreshLocalModels(selected=""){
 const status=$("localAiStatus"),select=$("aiSettings").elements.localModel;
 if(!status||!select||!window.SJLocalAI)return;
 status.textContent="در حال بررسی Ollama محلی…";
 try{
  const models=await SJLocalAI.listModels();
  select.innerHTML='<option value="">انتخاب مدل محلی</option>'+models.map(m=>'<option value="'+esc(m.name)+'">'+esc(m.name)+'</option>').join("");
  const preferred=selected||models.find(m=>m.name==="sj-auto-expert:latest")?.name||models.find(m=>m.name==="sj-auto-expert")?.name||models.find(m=>m.name==="qwen3.5:4b")?.name||models[0]?.name||"";
  select.value=preferred;
  status.textContent=models.length?models.length+" مدل محلی شناسایی شد.":"Ollama وصل است اما مدلی نصب نشده است.";
 }catch(err){
  select.innerHTML='<option value="">مدلی دریافت نشد</option>';
  status.textContent="اتصال ناموفق: "+err.message;
 }
}
$("refreshLocalModels").onclick=()=>refreshLocalModels($("aiSettings").elements.localModel.value);
$("aiSettings").onsubmit=e=>{
 e.preventDefault();const f=new FormData(e.target),endpoint=String(f.get("endpoint")||"").trim(),online=f.get("online")==="on";
 const localEnabled=f.get("localEnabled")==="on",localModel=String(f.get("localModel")||"").trim();
 if(online&&!endpoint.startsWith("https://")){alert("برای پاسخ آنلاین آدرس https سرور لازم است.");return}
 if(localEnabled&&!localModel){alert("برای فعال‌سازی AI محلی ابتدا Ollama را بررسی و یک مدل نصب‌شده انتخاب کن.");return}
 try{saveToken(String(f.get("token")||"").trim());localStorage.setItem(CFG_KEY,JSON.stringify({endpoint,online,localEnabled,localModel}));e.target.classList.add("hidden")}
 catch(err){alert(err.message)}
};
function fillVehicles(){
 const select=$("aiVehicle");
 if(!select)return;
 const isEnglish=typeof language!=="undefined"&&language==="en";
 const placeholder=isEnglish?"No vehicle (general question)":"بدون خودرو (پرسش عمومی)";
 select.innerHTML='<option value="">'+esc(placeholder)+'</option>'+data.vehicles.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.make+" "+v.model+" "+(v.year||""))+'</option>').join("");
 select.value=data.vehicles.some(v=>v.id===data.selectedVehicleId)?data.selectedVehicleId:"";
}
document.addEventListener("sj:render",fillVehicles);
fillVehicles();
bubble("bot","<p>سلام! من دستیار خودروی SJ هستم. علامت یا سؤالت را بنویس، یا کد خطا را وارد کن.</p>");
chips(STARTERS);
window.SJAI={answer,search,normalize,vehicleContext};
})();
