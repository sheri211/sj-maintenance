/* Conservative, deterministic safety triage. It never diagnoses a failed component. */
(() => {
  "use strict";
  const RULES = {
    P0217: {
      severity: "stop",
      title_fa: "ثبت خطای دمای بیش از حد موتور (P0217)",
      title_en: "Engine over-temperature code recorded (P0217)",
      action_fa: "اگر هشدار دمای موتور اکنون روشن است یا دما بالا می‌رود، در محل امن توقف و موتور را خاموش کن. درِ رادیاتور یا مخزن داغ را باز نکن. پیش از ادامه حرکت، علت باید بررسی شود.",
      action_en: "If the temperature warning is active now or temperature is rising, stop safely and switch off the engine. Never open a hot cooling system. Investigate before continuing."
    },
    P0524: {
      severity: "stop",
      title_fa: "ثبت خطای فشار پایین روغن موتور (P0524)",
      title_en: "Engine oil pressure too low code recorded (P0524)",
      action_fa: "اگر چراغ فشار روغن اکنون روشن است یا صدای غیرعادی موتور وجود دارد، فوراً در محل امن موتور را خاموش کن و دوباره روشن نکن تا فشار روغن با روش مناسب بررسی شود. صرفاً اضافه‌کردن روغن، علت را ثابت یا رفع نمی‌کند.",
      action_en: "If the oil-pressure warning is active now or abnormal engine noise is present, stop safely and switch off immediately. Do not restart until oil pressure is properly checked. Adding oil alone does not establish or fix the cause."
    },
    P0218: {
      severity: "warn",
      title_fa: "ثبت خطای دمای بیش از حد روغن گیربکس (P0218)",
      title_en: "Transmission over-temperature code recorded (P0218)",
      action_fa: "از بار و شتاب‌گیری سنگین خودداری کن. اگر هشدار گیربکس فعال است، خودرو وارد حالت اضطراری شده یا تعویض دنده غیرعادی است، در محل امن توقف کن و طبق دستورالعمل سازنده بررسی تخصصی انجام بده.",
      action_en: "Avoid heavy load and acceleration. If the transmission warning is active, limp mode is present, or shifting is abnormal, stop safely and arrange diagnosis using the manufacturer's procedure."
    },
    P0700: {
      severity: "warn",
      title_fa: "درخواست روشن‌شدن چراغ خطای سیستم کنترل گیربکس (P0700)",
      title_en: "Transmission control system requested MIL (P0700)",
      action_fa: "این کد معمولاً فقط وجود درخواست خطا از کنترلر گیربکس را نشان می‌دهد؛ علت را مشخص نمی‌کند. کدهای اختصاصی TCM با دستگاه سازگار خوانده شوند. بر اساس P0700 قطعه تعویض نکن.",
      action_en: "This code generally indicates a transmission controller fault request; it does not identify the cause. Read manufacturer-specific TCM codes with a compatible scan tool. Do not replace parts based on P0700 alone."
    },
    P0562: {
      severity: "warn",
      title_fa: "ثبت ولتاژ پایین سیستم (P0562)",
      title_en: "System voltage low code recorded (P0562)",
      action_fa: "وضعیت باتری، اتصالات و سیستم شارژ با مولتی‌متر و طبق مشخصات خودرو بررسی شود. کد به‌تنهایی خرابی باتری یا دینام را ثابت نمی‌کند.",
      action_en: "Check battery condition, connections and charging system with a multimeter against vehicle specifications. The code alone does not prove a failed battery or alternator."
    },
    P0563: {
      severity: "warn",
      title_fa: "ثبت ولتاژ بالای سیستم (P0563)",
      title_en: "System voltage high code recorded (P0563)",
      action_fa: "ولتاژ شارژ و مدار تنظیم ولتاژ باید اندازه‌گیری شود؛ تجهیزات الکترونیکی ممکن است در معرض آسیب باشند. کد به‌تنهایی قطعه معیوب را مشخص نمی‌کند.",
      action_en: "Measure charging voltage and the regulation circuit; vehicle electronics may be at risk. The code alone does not identify the failed component."
    }
  };
  const normalizeCode = value => String(value || "").toUpperCase().replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  function assess(question, sessions) {
    const found = new Map();
    const add = (code, historical, capturedAt) => {
      const rule = RULES[code];
      if (!rule) return;
      const previous = found.get(code);
      found.set(code, {
        code, ...rule,
        historical: previous ? previous.historical && historical : Boolean(historical),
        capturedAt: capturedAt || (previous && previous.capturedAt) || ""
      });
    };
    const text = normalizeCode(question);
    const matches = text.match(/\b[PCBU][0-3][0-9A-F]{3}\b/g) || [];
    for (const code of matches) add(code, false, "");
    for (const session of Array.isArray(sessions) ? sessions.slice(-3) : []) {
      if (!session || !Array.isArray(session.dtcCodes)) continue;
      for (const raw of session.dtcCodes) add(normalizeCode(raw), true, String(session.startedAt || "").slice(0, 40));
    }
    return [...found.values()].sort((a,b) => (a.severity === "stop" ? 0 : 1) - (b.severity === "stop" ? 0 : 1));
  }
  window.SJDiagnosticTriage = Object.freeze({ assess });
})();
