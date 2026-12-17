# سرور هوش مصنوعی SJ (AI Gateway)

برنامه هرگز کلید سرویس‌دهنده‌ی هوش مصنوعی را نگه نمی‌دارد. کلید فقط روی این سرور است و
سرور دستور تخصصی خودرو، محدودیت درخواست و احراز هویت را اعمال می‌کند. بدون این سرور،
دستیار برنامه به‌صورت آفلاین از «بانک دانش SJ» پاسخ می‌دهد.

این مدل «آموزش» داده نمی‌شود: تخصص آن از دستور سیستمی (handler.mjs) و دانشی است که
برنامه همراه هر پرسش می‌فرستد.

## روش ۱: Supabase (پیشنهادی اگر حساب ابری برنامه را دارید)

```bash
cd backend
supabase secrets set SJ_AI_API_KEY=... SJ_AI_MODEL=claude-sonnet-5-5
supabase functions deploy sj-ai --no-verify-jwt
```

در برنامه: دستیار ← تنظیمات هوش مصنوعی ← آدرس
`https://YOUR-PROJECT.supabase.co/functions/v1/sj-ai` (توکن خالی؛ با حساب واردشده کار می‌کند).
`SUPABASE_URL` و `SUPABASE_ANON_KEY` را خود Supabase به تابع می‌دهد.

**مهم (هزینه):** اگر ثبت‌نام در پروژه باز باشد، هر کاربر ثبت‌نام‌کرده می‌تواند از کلید شما استفاده کند.
کاربران مجاز را محدود کنید: `supabase secrets set SJ_AI_ALLOWED_USERS=you@example.com`.
سقف ساعتی در حافظه‌ی هر نمونه نگه داشته می‌شود و تقریبی است؛ در پنل سرویس‌دهنده هم سقف هزینه بگذارید.

## روش ۲: سرور خودتان

```bash
export SJ_AI_TOKEN="$(openssl rand -hex 32)"   # همین را در برنامه وارد کنید
export SJ_AI_API_KEY=...                        # کلید سرویس‌دهنده
node backend/ai-gateway/server.mjs
```

سرور باید پشت HTTPS باشد.

## مدل‌های دیگر

هر سرور سازگار با OpenAI (از جمله مدل محلی): `SJ_AI_PROVIDER=openai`،
`SJ_AI_BASE_URL=https://host/v1`، `SJ_AI_MODEL=...`.

استفاده از سرویس‌دهنده‌ها تابع شرایط و محدودیت‌های کشوری آن‌هاست.
