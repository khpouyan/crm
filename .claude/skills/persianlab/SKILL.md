---
name: persianlab
description: Open-source, RTL-first component library for Persian interfaces built on Base UI primitives, TypeScript, and Tailwind CSS, distributed as source through a shadcn-compatible registry. Use when installing, configuring, or selecting PersianLabs UI components, RTL layouts, Vazirmatn fonts, or Persian utilities.
---

# PersianLabs UI

An open-source, RTL-first component library for Persian interfaces built on Base UI primitives, TypeScript, and Tailwind CSS — distributed as source through a shadcn-compatible registry (`https://ui.persian-labs.ir`), so there is no package to install and no version to chase. Every documentation page is available as markdown by appending `.md` to its URL.

## Registry & Installation

- Install a component: `npx shadcn@latest add @persianlabsui/<name>`
- Direct URL form: `npx shadcn@latest add https://ui.persian-labs.ir/r/<name>.json`
- Registry item JSON: `https://ui.persian-labs.ir/r/<name>.json`
- Agent guide: `https://github.com/persianlabs/ui/tree/main/docs/agents`
- Source: `https://github.com/persianlabs/ui`

## Core Guides

- **Introduction:** `https://ui.persian-labs.ir/docs`
- **Installation:** `https://ui.persian-labs.ir/docs/installation`
- **Theming:** `https://ui.persian-labs.ir/docs/theming` (Light & dark CSS variables)
- **RTL:** `https://ui.persian-labs.ir/docs/rtl` (`dir` attribute, Direction provider, LTR islands, logical properties)
- **Fonts:** `https://ui.persian-labs.ir/docs/fonts` (Vazirmatn and Persian font stacks via `next/font`, tabular digits, mono fallbacks)
- **Persian Conventions:** `https://ui.persian-labs.ir/docs/persian-conventions` (Persian digits, grouped prices, Toman currency, Shamsi dates)
- **FAQ:** `https://ui.persian-labs.ir/docs/faq`
- **AI / Markdown Docs:** `https://ui.persian-labs.ir/docs/ai`

## Components Catalog

### Form & Input
- `bank-input`: Iranian card-number and Shaba inputs with formatting, checksum validation, and bank detection.
- `button`: Button built on Base UI with variant and size support.
- `calendar`: Date-grid calendar built on `react-day-picker`, switchable between Jalali (Shamsi) and Gregorian (Miladi) via `calendarType`.
- `checkbox`: Checkbox control built on Base UI.
- `city-selector`: Province and city picker for Iran built on Combobox (all 31 provinces and 1,119 cities).
- `combobox`: Searchable, accessible combobox built on Base UI.
- `date-picker`: Responsive Shamsi/Gregorian date and date-time picker with SSR-safe defaults.
- `date-wheel-picker`: iOS-style year/month/day wheel date picker (Shamsi/Gregorian) with responsive Popover/Drawer composition.
- `duration-picker`: Picker for hours and minutes.
- `elastic-range-slider` & `elastic-slider`: Range and single-thumb sliders.
- `field`: Groups label, control, and description into an accessible form field (Base UI).
- `input`, `input-group`, `input-otp`, `label`, `native-select`, `password-input`, `radio-group`, `select`, `slider`, `switch`, `textarea`.
- `iran-map-picker`: Interactive SVG map of Iran's provinces.
- `mobile-number-input`: Iranian mobile number input normalizing mixed paste formats and Persian digits with validity indicator.
- `national-id-input`: Iranian national ID (کد ملی) input normalizing Persian digits and validating checksum live.
- `plate-input`: Iranian vehicle license plate input.
- `price-input`: Live-formatted grouped price input supporting Persian/Arabic-Indic numerals.
- `questionnaire`: Multi-step questionnaire built on `@shadcn/react`.
- `time-picker` & `wheel-picker`: Wheel-based pickers.

### Layout & Navigation
- `accordion`, `bounce-sidebar`, `breadcrumb`, `item`, `navigation-menu`, `proximity-sidebar`, `resizable`, `scroll-area`, `separator`, `sidebar`, `tabs`.

### Overlays & Dialogs
- `alert-dialog`, `command`, `context-menu`, `dialog`, `drawer`, `dropdown-menu`, `hover-card`, `menubar`, `popover`, `responsive-alert-dialog`, `responsive-dialog`, `responsive-menu`, `sheet`, `tooltip`.

### Feedback, Display, Media, Chat & Misc
- `alert`, `badge`, `copy-button`, `empty`, `progress`, `skeleton`, `spinner`, `status-button`, `toast`.
- `aspect-ratio`, `attachment`, `avatar`, `card`, `carousel`, `data-table`, `kbd`, `marker`, `qr-code`, `receipt-printer`, `table`, `toman-icon`, `typography`.
- `bubble`, `message`, `message-scroller`.
- `button-group`, `collapsible`, `direction`, `pagination`, `toggle`, `toggle-group`.

## Utilities & Hooks

- **Libraries:** `hitbox`, `iranian-bank`, `national-id`, `normalize-persian-digits`, `normalize-persian-text`, `number-to-persian-words`, `persian-date`, `persian-date-zod`, `persian-holidays`, `persian-reshape`, `persian-slug`, `postal-code`.
- **Hooks:** `use-controllable-state`, `use-copy-to-clipboard`, `use-countdown`, `use-date`, `use-media-query`, `use-time-ago`.