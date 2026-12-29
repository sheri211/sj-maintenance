/* Pure offline recurrence rules for user-defined maintenance reminders. */
(function (root) {
  "use strict";
  function integer(value, name, maximum) {
    if (value === "" || value === null || value === undefined || value === 0 || value === "0") return 0;
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
      throw new Error(name + " باید عدد صحیح بین ۱ و " + maximum.toLocaleString("en-US") + " باشد.");
    }
    return number;
  }
  function normalizeIntervals(days, kilometres) {
    return { intervalDays: integer(days, "فاصله روز", 3650), intervalKm: integer(kilometres, "فاصله کیلومتر", 1000000) };
  }
  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00.000Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  function addDays(value, days) {
    if (!validDate(value)) throw new Error("تاریخ مبنا معتبر نیست.");
    const date = new Date(value + "T00:00:00.000Z");
    date.setUTCDate(date.getUTCDate() + days);
    const result = date.toISOString().slice(0, 10);
    if (!validDate(result)) throw new Error("تاریخ بعدی خارج از محدوده معتبر است.");
    return result;
  }
  function createNext(source, options) {
    const interval = normalizeIntervals(source.intervalDays, source.intervalKm);
    if (!interval.intervalDays && !interval.intervalKm) return null;
    const today = options && options.today;
    const currentOdometer = Number(options && options.currentOdometer);
    if (interval.intervalDays && !validDate(today)) throw new Error("تاریخ تکمیل برای ساخت موعد بعدی معتبر نیست.");
    if (interval.intervalKm && (!Number.isSafeInteger(currentOdometer) || currentOdometer <= 0 || currentOdometer + interval.intervalKm > Number.MAX_SAFE_INTEGER)) {
      throw new Error("کیلومتر فعلی معتبر نیست؛ پیش از تکمیل، کیلومتر خودرو را ثبت کن.");
    }
    return {
      id: options.id, vehicleId: source.vehicleId, title: source.title,
      dueDate: interval.intervalDays ? addDays(today, interval.intervalDays) : "",
      dueKm: interval.intervalKm ? String(currentOdometer + interval.intervalKm) : "",
      intervalDays: interval.intervalDays, intervalKm: interval.intervalKm,
      done: false, parentReminderId: source.id
    };
  }
  root.SJReminders = Object.freeze({ normalizeIntervals, createNext });
})(window);
