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
"حساب کاربری و همگام‌سازی ابری":"Account and cloud sync","برای مدیریت تیم، ابتدا از بخش حساب کاربری وارد شوید.":"Sign in from Account & Cloud before managing a workshop.","وضعیت مدیریت تیم در این قسمت نمایش داده می‌شود.":"Workshop team status will appear here.","ذخیره تنظیمات اتصال":"Save connection settings","ایمیل":"Email","گذرواژه":"Password","ورود":"Sign in","ساخت حساب":"Create account","خروج":"Sign out","هنوز به حسابی متصل نشده‌اید.":"You are not signed in yet.","همگام‌سازی اکنون":"Sync now","جایگزینی نسخه ابری با این دستگاه":"Replace cloud copy with this device","بازیابی نسخه ابری روی این دستگاه":"Restore cloud copy to this device",
"کتابخانه نقشه و اطلاعات فنی":"Technical document library","نوع مدرک":"Document type","نقشه انفجاری قطعات":"Exploded parts diagram","نقشه سیم‌کشی":"Wiring diagram","راهنمای تعمیر / یادداشت فنی":"Repair manual / technical note","سال / بازه سال":"Year / year range","نسل / کد پلتفرم":"Generation / platform code","کد گیربکس":"Transmission code","بازار خودرو":"Vehicle market","نسخه / شماره سند":"Edition / document number","عنوان مدرک":"Document title","منبع (URL یا شماره سند)":"Source (URL or document number)","مجوز / حق استفاده":"License / usage rights","انتخاب کنید":"Select","مالک اثر / تولید خودم":"I own the rights / created it","مجوز کتبی بازنشر":"Written redistribution permission","فقط استفاده شخصی؛ عدم بازنشر":"Personal use only; no redistribution","فایل سند یا تصویر (حداکثر ۳۰ مگابایت)":"Document or image file (max 30 MB)","یادداشت یا دستورالعمل متنی":"Notes or text instructions","ذخیره در کتابخانه محلی":"Save to local library","ذخیره‌سازی با IndexedDB مرورگر انجام می‌شود.":"Stored using browser IndexedDB.","مدارک ذخیره‌شده":"Saved documents","خروجی پشتیبان کتابخانه فنی":"Export technical library backup","بازیابی / ادغام نسخه پشتیبان":"Restore / merge backup",
"مدیریت API و منابع اطلاعات خودرو":"API and vehicle-data sources","نام منبع":"Source name","احراز هویت":"Authentication","بدون کلید":"No key","هدر اختصاصی":"Custom header","آدرس پایه HTTPS":"HTTPS base URL","مسیر جست‌وجو (GET)":"Search path (GET)","نام هدر اختصاصی":"Custom header name","کلید API / توکن":"API key / token","دامنه اطلاعات":"Data coverage","بازار / محدوده خودرو":"Market / vehicle scope","نگاشت پاسخ JSON به ساختار خودرو":"Map JSON response to vehicle schema","مجوز و شرایط استفاده":"License and terms of use","منبع فعال باشد":"Enable source","اجازه استفاده در دستیار محلی":"Allow local assistant use","اجازه ارسال به هوش مصنوعی آنلاین":"Allow sending to online AI","ذخیره منبع":"Save source","پاک‌کردن فرم":"Clear form","هنوز منبعی ثبت نشده است.":"No sources configured yet.","جست‌وجو در منابع متصل":"Search connected sources","عبارت جست‌وجو را خودت وارد کن؛ فقط همین عبارت برای APIها ارسال می‌شود. اطلاعات خودرو، VIN، پلاک و یادداشت‌های تعمیر به‌طور خودکار ارسال نمی‌شوند.":"Enter the search query yourself. Only this query is sent to APIs; vehicle details, VIN, registration and repair notes are not sent automatically.",
"عبارت جست‌وجو در منابع":"Search query","جست‌وجوی منابع":"Search sources","منابع ثبت‌شده":"Configured sources","هنوز منبعی اضافه نشده است.":"No sources added yet.","محدودیت‌های فعلی":"Current limitations",
"درگاه‌های رسمی اطلاعات تعمیراتی":"Official repair information portals","دسترسی مجاز / اشتراکی":"Authorized / subscription access","ورود به BMW AOS":"Open BMW AOS","دسترسی کارگاهی":"Workshop access","ورود به Mercedes-Benz B2B Connect":"Open Mercedes-Benz B2B Connect","تغییر سامانه در دسامبر ۲۰۲۶":"Platform change in December 2026","ورود به Audi erWin":"Open Audi erWin","ثبت‌نام و اشتراک":"Registration and subscription","ورود به Porsche PCSS":"Open Porsche PCSS",
"بانک آفلاین کدهای خطا (DTC)":"Offline diagnostic trouble code (DTC) database","راهنمای پارامترهای OBD-II (PID)":"OBD-II parameter (PID) reference","جست‌وجو در بانک آفلاین Mode 01 و Mode 09.":"Search the offline Mode 01 and Mode 09 database.","مشخصات نسخه‌های ثبت‌شده در EPA":"EPA vehicle configuration data","رمزگشایی VIN، فراخوان و شکایت‌های ثبت‌شده":"VIN decoding, recalls and reported complaints","شماره شاسی ۱۷ رقمی (VIN)":"17-character vehicle identification number (VIN)","رمزگشایی و بررسی سوابق ایمنی":"Decode VIN and review safety records",
"اتصال آداپتور ELM327":"Connect ELM327 adapter","دامنه واقعی دیاگ در این نسخه":"Actual diagnostic coverage in this release","Android · محدود":"Android · Limited","خودروی مربوط به این جلسه دیاگ":"Vehicle for this diagnostic session","دستگاه‌های بلوتوث جفت‌شده":"Paired Bluetooth devices","برای بارگذاری دستگاه‌ها بزنید":"Tap to load devices","بارگذاری دستگاه‌ها":"Load devices","اتصال":"Connect","قطع اتصال":"Disconnect","آداپتور متصل نیست.":"Adapter is not connected.","خواندن یک‌باره داده‌ها":"Read data once","شروع پایش زنده":"Start live monitoring","توقف پایش":"Stop monitoring","خواندن کدهای خطا (DTC)":"Read diagnostic trouble codes (DTC)","خواندن Freeze Frame (Mode 02)":"Read Freeze Frame (Mode 02)","برای پایش زنده، ابتدا ELM327 را متصل و آماده کنید.":"Connect and initialize ELM327 before starting live monitoring.",
"دور موتور":"Engine RPM","سرعت خودرو":"Vehicle speed","دمای آب":"Coolant temperature","بار موتور":"Engine load","فشار مطلق منیفولد":"Manifold absolute pressure","دمای هوای ورودی":"Intake air temperature","موقعیت مطلق دریچه گاز":"Absolute throttle position","ولتاژ تغذیه ماژول":"Control module voltage","روند داده‌های زنده":"Live data trend","۶۰ نمونه اخیر · فقط در حافظه صفحه":"Last 60 samples · held in page memory","سوابق جلسات دیاگ ثبت‌شده":"Saved diagnostic sessions","هنوز جلسه دیاگی ثبت نشده است.":"No diagnostic sessions yet.","پاسخ خام ECU اینجا نمایش داده می‌شود.":"Raw ECU response appears here.","دستیار هوشمند خودرو":"Intelligent vehicle assistant","تنظیمات هوش مصنوعی":"AI settings","فعال‌سازی هوش مصنوعی محلی SJ (Ollama)":"Enable SJ local AI (Ollama)","مدل نصب‌شده در Ollama":"Installed Ollama model","ابتدا فهرست مدل‌ها را دریافت کن":"Load available models first","بررسی اتصال و دریافت مدل‌ها":"Check connection and load models","اتصال محلی هنوز بررسی نشده است.":"Local connection has not been checked yet.","تنظیمات هوش مصنوعی آنلاین (اختیاری)":"Online AI settings (optional)","آدرس سرور AI":"AI server URL","توکن دسترسی سرور (برای Supabase خالی بگذار)":"Server access token (leave blank for Supabase)","ذخیره تنظیمات":"Save settings","خودروی مورد بحث":"Vehicle in question","بپرس":"Ask","دفتر هزینه مالکیت":"Vehicle ownership costs","هزینه‌های شخصی خودرو را جدا از فاکتورهای تعمیرگاه ثبت کنید.":"Record personal vehicle expenses separately from workshop invoices.","＋ ثبت هزینه":"＋ Add expense","دسته‌بندی":"Category","بیمه":"Insurance","مالیات و عوارض":"Tax","عوارض جاده‌ای":"Road tolls","لاستیک":"Tyres","قطعات مصرفی":"Consumable parts","پارکینگ":"Parking","متفرقه":"Other","مبلغ (واحد دلخواه)":"Amount (your currency)","کیلومتر (اختیاری)":"Odometer (optional)","عنوان / توضیحات":"Title / description","ذخیره هزینه":"Save expense","گزارش هزینه مالکیت":"Ownership cost report","همه خودروها":"All vehicles","از تاریخ":"From date","تا تاریخ":"To date","پاک‌کردن فیلترها":"Clear filters","خروجی CSV":"Export CSV","چاپ / ذخیره PDF":"Print / save PDF","تفکیک هزینه‌های مالکیت":"Ownership cost breakdown","هزینه ماهانه":"Monthly costs","گزارش سالانه":"Annual report","سوابق مبنای گزارش":"Source records","دفتر مالی تعمیرگاه (جدا از هزینه مالکیت)":"Workshop ledger (separate from ownership costs)",
"＋ ثبت سوخت‌گیری":"＋ Add refuelling","کیلومتر هنگام سوخت‌گیری":"Odometer at refuelling","لیتر":"Litres","هزینه":"Cost","باک کامل پر شد (برای محاسبه مصرف)":"Full tank (for consumption calculation)","ذخیره":"Save","مدیریت تعمیرگاه":"Workshop management","دستورکارها":"Work orders","مشتریان":"Customers","انبار قطعات":"Parts inventory","گزارش مالی":"Financial report","خانه":"Home","دستیار":"Assistant","نگهداری":"Service",
"خودروی فعال":"Active vehicle","انتخاب خودرو":"Select vehicle","منبع: FuelEconomy.gov · U.S. Department of Energy / Environmental Protection Agency · بازار آمریکا":"Source: FuelEconomy.gov · U.S. Department of Energy / Environmental Protection Agency · United States market",
"منبع: vehicle-makes-models · ODbL 1.0 · منبع اولیه معرفی‌شده توسط مخزن: autoevolution.com. این اطلاعات دیتابیس عمومی است و تأییدیه رسمی سازنده، تطبیق قطعه با VIN یا مشخصات یک بازار خاص محسوب نمی‌شود.":"Source: vehicle-makes-models · ODbL 1.0 · upstream source identified by the repository: autoevolution.com. This public dataset is not manufacturer approval, VIN-based part fitment or market-specific technical confirmation.",
"پس از ساخت پروژه Supabase و اجرای migrationهای 001 و 003، آدرس پروژه و کلید عمومی anon را وارد کن. کلید Service Role هرگز نباید در برنامه قرار گیرد. همگام‌سازی خودکار هر ۲۵ ثانیه تغییرات را بررسی می‌کند؛ اگر هر دو دستگاه هم‌زمان تغییر کرده باشند، هیچ نسخه‌ای خودکار بازنویسی نمی‌شود و تعارض گزارش می‌شود.":"After creating your Supabase project and applying migrations 001 and 003, enter the project URL and public anon key. Never put the Service Role key in the app. Automatic sync checks for changes every 25 seconds; simultaneous edits on both devices are reported as a conflict and neither copy is silently overwritten.",
"همگام‌سازی خودکار پس از ثبت هر تغییر و هنگام بازگشت برنامه":"Automatic sync after changes and when the app resumes",
"نسخه ابری فعلاً یک پشتیبان کامل JSON برای اطلاعات اصلی هر حساب است. تغییرات دوطرفه به‌صورت خودکار ادغام نمی‌شوند؛ در صورت تعارض باید آگاهانه یک نسخه را انتخاب کنی. کتابخانه فایل‌های فنی و ضمیمه‌های بزرگ در این همگام‌سازی نیستند و باید جداگانه پشتیبان‌گیری شوند. اطلاعات ابری در حساب Supabase تو نگهداری می‌شود؛ پیش از ثبت VIN و پلاک، سیاست‌های حریم خصوصی سرویس‌دهنده را بررسی کن.":"Cloud sync currently stores a complete JSON backup of each account's core records. Two-way changes are not automatically merged; choose a version deliberately when a conflict occurs. Technical-library files and large attachments are excluded and must be backed up separately. Cloud data is stored in your Supabase account; review the provider's privacy terms before storing VINs or registration details.",
"نقشه انفجاری، نقشه سیم‌کشی و راهنمای تعمیر را فقط در صورت داشتن مجوز یا حق استفاده اضافه کن. هر مدرک باید منبع، محدوده خودرو و وضعیت مجوز داشته باشد. فایل‌ها روی همین دستگاه ذخیره می‌شوند؛ این بخش خودش نقشه OEM دانلود نمی‌کند.":"Add exploded diagrams, wiring diagrams and repair manuals only when you have the right to use them. Each document must include its source, vehicle coverage and license status. Files are stored on this device; this section does not download OEM diagrams.",
"اسناد و فایل‌های این کتابخانه در پشتیبان عمومی خودروها نیستند؛ از این بخش جداگانه نسخه پشتیبان بگیر. سقف مجموع فایل‌های خروجی ۴۰ مگابایت است.":"This library's documents and files are not included in the general vehicle backup. Back them up separately here. Total export size is limited to 40 MB.",
"هنوز مدرکی اضافه نشده است.":"No documents have been added yet.",
"اتصال فقط‌خواندنی به سرویس‌های اطلاعات خودرو؛ مجوز و مستندات ارائه‌دهنده را بررسی کن.":"Read-only connections to vehicle-data services. Review each provider's documentation and license.",
"مسیر می‌تواند از {{query}} استفاده کند. نگاشت JSON مسیر آرایه رکوردها و فیلدهای استاندارد را مشخص می‌کند. فقط GET و JSON با سقف ۱ مگابایت. کلیدها فقط در مخزن امن Android یا دسکتاپ ذخیره می‌شوند؛ در PWA ذخیره دائمی کلید غیرفعال است.":"The path may use {{query}}. JSON mapping defines the records array and standard fields. GET and JSON only, with a 1 MB response limit. Keys are stored only in Android or desktop secure storage; persistent API-key storage is disabled in the PWA.",
"اتصال موفق فقط دسترسی فنی را تأیید می‌کند، نه صحت داده یا مجوز بازنشر. سرویس باید CORS را برای نسخه وب اجازه دهد. نگاشت JSON پاسخ هر ارائه‌دهنده را به رکوردهای استاندارد خودرو تبدیل می‌کند. نتایج نگاشت‌شده همراه منبع و وضعیت تأییدنشده به دستیار محلی یا آنلاین منتقل می‌شوند؛ اتصال اختصاصی TecDoc، HaynesPro و Autodata همچنان نیازمند مستندات و مجوز ارائه‌دهنده است.":"A successful connection confirms technical access only, not data accuracy or redistribution rights. The provider must allow CORS for the web app. JSON mapping converts each provider's response into standard vehicle records. Mapped results retain their source and unverified status when passed to the local or online assistant. Dedicated TecDoc, HaynesPro and Autodata integrations still require provider documentation and licenses.",
"این درگاه‌ها منابع اصلی تهیه اطلاعات کارخانه‌ای هستند. دسترسی ممکن است به ثبت‌نام کارگاهی، کشور، احراز صلاحیت و اشتراک پولی نیاز داشته باشد. خرید اشتراک به‌تنهایی مجوز کپی یا انتشار اسناد در SJ Maintenance نیست؛ تا زمان دریافت مجوز بازنشر، اسناد فقط باید طبق شرایط همان درگاه استفاده شوند.":"These portals are primary sources for factory information. Access may require workshop registration, regional eligibility and a paid subscription. A subscription alone does not grant permission to copy or republish documents in SJ Maintenance; use documents only under each portal's terms unless redistribution rights are granted.",
"اطلاعات عیب‌یابی، دستورالعمل تعمیر، داده فنی، نقشه سیم‌کشی، اطلاعات قطعه و بولتن‌ها؛ دامنه دسترسی تابع بازار و حساب است.":"Diagnostics, repair procedures, technical data, wiring diagrams, parts information and bulletins; coverage depends on market and account.",
"اطلاعات تعمیر و نگهداری، نقشه‌های سیم‌کشی، راهنمای عیب‌یابی، TIPS و اطلاعات قطعات؛ دسترسی تابع منطقه و مجوز کارگاهی است.":"Maintenance information, wiring diagrams, diagnostic guidance, TIPS and parts data; access depends on region and workshop authorization.",
"راهنمای تعمیر، شناسایی خودرو با VIN، نقشه جریان برق، جداول سرویس و اطلاعات فنی. فروشگاه قدیمی erWin در ۱۶ دسامبر ۲۰۲۶ بسته می‌شود؛ پیش از خرید باید وضعیت سامانه جایگزین بررسی شود.":"Repair information, VIN identification, current-flow diagrams, service tables and technical data. The legacy erWin shop is scheduled to close on 16 December 2026; check the replacement service before purchasing.",
"اطلاعات فنی تعمیر و نگهداری و مستندات کارگاهی؛ برخی داده‌های امنیتی و تشخیصی به تأیید و تجهیزات اضافی نیاز دارند.":"Repair and maintenance information and workshop documentation; some security and diagnostic data require additional authorization and equipment.",
"جست‌وجو در بانک عمومی OBDex شامل کدهای عمومی SAE J2012، توضیحات انگلیسی و آلمانی، علت‌های محتمل، علائم، اجزای مرتبط و منابع. این بانک به‌تنهایی کدهای اختصاصی هر سازنده را پوشش نمی‌دهد و هیچ علت احتمالی را به‌عنوان تشخیص قطعی نمایش نمی‌دهد.":"Search the public OBDex database for generic SAE J2012 codes, English and German descriptions, possible causes, symptoms, related components and sources. It does not cover every manufacturer-specific code and never presents a possible cause as a confirmed diagnosis.",
"برای جست‌وجوی آفلاین، دیتابیس تشخیصی باید در APK نصب شده باشد.":"The diagnostic database must be installed in the APK for offline search.",
"تعریف پارامتر، تعداد بایت، فرمول تبدیل، واحد و منبع. وجود یک PID در استاندارد به معنی پشتیبانی ECU خودروی شما از آن نیست.":"Parameter definition, byte count, conversion formula, unit and source. A PID being standardized does not mean your vehicle's ECU supports it.",
"داده رسمی FuelEconomy.gov برای پیکربندی‌های بازار آمریکا از سال ۱۹۸۴ به بعد. مصرف سوخت، مشخصات موتور، گیربکس، سوخت و محرک را جست‌وجو کن. این مقادیر آزمون استاندارد هستند و مصرف واقعی را تضمین نمی‌کنند؛ این مجموعه جایگزین مشخصات تعمیراتی OEM نیست.":"Official FuelEconomy.gov data for US-market configurations from 1984 onward. Search fuel economy, engine, transmission, fuel and drivetrain details. These are standardized test values, not a guarantee of real-world consumption, and do not replace OEM repair specifications.",
"برای جست‌وجو حداقل دو نویسه وارد کن. بانک EPA در اولین اجرای APK نصب می‌شود.":"Enter at least two characters. The EPA database is installed on the first APK launch.",
"اطلاعات VIN، فراخوان‌ها و شکایت‌های ثبت‌شده از سرویس‌های رسمی NHTSA دریافت می‌شوند. پوشش اصلی بازار ایالات متحده است؛ شکایت‌ها گزارش کاربران‌اند و خرابی قطعی را اثبات نمی‌کنند.":"VIN data, recalls and reported complaints come from official NHTSA services. Coverage is primarily for the US market; complaints are user reports and do not prove a confirmed defect.",
"قابل‌استفاده: ۸ پارامتر عمومی Mode 01، خواندن DTC عمومی Mode 03 و چند مقدار عمومی Freeze Frame در Mode 02؛ فقط برای ECU و PID پشتیبانی‌شده.":"Available: eight generic Mode 01 parameters, generic Mode 03 DTC reading and selected Mode 02 Freeze Frame values, only where the ECU supports the requested PID.",
"خواندن خطاها و پارامترهای اختصاصی گیربکس در این نسخه پیاده‌سازی نشده است.":"Manufacturer-specific transmission faults and parameters are not implemented in this release.",
"اسکن ماژول ABS/ESP و داده‌های اختصاصی آن در این نسخه وجود ندارد.":"ABS/ESP module scanning and manufacturer-specific data are not available in this release.",
"اسکن ایربگ و سیستم‌های مهار ایمنی در این نسخه وجود ندارد؛ برای این سامانه‌ها از ابزار و دستورالعمل تأییدشده همان خودرو استفاده شود.":"Airbag and restraint-system scanning are not available in this release. Use tools and procedures approved for the specific vehicle.",
"برای توسعه دیاگ چندماژوله، مدل/سال/بازار خودرو، شناسه و پروتکل ECUها، VCI سازگار و مجوز داده/OEM لازم است. پشتیبانی کامل ABS، SRS یا TCM را از ELM327 عمومی نمی‌توان فرض کرد. پاک‌کردن خطا، تست عملگر و برنامه‌ریزی ECU نیز در این نسخه فعال نیست.":"Multi-module diagnostics require the vehicle model, year and market, ECU identifiers and protocols, a compatible VCI, and licensed OEM data. A generic ELM327 cannot be assumed to support full ABS, SRS or TCM diagnostics. DTC clearing, actuator tests and ECU programming are not enabled in this release.",
"این نسخه از Bluetooth Classic / SPP برای آداپتورهای جفت‌شده ELM327 پشتیبانی اولیه دارد. آداپتور باید قبلاً از تنظیمات Android Pair شده باشد. پشتیبانی BLE و پروتکل‌های اختصاصی سازندگان هنوز در این نسخه نیست.":"This release provides initial Bluetooth Classic / SPP support for paired ELM327 adapters. Pair the adapter in Android settings first. BLE and manufacturer-specific protocols are not yet supported.",
"مقادیر فقط در صورت پشتیبانی ECU و پاسخ معتبر نمایش داده می‌شوند. پاک‌کردن DTC، ABS/SRS و پارامترهای اختصاصی سازنده هنوز فعال نشده‌اند. هنگام رانندگی با تلفن کار نکنید.":"Values are shown only when the ECU supports the PID and returns a valid response. DTC clearing, ABS/SRS and manufacturer-specific parameters are not enabled. Do not operate the phone while driving.",
"هوش مصنوعی محلی روی همین دستگاه و از طریق Ollama اجرا می‌شود؛ در حالت محلی هیچ پرسش یا مشخصات خودرویی به سرور ابری ارسال نمی‌شود. ابتدا Ollama را اجرا و یک مدل را نصب کن. در نسخه دسکتاپ، اتصال از پل امن داخلی برنامه انجام می‌شود.":"Local AI runs on this device through Ollama; in local mode, questions and vehicle details are not sent to a cloud server. Start Ollama and install a model first. The desktop app connects through its internal secure bridge.",
"آدرس محلی ثابت: 127.0.0.1:11434 · مدل را جداگانه نصب کن؛ برنامه مدل یا وزن آن را بدون تأیید مجوز و حجم دانلود نمی‌کند.":"Local endpoint: 127.0.0.1:11434 · install a model separately; the app will not download model weights without confirmation of license and size.",
"· نمونه نصب مدل:":"· Example model installation:",
"استفاده از پاسخ آنلاین؛ می‌پذیرم متن سؤال، برند/مدل/سال/موتور/کیلومتر و خلاصه سرویس‌های خودرو به سرور من ارسال شود (پلاک، VIN و اطلاعات مشتری ارسال نمی‌شود).":"Use online answers; I agree that the question, make/model/year/engine/odometer and service summary may be sent to my server (registration, VIN and customer data are excluded).",
"راهنمایی عمومی است و جای معاینه مکانیک را نمی‌گیرد. دستیار هیچ فرمانی به ECU خودرو ارسال نمی‌کند.":"General guidance only; it does not replace a mechanic's inspection. The assistant does not send commands to the vehicle ECU.",
"هزینه‌ها فقط از سوابق ثبت‌شده محاسبه می‌شوند؛ هزینه بیمه، مالیات، افت قیمت و موارد ثبت‌نشده در این گزارش نیستند.":"Costs are calculated only from saved records. Insurance, taxes, depreciation and unrecorded expenses are not included.",
"فاکتورهای دستورکار تعمیرگاه در جمع هزینه شخصی خودرو وارد نمی‌شوند؛ این ارقام برای جلوگیری از دوباره‌شماری جدا نمایش داده می‌شوند.":"Workshop work-order invoices are excluded from personal vehicle costs and shown separately to prevent double counting.",
"● دیتابیس آماده":"● Database ready",
"● دیتابیس نصب نشده":"● Database not installed",
"● خطا":"● Error",
"ماشین جوش می‌آورد":"Engine overheating",
"چراغ چک روشن شده":"Check-engine light is on",
"پدال ترمز نرم شده":"Brake pedal feels soft",
"فرمان در سرعت می‌لرزد":"Steering wheel vibrates at speed",
"مصرف سوخت زیاد شده":"Fuel consumption has increased",
"کی روغن عوض کنم؟":"When should I change the oil?",
"سلام! من دستیار خودروی SJ هستم. علامت یا سؤالت را بنویس، یا کد خطا را وارد کن.":"Hello! I am the SJ vehicle assistant. Describe a symptom, ask a question or enter a fault code.",
"در حال تحلیل با مدل محلی روی همین دستگاه…":"Analyzing with the local model on this device…",
"ماژول هوش مصنوعی محلی بارگذاری نشده است.":"The local AI module is not loaded.",
"در حال فکر کردن…":"Thinking…",
"در حال بررسی Ollama محلی…":"Checking local Ollama…",
"اتصال محلی هنوز بررسی نشده است.":"Local connection has not been checked yet.",
"پذیرش شده":"Received",
"در حال تعمیر":"In repair",
"منتظر قطعه":"Waiting for parts",
"آماده تحویل":"Ready for pickup",
"تحویل شده":"Delivered",
"＋ پذیرش خودرو":"＋ Receive vehicle",
"مشتری":"Customer",
"انتخاب مشتری":"Select customer",
"انتخاب خودرو":"Select vehicle",
"کیلومتر هنگام پذیرش":"Odometer at intake",
"ایراد اعلام‌شده و وضعیت ظاهری":"Reported issue and observed condition",
"ثبت پذیرش":"Save intake",
"پذیرش خودرو":"Vehicle intake",
"باز یا تسویه‌نشده":"Open or unpaid",
"همه":"All",
"مشتری حذف‌شده":"Deleted customer",
"جزئیات":"Details",
"فاکتور":"Invoice",
"شرح":"Description",
"تعداد":"Quantity",
"فی":"Unit price",
"مبلغ":"Amount",
"قطعه از انبار (برای اجرت خالی بگذار)":"Inventory part (leave blank for labor)",
"اجرت / خدمت":"Labor / service",
"مبلغ واحد (خالی = قیمت انبار)":"Unit price (blank = inventory price)",
"وضعیت":"Status",
"مشتری جدید":"New customer",
"بدون تلفن":"No phone",
"قطعه جدید":"New part",
"حداقل موجودی":"Minimum stock",
"ذخیره قطعه":"Save part",
"بدون کد":"No code",
"فروش کل":"Total sales",
"دریافتی":"Received",
"مطالبات":"Receivables",
"دستورکار باز":"Open work orders",
"ماه":"Month",
"سال":"Year",
"سود ناخالص":"Gross profit",
"این قطعه از انبار حذف شود؟":"Remove this part from inventory?",
"این مشتری سابقه دستورکار دارد و برای حفظ حساب‌ها حذف نمی‌شود.":"This customer has work-order history and cannot be deleted to preserve accounting records.",
"مشتری حذف شود؟":"Delete customer?",
"موجودی انبار کافی نیست.":"Insufficient inventory.",
"شرح ردیف را بنویس.":"Enter a line description.",
"خودروی شخصی":"Personal vehicle",
"حذف":"Delete",
"سرویس و تعمیرات":"Service and repairs",
"سوخت":"Fuel",
"هزینه‌های متفرقه مالکیت":"Other ownership costs",
"هزینه هر کیلومتر":"Cost per km",
"سوخت‌گیری":"Refuelling",
"سرویس":"Service",
"ابتدا یک خودرو ثبت کنید.":"Add a vehicle first.",
"ابتدا یک خودرو ثبت کن.":"Add a vehicle first.",
"تعویض روغنی ثبت نشده؛ ثبت آن هشدارها را دقیق‌تر می‌کند.":"No oil change is recorded; adding it will improve alerts.",
"بیش از ۶ ماه از آخرین تعویض روغن ثبت‌شده گذشته؛ دفترچه خودرو را بررسی کن.":"More than six months have passed since the last recorded oil change; check the vehicle manual.",
"غیرفعال":"Disabled",
"دامنه نامشخص":"Coverage unknown",
"بازار نامشخص":"Market unknown",
"آخرین آزمون:":"Last test:",
"انجام نشده":"Not run",
"دستیار محلی:":"Local assistant:",
"مجاز":"Allowed",
"هوش مصنوعی آنلاین:":"Online AI:",
"ویرایش":"Edit",
"آزمایش اتصال":"Test connection",
"روش احراز هویت معتبر نیست.":"Invalid authentication method.",
"نام منبع الزامی است.":"Source name is required.",
"تنظیمات ذخیره شد. برای بررسی واقعی دسترسی، آزمایش اتصال را اجرا کن.":"Settings saved. Run a connection test to verify actual access.",
"ذخیره ناموفق بود.":"Save failed.",
"منبع و کلید ذخیره‌شده آن حذف شود؟":"Delete this source and its stored key?",
"منبع و کلید حذف شد.":"Source and key deleted.",
"در حال ارسال درخواست واقعی GET…":"Sending a real GET request…",
"اتصال واقعی موفق بود و JSON معتبر دریافت شد؛ این نتیجه صحت یا مجوز داده را تأیید نمی‌کند.":"Connection succeeded and valid JSON was received; this does not verify data accuracy or licensing.",
"مهلت درخواست تمام شد.":"Request timed out.",
"خطای شبکه/CORS":"Network/CORS error",
"عبارت جست‌وجو باید حداقل دو نویسه داشته باشد.":"Search query must contain at least two characters.",
"هیچ منبع فعالی ثبت نشده است.":"No active sources configured.",
"مسیر باید شامل {{query}} باشد.":"Path must include {{query}}.",
"مقصد درخواست نامعتبر است.":"Invalid request destination.",
"از پاسخ API رکوردی با فیلدهای نگاشت‌شده به دست نیامد.":"No record with mapped fields was found in the API response.",
"شرایط استفاده توسط کاربر ثبت شده؛ مستقلاً تأیید نشده":"Terms of use recorded by user; not independently verified",
"شرایط مجوز ثبت نشده":"License terms not recorded",
"نتیجه جست‌وجو:":"Search result:",
"کل هزینه مالکیت":"Total ownership cost",
"چاپ یا ذخیره گزارش هزینه به PDF":"Print or save the cost report as PDF"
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