/*
 * Vehicle names and generic OBD data for builds without the Android database bridge.
 * Reads the pinned VehiclesDB (CC BY 4.0) and OBDex (CC0) files shipped in ./data; nothing is sent anywhere.
 */
(()=>{
const IRAN=window.SJIranModels||[];
const IRAN_SOURCE="فهرست نام مدل‌های ایرانی SJ (فقط نام، تأییدنشده)";
const cache=new Map();
function file(name){
 if(!cache.has(name))cache.set(name,fetch("./data/"+name)
  .then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()})
  .catch(err=>{cache.delete(name);throw Error("بانک داده همراه این نسخه در دسترس نیست ("+err.message+").")}));
 return cache.get(name);
}
const fold=t=>String(t||"").toLowerCase().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[\s‌_-]+/g,"");
const tokens=q=>String(q||"").trim().split(/\s+/).map(fold).filter(Boolean);
const matches=(haystack,words)=>words.length>0&&words.every(w=>haystack.includes(w));
const row=(make,model,extra)=>({make,model,year_start:null,year_end:null,generations:0,engines:0,...extra});

function iranMatches(query){
 const words=tokens(query),rows=[];
 for(const make of IRAN)for(const [en,fa] of make.models)
  if(matches(fold(make.name+make.fa+en+fa),words))rows.push(row(make.name,en+" · "+fa,{vehicle_kind:"car",body_type:null,source:IRAN_SOURCE}));
 return rows;
}
async function taxonomy(){
 const data=await file("vehicles.min.json");
 if(!data.byMake){data.names=new Map(data.makes.map(m=>[m[0],m[1]]));data.byMake=true}
 return data;
}
async function searchCatalog(query){
 const data=await taxonomy(),words=tokens(query),rows=[];
 for(const m of data.models){
  const make=data.names.get(m[0]);
  if(make&&matches(fold(make+m[2]),words)){rows.push(row(make,m[2],{vehicle_kind:m[3],body_type:m[4],source:"VehiclesDB · CC BY 4.0"}));if(rows.length===100)break}
 }
 return rows;
}

let titles=null;
const loadTitles=async()=>titles||(titles=await file("dtc-index.json"));
const family=code=>file("dtc-"+code.slice(0,2)+".json");
async function searchDtc(query){
 const q=String(query).trim().toUpperCase(),index=await loadTitles();
 let codes;
 if(/^[PBCU][0-9A-F]{1,4}$/.test(q))codes=Object.keys(index).filter(c=>c.startsWith(q));
 else{const words=tokens(query);codes=Object.keys(index).filter(c=>matches(fold(index[c]),words))}
 codes=codes.sort().slice(0,30);
 const rows=[];
 for(const code of codes){const found=(await family(code)).find(r=>r.code===code);if(found)rows.push(found)}
 return rows;
}
async function searchPid(query){
 const q=String(query).trim().toUpperCase();
 return (await file("pids.json")).filter(r=>r.pid.includes(q)||String(r.name_en).toUpperCase().includes(q)||String(r.name_de).toUpperCase().includes(q)).slice(0,60);
}
async function status(){
 const m=await file("manifest.json"),english=document.documentElement.lang==="en",n=v=>Number(v).toLocaleString(english?"en-US":"fa-IR");
 return english?"● Database ready · "+n(m.vehiclesdb.models)+" reference models and "+n(m.obdex.dtc_records)+" generic DTC codes":"● دیتابیس آماده · "+n(m.vehiclesdb.models)+" مدل و "+n(m.obdex.dtc_records)+" کد خطا";
}

/*
 * Make and model suggestions for the vehicle form; free typing still works.
 * This is our own list, not <datalist>: the native popup froze the renderer on macOS.
 */
function suggestions(){
 const form=document.getElementById("vehicleForm");if(!form)return;
 const makeInput=form.elements.make,modelInput=form.elements.model;
 const global=()=>window.SJBridge?Promise.resolve(null):taxonomy().catch(()=>null);
 const unique=values=>[...new Set(values)];

 async function makeNames(){
  const data=await global();
  return unique(IRAN.flatMap(m=>[m.fa,m.name]).concat(data?data.makes.map(m=>m[1]):[]));
 }
 async function modelNames(){
  const q=fold(makeInput.value),iran=IRAN.find(m=>fold(m.name)===q||fold(m.fa)===q),data=await global();
  const ids=new Set(data?data.makes.filter(m=>fold(m[1])===q).map(m=>m[0]):[]);
  return unique((iran?iran.models.flat():[]).concat(data?data.models.filter(m=>ids.has(m[0])).map(m=>m[2]):[]));
 }

 function combobox(input,source){
  const list=document.createElement("ul");
  list.className="suggest";list.id="sj-suggest-"+input.name;list.hidden=true;list.setAttribute("role","listbox");
  input.after(list);
  input.autocomplete="off";
  input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");
  input.setAttribute("aria-controls",list.id);input.setAttribute("aria-expanded","false");
  let options=[],active=-1,latest=0;
  const close=()=>{latest++;list.hidden=true;active=-1;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant")};
  const mark=index=>{
   active=index;
   [...list.children].forEach((li,n)=>li.setAttribute("aria-selected",String(n===index)));
   if(index>=0)input.setAttribute("aria-activedescendant",list.children[index].id);else input.removeAttribute("aria-activedescendant");
  };
  const choose=value=>{input.value=value;close();input.dispatchEvent(new Event("input",{bubbles:true}))};
  async function show(){
   const mine=++latest;
   const values=await source().catch(()=>[]);
   if(mine!==latest||document.activeElement!==input)return;
   const typed=fold(input.value);
   options=values.filter(v=>fold(v).includes(typed)&&fold(v)!==typed).slice(0,8);
   list.replaceChildren(...options.map((value,n)=>{
    const li=document.createElement("li");
    li.id=list.id+"-"+n;li.setAttribute("role","option");li.setAttribute("aria-selected","false");li.textContent=value;
    li.addEventListener("pointerdown",event=>{event.preventDefault();choose(value)});
    return li;
   }));
   active=-1;list.hidden=!options.length;input.setAttribute("aria-expanded",String(options.length>0));
  }
  input.addEventListener("focus",show);
  input.addEventListener("input",show);
  input.addEventListener("blur",close);
  input.addEventListener("keydown",event=>{
   if(list.hidden)return;
   if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();mark((active+(event.key==="ArrowDown"?1:-1)+options.length)%options.length)}
   else if(event.key==="Enter"&&active>=0){event.preventDefault();choose(options[active])}
   else if(event.key==="Escape"){event.stopPropagation();close()}
  });
 }
 combobox(makeInput,makeNames);
 combobox(modelInput,modelNames);
}
suggestions();

window.SJData={iranMatches,searchCatalog,searchDtc,searchPid,status,loadTitles,title:code=>titles?titles[code]||"":""};
})();
