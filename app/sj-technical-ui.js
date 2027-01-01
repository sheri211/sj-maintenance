/* Local, fail-closed technical-record search UI. No external API or vehicle command is used. */
(() => {
 "use strict";
 const $=id=>document.getElementById(id);
 const t=(fa,en)=>language==="fa"?fa:en;
 function vehicleForSearch(v){
  if(!v)return null;
  return {make:v.make,model:v.model,modelYear:Number(v.year),market:v.market||"",
   generation:v.generation||"",platformCode:v.platformCode||"",
   engineCode:v.engineCode||v.engine||"",engineFamily:v.engineFamily||"",
   transmissionCode:v.transmissionCode||"",ecuModule:v.ecuModule||"",
   trim:v.trim||"",drivetrain:v.drivetrain||"",bodyStyle:v.bodyStyle||""};
 }
 function fillVehicles(){
  const select=$("technicalVehicle");if(!select)return;
  const old=select.value;
  select.innerHTML='<option value="">'+t("مرجع عمومی / بدون خودرو","Generic / no vehicle")+'</option>'+
   data.vehicles.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.make+" "+v.model+" "+(v.year||""))+'</option>').join("");
  select.value=data.vehicles.some(v=>v.id===old)?old:"";
 }
 function initialStatus(){
  const el=$("technicalSearchStatus");if(!el)return;
  const status=window.SJTechnicalRetrieval?window.SJTechnicalRetrieval.status:{records:0};
  if(!status.records)el.textContent=t(
   "کاتالوگ فنیِ تأییدشده و دارای مجوز بازنشر در این نسخه رکوردی ندارد. راهنمای عمومی، مشخصات OEM محسوب نمی‌شود.",
   "This build contains no verified, redistribution-approved technical records. General guidance is not OEM specification."
  );
  else el.textContent=t("تعداد رکوردهای کاتالوگ: ","Catalog records: ")+Number(status.records).toLocaleString(language==="fa"?"fa-IR":"en-US");
 }
 function renderHits(hits){
  const box=$("technicalSearchResults");if(!box)return;
  if(!hits.length){box.innerHTML='<div class="empty">'+t("نتیجه مستند و منطبق پیدا نشد؛ هیچ مقدار فنی حدس زده نمی‌شود.","No sourced, applicable record found. No technical value has been inferred.")+'</div>';return}
  box.innerHTML=hits.map(hit=>{
   const item=window.SJTechnicalRetrieval.toKnowledge(hit),p=item.provenance||{},d=item.technical_record&&item.technical_record.data||{};
   const fit=hit.generic?t("مرجع عمومی؛ تطبیق خودرو انجام نشده","Generic reference; no vehicle fitment"):t("تطبیق دقیق: ","Exact fitment: ")+String(hit.applicability).replace("exact-fitment:","");
   const link=p.source_url&&p.source_url.startsWith("https://")?'<a href="'+esc(p.source_url)+'" target="_blank" rel="noopener noreferrer">'+t("سند منبع","Source document")+'</a>':"";
   return '<article class="technical-evidence"><div class="item-head"><h3>'+esc(item.title)+'</h3><span class="badge ok">'+esc(fit)+'</span></div>'+
    '<p><b>'+t("ناشر: ","Publisher: ")+'</b>'+esc(p.publisher||"—")+' · <b>'+t("بررسی: ","Review: ")+'</b>'+esc(p.verification_state||"—")+'</p>'+
    '<p><b>'+t("بازار: ","Market: ")+'</b>'+esc(p.market_scope||"—")+' · <b>'+t("بازه سال: ","Model years: ")+'</b>'+esc(String(p.model_year_start||"—")+(p.model_year_end?"–"+p.model_year_end:""))+'</p>'+
    '<p><b>'+t("بازبین: ","Reviewer: ")+'</b>'+esc(p.reviewer||"—")+' · <b>'+t("نسخه سند: ","Document revision: ")+'</b>'+esc(p.document_revision||"—")+'</p>'+
    (link?'<p>'+link+'</p>':"")+
    (p.content_sha256?'<p class="muted">SHA-256: <code>'+esc(p.content_sha256)+'</code></p>':"")+
    '<pre class="raw">'+esc(JSON.stringify(d,null,2))+'</pre></article>';
  }).join("");
 }
 function search(event){
  if(event)event.preventDefault();
  const query=$("technicalSearch").value.trim();
  if(!query){$("technicalSearchStatus").textContent=t("عبارت جست‌وجو را وارد کن.","Enter a search term.");return}
  const selected=$("technicalVehicle").value,vehicle=data.vehicles.find(v=>v.id===selected)||null;
  const profile=vehicleForSearch(vehicle);
  const hits=window.SJTechnicalRetrieval?window.SJTechnicalRetrieval.search(query,profile,5):[];
  renderHits(hits);
  if(hits.length){
   $("technicalSearchStatus").textContent=t("فقط رکوردهای واجد شرایطِ منبع، مجوز و تطبیق نمایش داده شده‌اند.","Only records that passed source, rights and fitment checks are shown.");return;
  }
  if(!window.SJTechnicalRetrieval||!window.SJTechnicalRetrieval.status.records){
   $("technicalSearchStatus").textContent=t(
    "در کاتالوگ توزیع این نسخه هیچ رکورد فنی تأییدشده‌ای وجود ندارد. برای مقدار دقیق، دفترچه/درگاه رسمی همان خودرو را بررسی کن.",
    "No verified technical record is distributed in this build. Consult the official documentation for this exact vehicle."
   );return;
  }
  if(vehicle&&(!profile.modelYear||profile.modelYear<1700||!profile.market||!(profile.generation||profile.platformCode||profile.engineCode||profile.transmissionCode))){
   $("technicalSearchStatus").textContent=t(
    "برای تطبیق دقیق، سال مدل میلادی، بازار عرضه و دست‌کم یکی از نسل، کد پلتفرم، کد موتور یا کد گیربکس را در پرونده خودرو تکمیل کن.",
    "Exact fitment requires a Gregorian model year, sales market and at least one of generation, platform, engine code or transmission code in the vehicle profile."
   );return;
  }
  $("technicalSearchStatus").textContent=t(
   "رکوردی با تطبیق دقیق این خودرو و عبارت پیدا نشد. نتایج عمومی یا مربوط به مدل دیگر نمایش داده نمی‌شوند.",
   "No record matches this exact vehicle and query. Generic or different-model records are not presented as a fit."
  );
 }
 $("technicalSearchForm").addEventListener("submit",search);
 document.addEventListener("sj:render",fillVehicles);
 $("language").addEventListener("click",initialStatus);
 fillVehicles();initialStatus();
 window.SJTechnicalUI=Object.freeze({search,fillVehicles});
})();