/* SJ automotive API provider manager: settings are non-secret; credentials use native encrypted vaults. */
(()=>{"use strict";
const KEY="sj-api-providers-v1", $=id=>document.getElementById(id), form=$("apiProviderForm"), status=$("apiStatus"), list=$("apiProviderList");
if(!form||!status||!list)return;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rows=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(x)?x.filter(v=>v&&typeof v.id==="string"):[]}catch{return []}};
const write=x=>localStorage.setItem(KEY,JSON.stringify(x));
const secureProviderId=()=>{if(!window.crypto||typeof window.crypto.getRandomValues!=="function")throw Error("مولد شناسه امن در این محیط در دسترس نیست؛ منبع ذخیره نشد.");const bytes=new Uint8Array(16);window.crypto.getRandomValues(bytes);return "api-"+Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");};
const vault=()=>{if(window.SJBridge?.secureApiSecretsLoad&&window.SJBridge?.secureApiSecretsSave)return {load(){const r=JSON.parse(SJBridge.secureApiSecretsLoad());if(!r.ok)throw Error("مخزن امن Android در دسترس نیست.");return JSON.parse(r.data||"{}")},save(x){if(!SJBridge.secureApiSecretsSave(JSON.stringify(x)))throw Error("ذخیره امن Android ناموفق بود.")}};
if(window.SJApiSecrets?.load&&window.SJApiSecrets?.save)return {load(){const r=SJApiSecrets.load();if(!r?.ok)throw Error("مخزن امن دسکتاپ در دسترس نیست.");return JSON.parse(r.data||"{}")},save(x){if(!SJApiSecrets.save(JSON.stringify(x)))throw Error("ذخیره امن دسکتاپ ناموفق بود.")}};
return null};
const getSecrets=()=>{const v=vault();if(!v)return {};return v.load()};
const putSecrets=x=>{const v=vault();if(!v&&Object.values(x).some(Boolean))throw Error("در نسخه وب/PWA امکان ذخیره امن کلید API وجود ندارد؛ کلید ذخیره نشد.");if(v)v.save(x)};
const say=(t,k="")=>{status.className="alert"+(k?" "+k:"");status.textContent=t};
const check=(base,path)=>{let root;try{root=new URL(base)}catch{throw Error("آدرس پایه معتبر نیست.")};if(root.protocol!=="https:"||root.username||root.password||root.search||root.hash||root.pathname!=="/")throw Error("آدرس پایه باید HTTPS باشد و اطلاعات ورود یا query نداشته باشد.");if(!path||path.length>1200||path.startsWith("//")||/^[a-z][a-z0-9+.-]*:/i.test(path))throw Error("مسیر باید نسبی باشد.");const p=path.replace(/\{\{query\}\}/g,encodeURIComponent("SJ API test"));const target=new URL(p,root);if(target.origin!==root.origin||target.protocol!=="https:")throw Error("مسیر از میزبان پایه خارج می‌شود.");return {root,target}};
const ALLOWED_FIELDS=new Set(["title","make","model","year","generation","engineCode","transmission","dtc","description","partNumber","specName","specValue","unit","sourceRecordId"]);
function pathValue(value,path){
 if(path==="$"||path==="")return value;
 const parts=String(path).split(".");
 if(parts.length>12||parts.some(x=>!(/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(x)||/^\[0\]$/.test(x))))throw Error("مسیر JSON نامعتبر است.");
 let current=value;
 for(const part of parts){const key=part==="[0]"?"0":part;if(["__proto__","prototype","constructor"].includes(key))throw Error("کلید مسیر JSON مجاز نیست.");if(current==null||typeof current!=="object"||!Object.prototype.hasOwnProperty.call(current,key))return undefined;current=current[key]}
 return current;
}
function parseMapping(raw){
 let mapping;try{mapping=JSON.parse(raw||"{}")}catch{throw Error("ساختار نگاشت باید JSON معتبر باشد.")}
 if(!mapping||typeof mapping!=="object"||Array.isArray(mapping))throw Error("ساختار نگاشت باید یک شیء JSON باشد.");
 const records=String(mapping.records||"").trim(),fields=mapping.fields;
 if(records&&!/^(?:\$|[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*|\.\[0\]){0,11})$/.test(records))throw Error("مسیر records معتبر نیست.");
 if(!fields||typeof fields!=="object"||Array.isArray(fields))throw Error("بخش fields در نگاشت الزامی است.");
 const clean={records,fields:{}};
 for(const [key,path] of Object.entries(fields)){
  if(!ALLOWED_FIELDS.has(key))throw Error("فیلد استاندارد پشتیبانی نمی‌شود: "+key);
  if(typeof path!=="string"||path.length>240||! /^(?:\$|[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z_][A-Za-z0-9_-]*|\.\[0\]){0,11})$/.test(path))throw Error("مسیر فیلد نامعتبر است: "+key);
  clean.fields[key]=path;
 }
 if(!Object.keys(clean.fields).length)throw Error("حداقل یک فیلد استاندارد را نگاشت کن.");
 return clean;
}
function normalizeRecords(payload,mapping){
 let records;
 if(mapping.records)records=pathValue(payload,mapping.records);
 else if(Array.isArray(payload))records=payload;
 else records=["items","results","records","vehicles","data"].map(k=>payload&&payload[k]).find(Array.isArray);
 if(!Array.isArray(records))throw Error("آرایه رکورد پیدا نشد؛ مسیر records را در نگاشت مشخص کن.");
 return records.slice(0,20).map((record,index)=>{
  const out={record_type:"automotive_external_record",record_index:index+1};
  for(const [field,path] of Object.entries(mapping.fields)){
   const value=pathValue(record,path);
   if(value===undefined||value===null||typeof value==="object")continue;
   if(field==="year"){const n=Number(value);if(Number.isInteger(n)&&n>=1886&&n<=new Date().getFullYear()+2)out.year=n;continue}
   const text=String(value).replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,field==="description"?1200:240);
   if(text)out[field]=text;
  }
  return out;
 }).filter(row=>Object.keys(row).length>2);
}
async function getJson(target,headers,maxBytes,timeoutMs,expectedOrigin){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetch(target.href,{method:"GET",headers,redirect:"manual",cache:"no-store",credentials:"omit",signal:controller.signal});
  if(response.type==="opaqueredirect"||(response.status>=300&&response.status<400))throw Error("ریدایرکت مجاز نیست.");
  if(!response.ok)throw Error("HTTP "+response.status);
  if(new URL(response.url||target.href).origin!==expectedOrigin)throw Error("پاسخ از میزبان دیگری دریافت شد.");
  if(!(response.headers.get("content-type")||"").toLowerCase().includes("application/json"))throw Error("پاسخ JSON نیست.");
  const declared=Number(response.headers.get("content-length")||0);if(declared>maxBytes)throw Error("پاسخ از سقف مجاز بزرگ‌تر است.");
  if(!response.body||typeof response.body.getReader!=="function")throw Error("خواندن امن بدنه پاسخ در این محیط پشتیبانی نمی‌شود.");
  const reader=response.body.getReader(),chunks=[];let total=0;
  try{while(true){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>maxBytes){try{await reader.cancel()}catch{}controller.abort();throw Error("پاسخ از سقف مجاز بزرگ‌تر است.");}chunks.push(part.value)}}finally{try{reader.releaseLock()}catch{}}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
  return {data:JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)),url:response.url||target.href};
 }finally{clearTimeout(timer)}
}
let latestResults=[];
function render(){const data=rows();$("apiProviderCount").textContent=String(data.length);list.innerHTML=data.length?data.map(x=>'<article class="item"><div class="item-head"><h3>'+esc(x.name)+'</h3><span class="badge '+(x.enabled?"ok":"")+'">'+(x.enabled?"فعال":"غیرفعال")+'</span></div><p>'+esc(x.baseUrl+x.path)+'</p><p>'+esc(x.domains||"دامنه نامشخص")+' · '+esc(x.market||"بازار نامشخص")+'</p><p class="muted">آخرین آزمون: '+esc(x.lastTest||"انجام نشده")+'</p><p class="muted">دستیار محلی: '+(x.useLocalAI?"مجاز":"غیرفعال")+' · هوش مصنوعی آنلاین: '+(x.sendOnlineAI?"مجاز":"غیرفعال")+'</p><div class="form-actions"><button class="ghost" data-edit="'+esc(x.id)+'">ویرایش</button><button class="ghost" data-test="'+esc(x.id)+'">آزمایش اتصال</button><button class="danger" data-delete="'+esc(x.id)+'">حذف</button></div></article>').join(""):'<div class="empty">هنوز منبع API اضافه نشده است.</div>'}
function reset(){form.reset();form.elements.id.value="";form.elements.secret.value="";form.elements.enabled.checked=true}
form.addEventListener("submit",e=>{e.preventDefault();try{
 const v=Object.fromEntries(new FormData(form).entries()),id=v.id||secureProviderId(),{root}=check(v.baseUrl,v.path);
 if(!["none","bearer","x-api-key","custom"].includes(v.auth))throw Error("روش احراز هویت معتبر نیست.");
 if(v.auth==="custom"&&!/^[A-Za-z0-9-]{1,64}$/.test(v.headerName||""))throw Error("نام هدر اختصاصی معتبر نیست.");
 const clean={id,name:String(v.name).trim(),auth:v.auth,baseUrl:root.origin,path:v.path.trim(),headerName:v.auth==="custom"?v.headerName:"",domains:String(v.domains||"").trim(),market:String(v.market||"").trim(),license:String(v.license||"").trim(),mapping:JSON.stringify(parseMapping(v.mapping||"{}")),enabled:form.elements.enabled.checked,useLocalAI:form.elements.useLocalAI.checked,sendOnlineAI:form.elements.sendOnlineAI.checked,lastTest:""};
 if(!clean.name)throw Error("نام منبع الزامی است.");
 const old=rows(),prior=old.find(x=>x.id===id),secrets=getSecrets(),nextSecrets={...secrets};
 if(prior)clean.lastTest=prior.lastTest||"";
 if(v.auth==="none")delete nextSecrets[id];else if(v.secret)nextSecrets[id]=v.secret;
 const nextRows=[...old.filter(x=>x.id!==id),clean];
 write(nextRows);
 try{putSecrets(nextSecrets)}catch(err){write(old);throw err}
 reset();render();say("تنظیمات ذخیره شد. برای بررسی واقعی دسترسی، آزمایش اتصال را اجرا کن.","ok");
 }catch(err){say(err.message||"ذخیره ناموفق بود.","bad")}});

