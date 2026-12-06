---
name: jalali-calendar
description: Handle dates and times for Iranian users: the Jalali / Solar Hijri calendar (تقویم شمسی، هجری خورشیدی), Saturday-first weeks, Tehran time (+03:30, no DST), Persian month and weekday names, formatting, storage, ranges, reports and holidays. Use whenever a date, time, calendar, date picker, deadline, booking, report period or age appears in a Persian (Farsi) product, or the user says تاریخ شمسی، تقویم فارسی، jalali، شنبه، نوروز.
---

# Jalali Calendar (تقویم شمسی)

Iran runs on the Solar Hijri (Jalali) calendar. Users think in it, laws and invoices use it, and fiscal years follow it. Gregorian is for storage and APIs only.

## 1. The Calendar & Months

| Month | Name | Days |
|---|---|---|
| 1 | فروردین | 31 |
| 2 | اردیبهشت | 31 |
| 3 | خرداد | 31 |
| 4 | تیر | 31 |
| 5 | مرداد | 31 |
| 6 | شهریور | 31 |
| 7 | مهر | 30 |
| 8 | آبان | 30 |
| 9 | آذر | 30 |
| 10 | دی | 30 |
| 11 | بهمن | 30 |
| 12 | اسفند | 29, or 30 in a leap year |

- The year starts at Nowruz (نوروز), the March equinox, on 20 or 21 March.
- Year 1405 began on 21 March 2026. Sanity anchor: 20 September 2026 is `۲۹ شهریور ۱۴۰۵`.
- Never implement leap-year logic from memory or `% 4`; use a tested converter (`toJalali` / `toGregorian`).

## 2. Week and Weekend

- The week starts on **Saturday (شنبه)**, never Monday.
- Weekday order: شنبه، یکشنبه، دوشنبه، سه‌شنبه، چهارشنبه، پنجشنبه، جمعه.
- Friday is the weekend. Business days are typically Saturday–Wednesday (or Thursday).
- Do not override `fa-IR` locale defaults with a Monday-first calendar.

## 3. Time Zone

- Iran is `UTC+03:30` (`Asia/Tehran`) all year. Daylight saving was abolished; never apply a DST offset.
- Store instants in UTC (ISO 8601) and convert to `Asia/Tehran` for display.
- Always convert through the time zone rather than manually adding hours.

## 4. Storage and Transport

- Database and API: ISO 8601 / Unix time, Gregorian, UTC. Never store a Jalali string as the source of truth.
- Convert to Jalali at the edge (server render or client display).
- When passing a Jalali date in query/form params, use `1405-06-29` with Latin digits and validate via a converter round-trip.

## 5. Display Formats

| Context | Format | Example |
|---|---|---|
| Short numeric | `yyyy/mm/dd` with Persian digits | `۱۴۰۵/۰۶/۲۹` |
| Long | day, month name, year | `۲۹ شهریور ۱۴۰۵` |
| With weekday | weekday first | `یکشنبه ۲۹ شهریور ۱۴۰۵` |
| Time | 24-hour, Persian digits | `۱۴:۳۰` |
| Date and time | date، ساعت time | `۲۹ شهریور ۱۴۰۵، ساعت ۱۴:۳۰` |
| Relative | Persian words | `۲ ساعت پیش`، `دیروز`، `فردا`، `۳ روز دیگر` |
| Range | `از … تا …` | `از ۱ مهر تا ۱۵ مهر ۱۴۰۵` |
| Month label in charts | month name (+ year if it changes) | `مهر، آبان، آذر ۱۴۰۵` |

- Use Persian digits in UI labels/display; use Latin digits in values/inputs.
- Never display English month names (e.g., `Sep 20, 2026`) in a Persian-only UI.

## 6. Using `Intl` vs. Converters

```ts
new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  dateStyle: "long",
  timeZone: "Asia/Tehran",
}).format(date); // «۲۹ شهریور ۱۴۰۵»

// Latin digits when needed (inputs, logs):
new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", { dateStyle: "short" }).format(date);