const $=id=>document.getElementById(id);let language="fa";
function status(text){$("status").textContent=text}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function health(){
 try{
  if(window.SJBridge){const d=JSON.parse(SJBridge.status());status(d.message|| (d.database_installed?"Local database ready.":"Database is not ready."));return}
  fetch("/api/health").then(r=>r.json()).then(d=>status(d.database_installed?"پایگاه داده محلی آماده است.":"دیتابیس نصب نشده است.")).catch(()=>status("سرور محلی در دسترس نیست."));
 }catch(e){status(e.message)}
}
window.SJRefreshStatus=health;
function render(items){
 $("count").textContent=items.length+(items.length===100?"+":"");
 $("items").innerHTML=items.length?items.map(x=>'<article class="item"><h3>'+esc(x.make)+' · '+esc(x.model)+'</h3><p>'+(language==="fa"?"سال تولید":"Years")+': '+esc(x.year_start||"—")+' – '+esc(x.year_end||"—")+'</p><p>'+(language==="fa"?"نسل":"Generations")+': '+esc(x.generations)+' · '+(language==="fa"?"گونه موتور":"Engine variants")+': '+esc(x.engines)+'</p></article>').join(""):'<div class="empty">نتیجه‌ای پیدا نشد.</div>';
}
async function search(){
 const q=$("query").value.trim();
 if(q.length<2){$("items").innerHTML='<div class="empty">حداقل دو نویسه وارد کنید.</div>';$("count").textContent="0";return}
 status(language==="fa"?"در حال جست‌وجو…":"Searching…");
 try{
  let items;
  if(window.SJBridge){items=JSON.parse(SJBridge.search(q))}
  else{const r=await fetch("/api/search?q="+encodeURIComponent(q));const d=await r.json();if(!r.ok)throw Error(d.error||"Search failed");items=d.items}
  render(items);status(language==="fa"?"جست‌وجو روی دیتابیس محلی انجام شد.":"Local search completed.");
 }catch(e){status(e.message);$("items").innerHTML='<div class="empty">'+esc(e.message)+'</div>'}
}
$("search").addEventListener("click",search);$("query").addEventListener("keydown",e=>{if(e.key==="Enter")search()});
$("language").addEventListener("click",()=>{language=language==="fa"?"en":"fa";document.documentElement.lang=language;document.documentElement.dir=language==="fa"?"rtl":"ltr";$("language").textContent=language==="fa"?"EN":"FA";document.querySelectorAll("[data-fa]").forEach(el=>el.textContent=el.dataset[language]);$("query").placeholder=language==="fa"?"مثلاً BMW یا Corolla":"e.g. BMW or Corolla";health()});
health();setInterval(health,4000);