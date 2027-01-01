/*
 * SJ Auto Expert: offline, source-labelled car assistant with an optional online model behind the owner's server.
 * It only reads local records and knowledge. It has no path to send commands to a vehicle.
 */
(()=>{
const KB=window.SJKnowledge;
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
/* Offline answer: structured, never invented. */
function answer(question,vehicleId){
 const codes=[...new Set((normalize(question).match(/\b[pcbu][0-3][0-9a-f]{3}\b/g)||[]).map(c=>c.toUpperCase()))].slice(0,4).map(describeCode);
 const hits=search(question);
 if(!hits.length&&codes.some(c=>/^P030/.test(c.code)))hits.push({entry:KB.entries.find(e=>e.id==="misfire"),score:9});
 const best=hits[0];
 const vehicle=data.vehicles.find(v=>v.id===vehicleId),notes=[];
 const fitmentVehicle=vehicle?{
  make:vehicle.make,model:vehicle.model,modelYear:Number(vehicle.year),
  market:vehicle.market||"",generation:vehicle.generation||"",
  platformCode:vehicle.platformCode||"",engineCode:vehicle.engineCode||vehicle.engine||"",
  engineFamily:vehicle.engineFamily||"",transmissionCode:vehicle.transmissionCode||"",
  ecuModule:vehicle.ecuModule||"",trim:vehicle.trim||"",
  drivetrain:vehicle.drivetrain||"",bodyStyle:vehicle.bodyStyle||""
 }:null;
 const technicalEvidence=window.SJTechnicalRetrieval
  ?window.SJTechnicalRetrieval.search(question,fitmentVehicle,3).map(hit=>window.SJTechnicalRetrieval.toKnowledge(hit)).filter(Boolean)
  :[];
 if(vehicle&&best){
  if(["oil-change","oil-light","smoke-blue","knock","periodic"].includes(best.entry.id)){
   const oil=lastService(vehicle.id,"تعویض روغن");
   notes.push(oil?"آخرین تعویض روغن ثبت‌شده: "+fmtDate(oil.date)+(oil.odometer?" در "+money(oil.odometer)+" کیلومتر":""):"برای این خودرو تعویض روغنی ثبت نشده است.");
  }
  const flagged=data.inspections.filter(i=>i.vehicleId===vehicle.id).sort((a,b)=>String(b.date).localeCompare(a.date))[0];
  if(flagged){const bad=Object.entries(flagged.checks||{}).filter(([k,s])=>s!=="good"&&s!=="not_checked"&&inspectionLabels[k]).map(([k])=>inspectionLabels[k]);if(bad.length)notes.push("در آخرین بازرسی نیازمند توجه بود: "+bad.join("، "))}
 }
 return {codes,notes,technicalEvidence,entry:best?best.entry:null,
  confidence:!best?"":best.score>=11?"بالا":best.score>=7?"متوسط":"کم",
  related:hits.slice(1,4).map(h=>h.entry)};
}

const list=items=>"<ul>"+items.map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul>";
function renderTechnicalEvidence(items){
 if(!Array.isArray(items)||!items.length)return "";
 const heading=language==="fa"?"اسناد فنی منطبق و تأییدشده":"Matched, verified technical records";
 const cards=items.map(item=>{
  const p=item.provenance||{},details=item.technical_record&&item.technical_record.data||{};
  const exact=String(p.vehicle_fitment||"").startsWith("exact-fitment:");
  const label=exact?(language==="fa"?"تطبیق دقیق خودرو":"Exact vehicle fitment"):(language==="fa"?"مرجع عمومی؛ نه مشخصات اختصاصی خودرو":"Generic reference; not vehicle-specific");
  const years=[p.model_year_start,p.model_year_end].filter(x=>x!==null&&x!==undefined).join("–");
  const link=typeof p.source_url==="string"&&p.source_url.startsWith("https://")?'<a href="'+esc(p.source_url)+'" target="_blank" rel="noopener noreferrer">'+(language==="fa"?"مشاهده منبع اصلی":"Open source document")+'</a>':"";
  return '<article class="technical-evidence"><div class="item-head"><h3>'+esc(item.title||item.id)+'</h3><span class="badge ok">'+esc(label)+'</span></div>'+
   '<p><b>'+(language==="fa"?"ناشر / منبع: ":"Publisher / source: ")+'</b>'+esc(p.publisher||item.source||"—")+'</p>'+
   '<p><b>'+(language==="fa"?"بازار: ":"Market: ")+'</b>'+esc(p.market_scope||"—")+' · <b>'+(language==="fa"?"سال مدل: ":"Model year: ")+'</b>'+esc(years||"—")+'</p>'+
   '<p><b>'+(language==="fa"?"وضعیت بررسی: ":"Verification: ")+'</b>'+esc(p.verification_state||"—")+' · '+esc(p.review_method||"—")+'</p>'+
   '<p><b>'+(language==="fa"?"بازبین: ":"Reviewer: ")+'</b>'+esc(p.reviewer||"—")+' · <b>'+(language==="fa"?"شناسه سند: ":"Document ID: ")+'</b>'+esc(p.document_id||"—")+'</p>'+
   (link?'<p>'+link+'</p>':"")+
   (p.content_sha256?'<p class="muted">'+(language==="fa"?"SHA-256 سند: ":"Document SHA-256: ")+'<code>'+esc(p.content_sha256)+'</code></p>':"")+
   '<pre class="raw">'+esc(JSON.stringify(details,null,2).slice(0,5000))+'</pre></article>';
 }).join("");
 return '<section class="technical-evidence-list"><h4>'+heading+'</h4>'+cards+'</section>';
}
function renderAnswer(a){
 let html="";
 for(const c of a.codes)html+='<h3>'+esc(c.code)+(c.title?" · "+esc(c.title):"")+'</h3><p>سیستم: '+c.system+' · '+(c.generic?"کد استاندارد عمومی":"کد اختصاصی سازنده؛ معنی دقیق آن فقط از منبع همان خودرو معلوم می‌شود")+'</p>';
 html+=renderTechnicalEvidence(a.technicalEvidence);
 if(a.entry){
  const e=a.entry,level=LEVEL[e.level];
  html+='<h3>'+esc(e.title)+'</h3><div class="alert '+level[0]+'">'+level[1]+'</div><h4>علت‌های محتمل (رایج‌ترین اول)</h4>'+list(e.causes)+'<h4>چه چیزی را بررسی کنی</h4>'+list(e.checks)+'<p>'+esc(e.advice)+'</p>';
 }else if(!a.codes.length&&!(a.technicalEvidence||[]).length){
  html+='<p>در بانک دانش من مورد مطمئنی برای این پرسش پیدا نشد و حدس نمی‌زنم. لطفاً دقیق‌تر بگو: چه علامتی می‌بینی یا می‌شنوی، چه زمانی (سرد/گرم، ترمز، سرعت) و کدام چراغ روشن است؟</p>';
 }
 if(a.notes.length)html+='<h4>از پرونده خودروی تو</h4>'+list(a.notes);
 if(a.entry||a.codes.length)html+='<div class="src">منبع: '+esc(a.codes[0]?.source||KB.source)+(a.entry?(language==="fa"?" · راهنمای عمومی SJ؛ تأییدیهٔ OEM ندارد":" · General SJ guidance; not OEM-verified"):"")+(a.confidence?" · میزان تطابق با پرسش: "+a.confidence:"")+' · تشخیص قطعی نیست.</div>';
 return html;
}

/* Online mode */
function config(){try{return JSON.parse(localStorage.getItem(CFG_KEY)||"{}")}catch{return {}}}
function loadToken(){try{if(window.SJBridge&&SJBridge.secureAiLoad){const r=JSON.parse(SJBridge.secureAiLoad());return r.ok?r.data:""}return sessionStorage.getItem("sj-ai-token")||""}catch{return ""}}
function saveToken(token){if(window.SJBridge&&SJBridge.secureAiSave){if(!SJBridge.secureAiSave(token))throw Error("ذخیره امن توکن انجام نشد.")}else sessionStorage.setItem("sj-ai-token",token)}
/* Only non-identifying vehicle facts leave the device: no plate, VIN, notes or customer data. */
function vehicleContext(vehicleId){
 const v=data.vehicles.find(x=>x.id===vehicleId);if(!v)return null;
 return {make:String(v.make),model:String(v.model),year:String(v.year||""),engine:String(v.engine||""),km:String(SJGarage.currentKm(v)||""),
  services:data.services.filter(s=>s.vehicleId===v.id).sort((a,b)=>String(b.date).localeCompare(a.date)).slice(0,6).map(s=>({type:String(s.type),date:String(s.date||""),km:String(s.odometer||"")}))};
}
const history=[];
async function askOnline(question,vehicleId){
 const cfg=config(),endpoint=new URL(cfg.endpoint);
 if(endpoint.protocol!=="https:")throw Error("آدرس سرور باید https باشد.");
 let token=loadToken();
 /* The signed-in Supabase session is only ever sent to that same Supabase project. */
 if(!token&&typeof cloudConfig==="function"&&cloudConfig().url&&new URL(cloudConfig().url).origin===endpoint.origin)token=(await cloudEnsureSession()).access_token;
 const knowledge=search(question).slice(0,3).map(h=>({title:h.entry.title,level:h.entry.level,causes:h.entry.causes,checks:h.entry.checks,advice:h.entry.advice}));
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
 try{
  const response=await fetch(endpoint.href,{method:"POST",signal:controller.signal,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
   body:JSON.stringify({messages:[...history.slice(-6),{role:"user",content:question}],vehicle:vehicleContext(vehicleId),knowledge,language})});
  const body=await response.json();
  if(!response.ok||typeof body.reply!=="string")throw Error(body.error||"پاسخ سرور معتبر نبود ("+response.status+")");
  return body;
 }finally{clearTimeout(timer)}
}

function bubble(kind,html){
 const box=document.createElement("div");box.className="msg "+kind;box.innerHTML=html;$("aiChat").append(box);
 if($("ai").classList.contains("active"))box.scrollIntoView({behavior:"smooth",block:"nearest"});
 return box;
}
const chips=items=>{$("aiChips").innerHTML=items.map(t=>'<button type="button" class="chip">'+esc(t)+'</button>').join("")};
const STARTERS=["ماشین جوش می‌آورد","چراغ چک روشن شده","پدال ترمز نرم شده","فرمان در سرعت می‌لرزد","مصرف سوخت زیاد شده","کی روغن عوض کنم؟"];

async function ask(question){
 const vehicleId=$("aiVehicle").value,cfg=config();
 bubble("user",esc(question));
 if(!window.SJBridge&&window.SJData&&/[pcbu][0-3۰-۳]/i.test(question))await SJData.loadTitles().catch(()=>{});
 const offline=answer(question,vehicleId);
 if(cfg.online&&cfg.endpoint){
  const wait=bubble("bot","<p>در حال فکر کردن…</p>");
  try{
   const result=await askOnline(question,vehicleId);
   history.push({role:"user",content:question},{role:"assistant",content:result.reply.slice(0,2000)});
   const safety=offline.entry&&offline.entry.level==="stop"?'<div class="alert bad">'+LEVEL.stop[1]+'</div>':"";
   wait.innerHTML=safety+renderTechnicalEvidence(offline.technicalEvidence)+'<div class="text">'+esc(result.reply)+'</div><div class="src">پاسخ مدل زبانی'+(result.model?" · "+esc(result.model):"")+' · ممکن است خطا داشته باشد؛ مقادیر فنی را با دفترچه خودرو تطبیق بده.</div>';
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
};
$("aiSettings").onsubmit=e=>{
 e.preventDefault();const f=new FormData(e.target),endpoint=String(f.get("endpoint")).trim(),online=f.get("online")==="on";
 if(online&&!endpoint.startsWith("https://")){alert("برای پاسخ آنلاین آدرس https سرور لازم است.");return}
 try{saveToken(String(f.get("token")).trim());localStorage.setItem(CFG_KEY,JSON.stringify({endpoint,online}));e.target.classList.add("hidden")}
 catch(err){alert(err.message)}
};
function fillVehicles(){
 const select=$("aiVehicle"),old=select.value;
 select.innerHTML='<option value="">بدون خودرو (پرسش عمومی)</option>'+data.vehicles.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.make+" "+v.model+" "+(v.year||""))+'</option>').join("");
 select.value=data.vehicles.some(v=>v.id===old)?old:(data.vehicles[0]?.id||"");
}
document.addEventListener("sj:render",fillVehicles);
fillVehicles();
bubble("bot","<p>سلام! من دستیار خودروی SJ هستم. علامت یا سؤالت را بنویس، یا کد خطا را وارد کن.</p>");
chips(STARTERS);
window.SJAI={answer,search,normalize,vehicleContext,renderAnswer};
})();