$("apiReset").addEventListener("click",reset);
list.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;const data=rows(),row=data.find(x=>x.id===(b.dataset.edit||b.dataset.test||b.dataset.delete));if(!row)return;
if(b.dataset.edit){for(const k of ["id","name","auth","baseUrl","path","headerName","domains","market","license","mapping"])form.elements[k].value=row[k]||"";form.elements.enabled.checked=row.enabled!==false;form.elements.useLocalAI.checked=row.useLocalAI===true;form.elements.sendOnlineAI.checked=row.sendOnlineAI===true;try{getSecrets()}catch(err){say(err.message,"bad")}form.scrollIntoView({behavior:"smooth"});return}
if(b.dataset.delete){if(!confirm("منبع و کلید ذخیره‌شده آن حذف شود؟"))return;try{const secrets=getSecrets();delete secrets[row.id];putSecrets(secrets);write(data.filter(x=>x.id!==row.id));render();say("منبع و کلید حذف شد.","ok")}catch(err){say(err.message,"bad")}return}
if(b.dataset.test){b.disabled=true;say("در حال ارسال درخواست واقعی GET…");try{const {root,target}=check(row.baseUrl,row.path);if(!["none","bearer","x-api-key","custom"].includes(row.auth))throw Error("روش احراز هویت معتبر نیست.");if(row.auth==="custom"&&!/^[A-Za-z0-9-]{1,64}$/.test(row.headerName||""))throw Error("نام هدر اختصاصی معتبر نیست.");const secret=getSecrets()[row.id]||"";if(row.auth!=="none"&&!secret)throw Error("کلید API ثبت نشده است.");const headers={Accept:"application/json"};if(row.auth==="bearer")headers.Authorization="Bearer "+secret;if(row.auth==="x-api-key")headers["x-api-key"]=secret;if(row.auth==="custom")headers[row.headerName]=secret;await getJson(target,headers,1048576,10000,root.origin);write(data.map(x=>x.id===row.id?{...x,lastTest:new Date().toISOString()}:x));render();say("اتصال واقعی موفق بود و JSON معتبر دریافت شد؛ این نتیجه صحت یا مجوز داده را تأیید نمی‌کند.","ok")}catch(err){say("اتصال ناموفق: "+(err.name==="AbortError"?"مهلت درخواست تمام شد.":err.message||"خطای شبکه/CORS"),"bad")}finally{b.disabled=false}}});
$("apiSearchBtn").addEventListener("click",async()=>{
 const query=$("apiSearchQuery").value.trim();if(query.length<2){say("عبارت جست‌وجو باید حداقل دو نویسه داشته باشد.","warn");return}
 const providers=rows().filter(x=>x.enabled).slice(0,3);if(!providers.length){say("هیچ منبع فعالی ثبت نشده است.","warn");return}
 latestResults=[];$("apiSearchResults").innerHTML="";let succeeded=0,failed=0;const button=$("apiSearchBtn");button.disabled=true;say("در حال جست‌وجوی واقعی در منابع فعال…");
 for(const row of providers){
  try{
   if(!row.path.includes("{{query}}"))throw Error("مسیر باید شامل {{query}} باشد.");
   const {root}=check(row.baseUrl,row.path),target=new URL(row.path.replace(/\{\{query\}\}/g,encodeURIComponent(query)),root);
   if(target.origin!==root.origin||target.protocol!=="https:")throw Error("مقصد درخواست نامعتبر است.");
   if(!["none","bearer","x-api-key","custom"].includes(row.auth))throw Error("روش احراز هویت معتبر نیست.");if(row.auth==="custom"&&!/^[A-Za-z0-9-]{1,64}$/.test(row.headerName||""))throw Error("نام هدر اختصاصی معتبر نیست.");const secret=getSecrets()[row.id]||"";if(row.auth!=="none"&&!secret)throw Error("کلید API ثبت نشده است.");
   const headers={Accept:"application/json"};if(row.auth==="bearer")headers.Authorization="Bearer "+secret;if(row.auth==="x-api-key")headers["x-api-key"]=secret;if(row.auth==="custom")headers[row.headerName]=secret;
   const {data:content,url:sourceUrl}=await getJson(target,headers,262144,15000,root.origin);
   const mapping=parseMapping(row.mapping||"{}"),normalized=normalizeRecords(content,mapping);if(!normalized.length)throw Error("از پاسخ API رکوردی با فیلدهای نگاشت‌شده به دست نیامد.");
   latestResults.push({provider_id:row.id,provider:row.name,publisher:row.name,source_url:sourceUrl,retrieved_at:new Date().toISOString(),market_scope:row.market||"نامشخص",license_status:row.license?"شرایط استفاده توسط کاربر ثبت شده؛ مستقلاً تأیید نشده":"شرایط مجوز ثبت نشده",verification_state:"unverified-provider-data",schema_version:"sj-automotive-record-v1",record_count:normalized.length,content:normalized});succeeded++;
   const card=document.createElement("article");card.className="item";const title=document.createElement("h3");title.textContent=row.name+" — دریافت شد";const pre=document.createElement("pre");pre.className="raw";pre.textContent=JSON.stringify(content,null,2).slice(0,6000);card.append(title,pre);$("apiSearchResults").append(card);
  }catch(err){failed++;const card=document.createElement("article");card.className="item";card.textContent=row.name+": "+(err.name==="AbortError"?"مهلت درخواست تمام شد":err.message||"خطای شبکه/CORS");$("apiSearchResults").append(card)}
 }
 button.disabled=false;const kind=succeeded===0?"bad":failed>0?"warn":"ok";say("نتیجه جست‌وجو: "+succeeded+" منبع موفق، "+failed+" منبع ناموفق. نتایج دریافتی تأیید OEM محسوب نمی‌شوند؛ انتقال به دستیار فقط با اجازه جداگانه هر منبع انجام می‌شود.",kind);
});
window.SJApiSources=Object.freeze({
 list:()=>rows().filter(x=>x.enabled).map(({id,name,domains,market,baseUrl,lastTest})=>({id,name,domains,market,baseUrl,lastTest})),
 forAssistant:mode=>latestResults.filter(r=>{const p=rows().find(x=>x.id===r.provider_id&&x.enabled);return p&&(mode==="local"?p.useLocalAI===true:p.sendOnlineAI===true)}).slice(0,3).map(r=>({...r,content:r.content.slice(0,20)}))
});
})();