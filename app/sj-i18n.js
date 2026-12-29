/* SJ Maintenance bilingual UI layer.
 * Translates authored Persian UI copy without touching user data or technical identifiers.
 * Text nodes are tracked so switching back to Persian restores the exact source copy.
 */
(()=>{
"use strict";
const translations={
"● بررسی دیتابیس":"● Database status",
"خودروی تو، زیر نظر دقیق":"Your vehicle, under control",
"سرویس، هزینه، عیب‌یابی و تعمیرگاه در یک پرونده امن روی دستگاه خودت.":"Service, costs, diagnostics and workshop records in one secure on-device profile.",
"خودروهای ثبت‌شده":"Registered vehicles","سوابق سرویس":"Service records","یادآورهای فعال":"Active reminders","هزینه ثبت‌شده":"Recorded costs","بازرسی‌های ثبت‌شده":"Inspections recorded","آخرین فعالیت‌ها":"Recent activity","هنوز فعالیتی ثبت نشده است.":"No activity recorded yet.",
"خودروهای من":"My vehicles","＋ افزودن خودرو":"＋ Add vehicle","برند":"Make","مدل":"Model","سال ساخت":"Model year","کد موتور":"Engine code","پلاک / شناسه":"Registration / ID","کیلومتر فعلی":"Current odometer","مشتری تعمیرگاه (اختیاری)":"Workshop customer (optional)","اطلاعات دقیق پیکربندی برای تطبیق فنی (اختیاری)":"Exact configuration for technical matching (optional)","فقط اطلاعاتی را ثبت کن که از مدرک معتبر خودرو می‌دانی. این اطلاعات برای محدودکردن جست‌وجوی مشخصات سازنده است؛ فیلد خالی به معنی «نامشخص» است.":"Enter only details supported by reliable vehicle documents. These fields narrow manufacturer-data searches; blank means unknown.",
"بازار / کشور":"Market / country","Model Year میلادی":"Model year (Gregorian)","نسل خودرو":"Vehicle generation","کد پلتفرم":"Platform code","کد دقیق موتور":"Exact engine code","کد دقیق گیربکس":"Exact transmission code","ماژول ECU":"ECU module","تیپ / تریم":"Trim","سیستم انتقال نیرو":"Drivetrain","نوع بدنه":"Body style","حجم موتور (cc)":"Displacement (cc)","تعداد سیلندر":"Cylinder count","نوع سوخت":"Fuel type","تنفس موتور":"Induction","قدرت (kW)":"Power (kW)","گشتاور (Nm)":"Torque (Nm)","نوع گیربکس":"Transmission type","تعداد دنده":"Gear count","استاندارد آلایندگی":"Emissions standard","آرایش انتقال نیرو":"Drive layout","WMI سه‌کاراکتری":"Three-character WMI","فقط سه نویسه اول VIN؛ شماره شاسی کامل را وارد نکن.":"Enter only the first three VIN characters; do not enter the full VIN.",
"ذخیره خودرو":"Save vehicle","لغو":"Cancel","خودرویی ثبت نشده است.":"No vehicles added yet.","جست‌وجو":"Search","برای جست‌وجو حداقل دو نویسه وارد کن. دیتابیس فنی در اولین اجرا دریافت می‌شود؛ در صورت شکست اتصال می‌توانی دریافت را دوباره اجرا کنی.":"Enter at least two characters. The technical database downloads on first launch; retry if the download fails.",
"تلاش دوباره برای دریافت دیتابیس نسل و موتور":"Retry generation and engine database download","نتایج جست‌وجو اینجا نمایش داده می‌شوند.":"Search results will appear here.","جزئیات خودرو":"Vehicle details","بستن":"Close",
"سوابق سرویس و تعمیر":"Service and repair history","＋ ثبت سرویس":"＋ Add service","خودرو":"Vehicle","تاریخ":"Date","نوع عملیات":"Operation","تعویض روغن":"Oil change","سرویس دوره‌ای":"Scheduled service","تعمیر":"Repair","بازدید فنی":"Inspection","تعویض قطعه":"Parts replacement","سایر":"Other","کیلومتر":"Odometer","هزینه (واحد دلخواه)":"Cost (your currency)","شرح عملیات":"Work description","ذخیره سابقه":"Save record","سابقه‌ای ثبت نشده است.":"No service records yet.",
"＋ یادآور جدید":"＋ New reminder","عنوان":"Title","تاریخ سررسید":"Due date","کیلومتر سررسید":"Due odometer","تکرار هر چند روز (اختیاری)":"Repeat every (days, optional)","تکرار هر چند کیلومتر (اختیاری)":"Repeat every (km, optional)","فاصله‌ها را فقط مطابق دفترچه یا برنامه تأییدشده خودروی خود وارد کن. این برنامه فاصله OEM را حدس نمی‌زند. پس از زدن «انجام شد»، یادآور بعدی از تاریخ و کیلومتر ثبت‌شده ساخته می‌شود.":"Use intervals from your vehicle manual or a verified service schedule only. This app does not guess OEM intervals. Marking a reminder complete creates the next occurrence from the recorded date and odometer.",
"ذخیره یادآور":"Save reminder","یادآوری وجود ندارد.":"No reminders yet.","بازرسی وضعیت خودرو":"Vehicle condition inspection","＋ ثبت بازرسی":"＋ Add inspection","تاریخ بازرسی":"Inspection date","کیلومتر خودرو":"Vehicle odometer","سیستم ترمز":"Braking system","بررسی نشده":"Not checked","سالم":"Good","نیازمند پیگیری":"Monitor","نیازمند اقدام":"Action required","لاستیک‌ها و آج":"Tyres and tread","چراغ‌ها و علائم نوری":"Lights and signals","مایعات و روغن‌ها":"Fluids and oils","نشتی‌ها":"Leaks","باتری و اتصالات":"Battery and connections","فرمان و تعلیق":"Steering and suspension","تجهیزات ایمنی و دید":"Safety and visibility equipment","یادداشت بازرسی":"Inspection notes","ذخیره بازرسی":"Save inspection",
"این چک‌لیست برای ثبت وضعیت مشاهده‌شده توسط کاربر است؛ برنامه از روی آن سلامت قطعی قطعه یا انطباق با برنامه سرویس سازنده را نتیجه‌گیری نمی‌کند. موارد «نیازمند اقدام» را پیش از استفاده از خودرو بررسی تخصصی کن.":"This checklist records user-observed conditions. It does not certify component health or OEM service compliance. Have items marked Action required professionally checked before driving.",
"هنوز بازرسی‌ای ثبت نشده است.":"No inspections recorded yet.","پشتیبان‌گیری و بازیابی":"Backup and restore","اطلاعات خودروها، سوابق سرویس و یادآورها روی همین دستگاه نگهداری می‌شوند. برای جلوگیری از حذف اطلاعات، مرتباً نسخه پشتیبان بگیر.":"Vehicle data, service records and reminders are stored on this device. Create backups regularly to prevent data loss.",
"نمایش متن پشتیبان":"Show backup text","دانلود فایل پشتیبان JSON":"Download JSON backup","بازیابی از فایل JSON پشتیبان":"Restore from JSON backup","کپی متن پشتیبان":"Copy backup text",
"حساب کاربری و همگام‌سازی ابری":"Account and cloud sync","ذخیره تنظیمات اتصال":"Save connection settings","ایمیل":"Email","گذرواژه":"Password","ورود":"Sign in","ساخت حساب":"Create account","خروج":"Sign out","هنوز به حسابی متصل نشده‌اید.":"You are not signed in yet.","همگام‌سازی اکنون":"Sync now","جایگزینی نسخه ابری با این دستگاه":"Replace cloud copy with this device","بازیابی نسخه ابری روی این دستگاه":"Restore cloud copy to this device",
"کتابخانه نقشه و اطلاعات فنی":"Technical document library","نوع مدرک":"Document type","نقشه انفجاری قطعات":"Exploded parts diagram","نقشه سیم‌کشی":"Wiring diagram","راهنمای تعمیر / یادداشت فنی":"Repair manual / technical note","سال / بازه سال":"Year / year range","نسل / کد پلتفرم":"Generation / platform code","کد گیربکس":"Transmission code","بازار خودرو":"Vehicle market","نسخه / شماره سند":"Edition / document number","عنوان مدرک":"Document title","منبع (URL یا شماره سند)":"Source (URL or document number)","مجوز / حق استفاده":"License / usage rights","انتخاب کنید":"Select","مالک اثر / تولید خودم":"I own the rights / created it","مجوز کتبی بازنشر":"Written redistribution permission","فقط استفاده شخصی؛ عدم بازنشر":"Personal use only; no redistribution","فایل سند یا تصویر (حداکثر ۳۰ مگابایت)":"Document or image file (max 30 MB)","یادداشت یا دستورالعمل متنی":"Notes or text instructions","ذخیره در کتابخانه محلی":"Save to local library","ذخیره‌سازی با IndexedDB مرورگر انجام می‌شود.":"Stored using browser IndexedDB.","مدارک ذخیره‌شده":"Saved documents","خروجی پشتیبان کتابخانه فنی":"Export technical library backup","بازیابی / ادغام نسخه پشتیبان":"Restore / merge backup",
"مدیریت API و منابع اطلاعات خودرو":"API and vehicle-data sources","نام منبع":"Source name","احراز هویت":"Authentication","بدون کلید":"No key","هدر اختصاصی":"Custom header","آدرس پایه HTTPS":"HTTPS base URL","مسیر جست‌وجو (GET)":"Search path (GET)","نام هدر اختصاصی":"Custom header name","کلید API / توکن":"API key / token","دامنه اطلاعات":"Data coverage","بازار / محدوده خودرو":"Market / vehicle scope","نگاشت پاسخ JSON به ساختار خودرو":"Map JSON response to vehicle schema","مجوز و شرایط استفاده":"License and terms of use","منبع فعال باشد":"Enable source","اجازه استفاده در دستیار محلی":"Allow local assistant use","اجازه ارسال به هوش مصنوعی آنلاین":"Allow sending to online AI","ذخیره منبع":"Save source","پاک‌کردن فرم":"Clear form","هنوز منبعی ثبت نشده است.":"No sources configured yet.","جست‌وجو در منابع متصل":"Search connected sources","عبارت جست‌وجو را خودت وارد کن؛ فقط همین عبارت برای APIها ارسال می‌شود. اطلاعات خودرو، VIN، پلاک و یادداشت‌های تعمیر به‌طور خودکار ارسال نمی‌شوند.":"Enter the search query yourself. Only this query is sent to APIs; vehicle details, VIN, registration and repair notes are not sent automatically.",
"عبارت جست‌وجو در منابع":"Search query","جست‌وجوی منابع":"Search sources","منابع ثبت‌شده":"Configured sources","هنوز منبعی اضافه نشده است.":"No sources added yet.","محدودیت‌های فعلی":"Current limitations",
"درگاه‌های رسمی اطلاعات تعمیراتی":"Official repair information portals","دسترسی مجاز / اشتراکی":"Authorized / subscription access","ورود به BMW AOS":"Open BMW AOS","دسترسی کارگاهی":"Workshop access","ورود به Mercedes-Benz B2B Connect":"Open Mercedes-Benz B2B Connect","تغییر سامانه در دسامبر ۲۰۲۶":"Platform change in December 2026","ورود به Audi erWin":"Open Audi erWin","ثبت‌نام و اشتراک":"Registration and subscription","ورود به Porsche PCSS":"Open Porsche PCSS",
"بانک آفلاین کدهای خطا (DTC)":"Offline diagnostic trouble code (DTC) database","راهنمای پارامترهای OBD-II (PID)":"OBD-II parameter (PID) reference","جست‌وجو در بانک آفلاین Mode 01 و Mode 09.":"Search the offline Mode 01 and Mode 09 database.","مشخصات نسخه‌های ثبت‌شده در EPA":"EPA vehicle configuration data","رمزگشایی VIN، فراخوان و شکایت‌های ثبت‌شده":"VIN decoding, recalls and reported complaints","شماره شاسی ۱۷ رقمی (VIN)":"17-character vehicle identification number (VIN)","رمزگشایی و بررسی سوابق ایمنی":"Decode VIN and review safety records",
"اتصال آداپتور ELM327":"Connect ELM327 adapter","دامنه واقعی دیاگ در این نسخه":"Actual diagnostic coverage in this release","Android · محدود":"Android · Limited","خودروی مربوط به این جلسه دیاگ":"Vehicle for this diagnostic session","دستگاه‌های بلوتوث جفت‌شده":"Paired Bluetooth devices","برای بارگذاری دستگاه‌ها بزنید":"Tap to load devices","بارگذاری دستگاه‌ها":"Load devices","اتصال":"Connect","قطع اتصال":"Disconnect","آداپتور متصل نیست.":"Adapter is not connected.","خواندن یک‌باره داده‌ها":"Read data once","شروع پایش زنده":"Start live monitoring","توقف پایش":"Stop monitoring","خواندن کدهای خطا (DTC)":"Read diagnostic trouble codes (DTC)","خواندن Freeze Frame (Mode 02)":"Read Freeze Frame (Mode 02)","برای پایش زنده، ابتدا ELM327 را متصل و آماده کنید.":"Connect and initialize ELM327 before starting live monitoring.",
"دور موتور":"Engine RPM","سرعت خودرو":"Vehicle speed","دمای آب":"Coolant temperature","بار موتور":"Engine load","فشار مطلق منیفولد":"Manifold absolute pressure","دمای هوای ورودی":"Intake air temperature","موقعیت مطلق دریچه گاز":"Absolute throttle position","ولتاژ تغذیه ماژول":"Control module voltage","روند داده‌های زنده":"Live data trend","۶۰ نمونه اخیر · فقط در حافظه صفحه":"Last 60 samples · held in page memory","سوابق جلسات دیاگ ثبت‌شده":"Saved diagnostic sessions","هنوز جلسه دیاگی ثبت نشده است.":"No diagnostic sessions yet.","پاسخ خام ECU اینجا نمایش داده می‌شود.":"Raw ECU response appears here.","دستیار هوشمند خودرو":"Intelligent vehicle assistant","تنظیمات هوش مصنوعی":"AI settings","فعال‌سازی هوش مصنوعی محلی SJ (Ollama)":"Enable SJ local AI (Ollama)","مدل نصب‌شده در Ollama":"Installed Ollama model","ابتدا فهرست مدل‌ها را دریافت کن":"Load available models first","بررسی اتصال و دریافت مدل‌ها":"Check connection and load models","اتصال محلی هنوز بررسی نشده است.":"Local connection has not been checked yet.","تنظیمات هوش مصنوعی آنلاین (اختیاری)":"Online AI settings (optional)","آدرس سرور AI":"AI server URL","توکن دسترسی سرور (برای Supabase خالی بگذار)":"Server access token (leave blank for Supabase)","ذخیره تنظیمات":"Save settings","خودروی مورد بحث":"Vehicle in question","بپرس":"Ask","دفتر هزینه مالکیت":"Vehicle ownership costs","هزینه‌های شخصی خودرو را جدا از فاکتورهای تعمیرگاه ثبت کنید.":"Record personal vehicle expenses separately from workshop invoices.","＋ ثبت هزینه":"＋ Add expense","دسته‌بندی":"Category","بیمه":"Insurance","مالیات و عوارض":"Tax","عوارض جاده‌ای":"Road tolls","لاستیک":"Tyres","قطعات مصرفی":"Consumable parts","پارکینگ":"Parking","متفرقه":"Other","مبلغ (واحد دلخواه)":"Amount (your currency)","کیلومتر (اختیاری)":"Odometer (optional)","عنوان / توضیحات":"Title / description","ذخیره هزینه":"Save expense","گزارش هزینه مالکیت":"Ownership cost report","همه خودروها":"All vehicles","از تاریخ":"From date","تا تاریخ":"To date","پاک‌کردن فیلترها":"Clear filters","خروجی CSV":"Export CSV","چاپ / ذخیره PDF":"Print / save PDF","تفکیک هزینه‌های مالکیت":"Ownership cost breakdown","هزینه ماهانه":"Monthly costs","گزارش سالانه":"Annual report","سوابق مبنای گزارش":"Source records","دفتر مالی تعمیرگاه (جدا از هزینه مالکیت)":"Workshop ledger (separate from ownership costs)",
"＋ ثبت سوخت‌گیری":"＋ Add refuelling","کیلومتر هنگام سوخت‌گیری":"Odometer at refuelling","لیتر":"Litres","هزینه":"Cost","باک کامل پر شد (برای محاسبه مصرف)":"Full tank (for consumption calculation)","ذخیره":"Save","مدیریت تعمیرگاه":"Workshop management","دستورکارها":"Work orders","مشتریان":"Customers","انبار قطعات":"Parts inventory","گزارش مالی":"Financial report","خانه":"Home","دستیار":"Assistant","نگهداری":"Service",
"خودروی فعال":"Active vehicle","انتخاب خودرو":"Select vehicle","منبع: FuelEconomy.gov · U.S. Department of Energy / Environmental Protection Agency · بازار آمریکا":"Source: FuelEconomy.gov · U.S. Department of Energy / Environmental Protection Agency · United States market"
};
const textState=new WeakMap(),attrState=new WeakMap();
const norm=s=>s.replace(/\s+/g," ").trim();
const excluded="script,style,noscript,svg,code,pre";
function translatedNode(node,lang){
 const parent=node.parentElement;
 if(!parent||parent.closest(excluded)||parent.closest("[data-fa]"))return;
 const current=node.nodeValue||"";
 let state=textState.get(node);
 if(state&&current!==state.last){state={original:current,last:null};textState.set(node,state)}
 if(!state){state={original:current,last:null};textState.set(node,state)}
 if(lang==="en"){
  const key=norm(state.original),value=translations[key];
  if(value!==undefined){
   const leading=state.original.match(/^\s*/)?.[0]||"",trailing=state.original.match(/\s*$/)?.[0]||"";
   const next=leading+value+trailing;
   if(current!==next)node.nodeValue=next;
   state.last=next;
  }
 }else if(state.last!==null&&current===state.last){
  node.nodeValue=state.original;state.last=null;
 }
}
function translatedAttribute(el,name,lang){
 const original=el.getAttribute(name);
 if(original===null)return;
 let state=attrState.get(el)||{};
 let item=state[name];
 if(item&&original!==item.last)item={original,last:null};
 if(!item)item={original,last:null};
 if(lang==="en"){
  const value=translations[norm(item.original)];
  if(value!==undefined){if(original!==value)el.setAttribute(name,value);item.last=value}
 }else if(item.last!==null&&original===item.last){el.setAttribute(name,item.original);item.last=null}
 state[name]=item;attrState.set(el,state);
}
function apply(lang=document.documentElement.lang){
 const english=lang==="en";
 document.querySelectorAll("[data-fa][data-en]").forEach(el=>{const value=english?el.dataset.en:el.dataset.fa;if(value!==undefined&&el.textContent!==value)el.textContent=value});
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let node;
 while((node=walker.nextNode()))translatedNode(node,english?"en":"fa");
 document.querySelectorAll("input,textarea,select,button,[title],[aria-label]").forEach(el=>{
  ["placeholder","title","aria-label"].forEach(name=>translatedAttribute(el,name,english?"en":"fa"));
 });
 document.documentElement.lang=english?"en":"fa";
 document.documentElement.dir=english?"ltr":"rtl";
 document.body.dataset.uiLanguage=english?"en":"fa";
}
let scheduled=false;
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;apply()})}
const observer=new MutationObserver(records=>{
 if(records.some(r=>r.type==="childList"||r.type==="characterData"||r.type==="attributes"))schedule();
});
observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["placeholder","title","aria-label"]});
document.getElementById("language")?.addEventListener("click",()=>setTimeout(()=>apply(),0));
window.SJI18N={apply,translations,untranslatedStaticText:()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const p=n.parentElement;if(!p||p.closest(excluded)||p.closest("[data-fa]"))continue;const s=norm(n.nodeValue||"");if(s&&/[\u0600-\u06FF]/.test(s)&&!translations[s])out.push(s)}return [...new Set(out)]}};
apply();
})();