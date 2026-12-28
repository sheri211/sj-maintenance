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

## اتصال به DeepSeek (دیپ‌سیک)

دیپ‌سیک با قالب OpenAI کار می‌کند و سرور SJ آن را مستقیم پشتیبانی می‌کند. کلید را از
platform.deepseek.com بگیرید و فقط روی سرور بگذارید (نه در برنامه و نه در گیت‌هاب):

```bash
# Supabase
supabase secrets set SJ_AI_PROVIDER=deepseek SJ_AI_API_KEY=sk-... SJ_AI_ALLOWED_USERS=you@example.com
supabase functions deploy sj-ai --no-verify-jwt

# یا سرور خودتان
export SJ_AI_PROVIDER=deepseek SJ_AI_API_KEY=sk-... SJ_AI_TOKEN="$(openssl rand -hex 32)"
node backend/ai-gateway/server.mjs
```

- مدل پیش‌فرض `deepseek-flash` است. برای مدل دیگر `SJ_AI_MODEL` را بگذارید (نام‌ها را در
  api-docs.deepseek.com ببینید؛ DeepSeek نام‌های قدیمی را بازنشسته می‌کند).
- حالت «تفکر» دیپ‌سیک به‌صورت پیش‌فرض خاموش است، چون توکن‌های تفکر از سقف پاسخ کم می‌شوند و
  گران‌تر و کندترند. برای روشن‌کردن: `SJ_AI_THINKING=enabled`. متن تفکر هرگز به برنامه نمی‌رسد.
- فقط نوع و مدل و سال خودرو، کیلومتر، سرویس‌های اخیر و متن پرسش فرستاده می‌شود؛ پلاک، شاسی، یادداشت‌ها
  و اطلاعات مشتری هرگز.
- دسترسی و پرداخت از ایران و محل سرور تابع شرایط خود DeepSeek و تحریم‌هاست؛ سرور را جایی بگذارید که
  به api.deepseek.com دسترسی دارد.

## مدل‌های دیگر

هر سرور سازگار با OpenAI (از جمله مدل محلی): `SJ_AI_PROVIDER=openai`،
`SJ_AI_BASE_URL=https://host/v1`، `SJ_AI_MODEL=...`.

استفاده از سرویس‌دهنده‌ها تابع شرایط و محدودیت‌های کشوری آن‌هاست.
