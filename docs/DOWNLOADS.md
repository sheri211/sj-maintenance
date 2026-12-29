# دانلود SJ Maintenance 1.5.0 — Preview 153

**صفحه انتشار این ساخت:** [SJ Maintenance 1.5.0 Preview 153](https://github.com/sheri211/sj-maintenance/releases/tag/preview-153)

پس از انتشار موفق workflow، در صفحه Release و بخش **Assets** فایل‌های موجود برای هر پلتفرم را دریافت کن. فقط فایل‌هایی که واقعاً در Assets نمایش داده می‌شوند قابل دانلودند.

| دستگاه | نام فایل | نکته نصب |
|---|---|---|
| Android 6+ | `SJ-Maintenance-1.5.0-Android.apk` | نصب دستی؛ اگر کلید مالک تنظیم نشده باشد با Debug key موقت امضا می‌شود |
| Windows | `SJ-Maintenance-1.5.0-Windows-Setup.exe` | Setup؛ ممکن است SmartScreen هشدار دهد |
| Windows | `SJ-Maintenance-1.5.0-Windows-Portable.exe` | نسخه قابل‌حمل |
| macOS | `SJ-Maintenance-1.5.0-Mac.dmg` | ممکن است notarization نشده باشد |
| Linux | `SJ-Maintenance-1.5.0-Linux-amd64.deb` | بسته DEB |
| Linux | `SJ-Maintenance-1.5.0-Linux-x86_64.AppImage` | بسته AppImage |
| iOS | `SJ-Maintenance-1.5.0-iOS-unsigned.ipa` | unsigned؛ برای نصب عادی App Store/TestFlight آماده نیست |
| Web | `SJ-Maintenance-1.5.0-Web-PWA.zip` | برای PWA نصب‌پذیر روی HTTPS میزبانی شود |
| Checksums | `SHA256SUMS.txt` | بررسی یکپارچگی فایل‌های انتشار |

## تغییرات قابل توجه این ساخت

- انتخاب خودروی فعال در نوار بالایی اضافه شده و زمینه انتخابی را با فرم‌های خودرو، سرویس، یادآور، بازرسی، دیاگ و دستیار AI هماهنگ می‌کند.
- انتخاب خودرو همراه با داده اصلی ذخیره می‌شود و در Export/Restore نسخه پشتیبان هسته سوابق حفظ می‌شود.
- تغییر انتخاب خودرو از داخل فرم‌های مربوط نیز انتخاب سراسری را به‌روزرسانی می‌کند.
- آزمون‌های E2E مرورگر و Desktop برای انتخاب سراسری، تغییر زمینه فرم و ماندگاری پس از Reload/Restart اضافه شده‌اند.
- اندازه متن و هدف لمسی کنترل انتخاب خودرو برای حداقل‌های آزمون دسترس‌پذیری اصلاح شده است.
- تست‌های موجود AI، بکاپ، همگام‌سازی و کیفیت منبع داده بدون حذف یا تضعیف اجرا می‌شوند.

## پیش از نصب

- این یک **Pre-release آزمایشی** است، نه نسخه پایدار یا تجاری.
- Android APK در نبود چهار Secret امضای مالک، با کلید Debug موقت ساخته می‌شود. در این حالت نصب روی نسخه‌ای با امضای متفاوت به‌صورت Update امکان‌پذیر نیست. پیش از حذف نسخه قبلی، پشتیبان بگیر.
- Windows Setup/Portable ممکن است فاقد امضای تجاری باشند و هشدار SmartScreen نشان دهند.
- macOS DMG ممکن است notarization نشده باشد.
- IPA آیفون unsigned است و نیازمند signing/provisioning معتبر است.
- فایل‌های خروجی CI را فقط از Release رسمی همین مخزن دریافت کن و SHA-256 را با `SHA256SUMS.txt` مقایسه کن.

## دامنه واقعی قابلیت‌ها و محدودیت‌ها

- ELM327 فقط روی Android و از مسیر Bluetooth Classic/SPP برای چند PID عمومی و خواندن DTC/Freeze Frame محدود است. تست CI از Fixture استفاده می‌کند؛ تأیید سخت‌افزاری روی خودرو انجام نشده است.
- پشتیبانی کامل ABS/SRS/TCM، UDS، CAN-FD، DoIP، J2534، ECU coding/programming و عملیات دوطرفه ارائه نمی‌شود.
- بانک فنی دارای مجوز و تأییدشده OEM برای همه برندها/مدل‌ها/سال‌ها در مخزن وجود ندارد. اگر منبع دقیق، مجوز بازنشر یا تطبیق پیکربندی مشخص نباشد، برنامه نباید مشخصات تعمیراتی را حدس بزند.
- دستیار آفلاین از بانک دانش عمومی SJ استفاده می‌کند. Ollama محلی فقط در نسخه Desktop قابل استفاده است و وزن مدل باید جداگانه نصب شود. پاسخ مدل جایگزین سند OEM یا آزمون واقعی نیست.
- Supabase production برای مالک provision نشده است. منطق همگام‌سازی هسته سوابق پیاده‌سازی شده اما اتصال چنددستگاهی عملیاتی و آزمون‌شده روی دو دستگاه واقعی هنوز اثبات نشده؛ JSON ابری end-to-end encrypted نیست.
- تحلیل CodeQL یک اسکن ایستا است و به‌تنهایی جایگزین بررسی نفوذ مستقل یا تأیید امنیت تولیدی نیست. Dependency Review نیز تا زمان فعال‌شدن تنظیمات مخزن اجرا نمی‌شود.

توانمندی‌ها و محدودیت‌ها: [Capability Matrix](CAPABILITY_MATRIX.md).  
موانع انتشار تولیدی: [Release Gates](RELEASE_GATES.md) و [Execution Blockers](EXECUTION_BLOCKERS.md).
