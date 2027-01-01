/* App shell: navigation drawer, theme, page title and Jalali date pickers. */
(()=>{
const THEME_KEY="sj-theme";
const root=document.documentElement;
function store(key,value){try{if(value===undefined)return localStorage.getItem(key);localStorage.setItem(key,value)}catch{return null}}
function applyTheme(theme){
 root.dataset.theme=theme;
 document.querySelector('meta[name="theme-color"]').content=theme==="light"?"#eef0f3":"#07080a";
}
applyTheme(store(THEME_KEY)||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"));
$("themeBtn").onclick=()=>{const next=root.dataset.theme==="light"?"dark":"light";applyTheme(next);store(THEME_KEY,next)};

function drawer(open){
 $("side").classList.toggle("open",open);
 $("scrim").classList.toggle("open",open);
 $("menuBtn").setAttribute("aria-expanded",String(open));
}
$("menuBtn").onclick=()=>drawer(!$("side").classList.contains("open"));
$("scrim").onclick=()=>drawer(false);
function currentTitle(){
 const id=document.querySelector(".page.active")?.id;
 const tab=document.querySelector('.side .tab[data-tab="'+id+'"]');
 const label=tab?.querySelector("span");
 const group=tab?.closest("details");
 if(group)group.open=true;
 $("pageTitle").textContent=label?label.textContent:"SJ Maintenance";
}
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{drawer(false);currentTitle();scrollTo({top:0})}));
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{document.querySelector('.side .tab[data-tab="'+b.dataset.go+'"]').click()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")drawer(false)});
$("language").addEventListener("click",()=>{currentTitle();syncDates();renderAll()});

/* Jalali date picker: the native input keeps the ISO value that is stored. */
const MONTHS=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
const parts=new Intl.DateTimeFormat("en-US-u-ca-persian",{year:"numeric",month:"numeric",day:"numeric",timeZone:"UTC"});
function toJalali(date){const o={};for(const p of parts.formatToParts(date))o[p.type]=parseInt(p.value,10);return {y:o.year,m:o.month,d:o.day}}
function toGregorian(y,m,d){
 const offset=(m<=7?(m-1)*31:(m-1)*30+6)+d-1;
 const guess=Date.UTC(y+621,2,21,12)+offset*864e5;
 for(const shift of [0,-1,1,-2,2,-3,3]){
  const candidate=new Date(guess+shift*864e5),j=toJalali(candidate);
  if(j.y===y&&j.m===m&&j.d===d)return candidate.toISOString().slice(0,10);
 }
 return "";
}
const today=()=>{const n=new Date();return new Date(n.getTime()-n.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const pickers=[];
const supported=toJalali(new Date()).y<1700;
function option(value,text){const o=document.createElement("option");o.value=value;o.textContent=text;return o}
function syncDates(){for(const p of pickers)p.sync()}
function enhance(input){
 const box=document.createElement("div");box.className="jdate";
 const day=document.createElement("select"),month=document.createElement("select"),year=document.createElement("select");
 day.setAttribute("aria-label","روز");month.setAttribute("aria-label","ماه");year.setAttribute("aria-label","سال");
 const optional=input.name==="dueDate";
 const fa=n=>n.toLocaleString("fa-IR",{useGrouping:false});
 const nowYear=toJalali(new Date()).y;
 if(optional){day.append(option("","روز"));month.append(option("","ماه"));year.append(option("","سال"))}
 for(let d=1;d<=31;d++)day.append(option(d,fa(d)));
 MONTHS.forEach((name,i)=>month.append(option(i+1,name)));
 for(let y=nowYear+5;y>=nowYear-30;y--)year.append(option(y,fa(y)));
 box.append(day,month,year);input.after(box);input.required=false;
 function sync(){
  const jalali=language==="fa";
  box.classList.toggle("hidden",!jalali);input.classList.toggle("hidden",jalali);
  if(!input.value&&!optional)input.value=today();
  if(input.value){const j=toJalali(new Date(input.value+"T12:00:00Z"));day.value=j.d;month.value=j.m;year.value=j.y}
  else day.value=month.value=year.value="";
 }
 box.onchange=()=>{
  if(!day.value||!month.value||!year.value){input.value="";return}
  let d=+day.value,iso="";
  while(!(iso=toGregorian(+year.value,+month.value,d))&&d>28)d--;
  input.value=iso;day.value=d;
 };
 input.form.addEventListener("reset",()=>setTimeout(sync));
 pickers.push({sync});sync();
}
if(supported)document.querySelectorAll("input[type=date]").forEach(enhance);
window.SJUI={today,toJalali,toGregorian,go:tab=>document.querySelector('.side .tab[data-tab="'+tab+'"]').click()};
currentTitle();
})();
