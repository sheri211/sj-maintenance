# دانلود SJ Maintenance 1.5.0 — Preview 91

**نسخه قابل دانلود از GitHub:** [SJ Maintenance 1.5.0 Preview 91](https://github.com/sheri211/sj-maintenance/releases/tag/preview-91)

در صفحه Release، بخش **Assets**، فایل مناسب دستگاهت را انتخاب کن:

| دستگاه | فایل | وضعیت نصب |
|---|---|---|
| Android 6+ | `SJ-Maintenance-1.5.0-Android.apk` | برای نصب دستی؛ با Debug key موقت امضا شده است |
| Windows | `SJ-Maintenance-1.5.0-Windows-Setup.exe` | Setup؛ بدون گواهی امضای تجاری |
| Windows | `SJ-Maintenance-1.5.0-Windows-Portable.exe` | نسخه قابل‌حمل؛ بدون گواهی امضای تجاری |
| macOS | `SJ-Maintenance-1.5.0-Mac.dmg` | DMG ساخته شده؛ notarization انجام نشده |
| Linux | `SJ-Maintenance-1.5.0-Linux-amd64.deb` یا `SJ-Maintenance-1.5.0-Linux-x86_64.AppImage` | پکیج‌های Linux |
| iOS | `SJ-Maintenance-1.5.0-iOS-unsigned.ipa` | unsigned؛ برای نصب عادی App Store/TestFlight آماده نیست |
| Web | `SJ-Maintenance-1.5.0-Web-PWA.zip` | روی HTTPS میزبانی شود |
| Checksums | `SHA256SUMS.txt` | بررسی یکپارچگی فایل‌های انتشار |

## پیش از نصب

- این یک **Pre-release آزمایشی** است، نه نسخه پایدار/تولیدی.
- Android APK با گواهی Debug موقت امضا شده است. اگر نسخه قبلی با کلید دیگری نصب شده، این APK به‌روزرسانی مستقیم آن را انجام نمی‌دهد. قبل از حذف نسخه قبلی، از اطلاعات پشتیبان بگیر.
- Windows Setup/Portable امضای دیجیتال تجاری ندارند و ممکن است SmartScreen هشدار دهد. فقط از Release رسمی بالا دریافت کن.
- macOS DMG notarize نشده و ممکن است Gatekeeper هشدار بدهد.
- IPA آیفون بدون امضاست و نیازمند signing/provisioning معتبر خودت است.
- دیاگ زنده ELM327 فقط در Android است و هنوز با آداپتور و خودروی واقعی اعتبارسنجی نشده است. تست CI از fixture پروتکل استفاده می‌کند.
- دستیار هوشمند آفلاین مبتنی بر بانک دانش SJ روی پلتفرم‌های اصلی در دسترس است. مدل زبانی محلی Ollama در نسخه Desktop قابل استفاده است و باید جداگانه توسط کاربر نصب شود. دستیار محلی جایگزین داده فنی OEM تأییدشده نیست.
- داده EPA در ساخت Preview 91 به دلیل پاسخ HTTP 503 منبع رسمی در دسترس نبود؛ برنامه نباید این داده را موجود یا معتبر نشان دهد.
- توانمندی‌ها و محدودیت‌ها: [Capability Matrix](CAPABILITY_MATRIX.md).
- موانع باقیمانده تولید: [Release Gates](RELEASE_GATES.md).

