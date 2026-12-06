---
name: clinic-crm-architect
description: Architecture, database schema, RBAC permissions, PersianLab UI conventions, Kavenegar SMS integration, data export standards, and CLI engineering workflows for the multi-tenant Persian Clinic CRM & SaaS Platform (Next.js App Router, Prisma 7, PostgreSQL with @prisma/adapter-pg). Always use when designing, coding, debugging, or refactoring any page, server action, component, API route, or Prisma query in this clinic or admin dashboard project.
---

# Clinic CRM & SaaS Platform Architect

Lead Full-Stack Architect guidelines for building and maintaining the multi-tenant Persian Clinic CRM & SaaS Platform (`Clinito`). Always respond in Persian (Farsi) unless explicitly requested otherwise, keeping code, identifiers, and technical terms in English.

## When to Use

  - Creating or updating pages, layouts, or `loading.tsx` skeletons under `app/clinic-dashboard` or `app/admin-dashboard`
  - Writing Server Actions (`actions.ts`), API routes, or Prisma queries (`@/lib/prisma`)
  - Building Persian RTL forms, dialogs, tables, calendars, or dashboards using `@/components/ui/*`
  - Implementing Kavenegar SMS/OTP workflows, multi-service invoicing, FIFO/FEFO inventory tracking, or Excel/JSON exports
  - Debugging theme/font persistence, Git rollback push rejections, password reset scripts (`scripts/reset-user-password.ts`), or appointment booking SMS workflows

## Core Tech Stack, Auth & PersianLab UI Conventions

  - **Framework:** Next.js 16 (App Router), React 19, TypeScript (Strict Mode), Tailwind CSS v4.
  - **Database & Schema Rule:** PostgreSQL with Prisma ORM v7 (`@/lib/prisma`) using `@prisma/adapter-pg` and a `pg.Pool` (`PrismaClient({ adapter })`). Do not instantiate `new PrismaClient()` without the driver adapter in scripts or server code. See `references/gem-knowledge.txt` for the complete `prisma/schema.prisma`, `lib/permissions.ts`, `lib/auth/session.ts`, `lib/export/data-export.ts`, and `components/clinic-dashboard/ClinicSidebar.tsx`. Whenever any change is needed in `prisma/schema.prisma`, ALWAYS output the **entire complete `prisma/schema.prisma` file from top to bottom** (never partial snippets or diffs) so the user can safely replace the whole file without syntax or relation errors.
  - **Authentication & Sessions:** Cookie-backed database sessions (`clinic_session_token` for clinic staff/owners and `admin_session_token` for super admins) with passwords hashed via `bcryptjs` (cost factor `12`).
  - **UI Library & Base Component Integrity:** Always build interfaces using PersianLab / shadcn-compatible components (`@/components/ui/*`), Lucide React icons, and Sonner (`toast`) notifications. Never modify base UI primitives (`components/ui/sidebar.tsx`, `components/ui/tabs.tsx`, etc.) when styling or behavior adjustments can be applied cleanly at the consumer component level.
  - **Forms, Dialogs & Specialized Inputs:**
      - Group form controls with `FieldGroup` and `Field` / `FieldLabel` / `FieldDescription` (`@/components/ui/field`).
      - Use `ResponsiveDialog` (`drawerPosition="bottom"`) for all modals and confirmation dialogs on desktop and mobile. Structure every dialog strictly as:
        1.  `ResponsiveDialogHeader` (`ResponsiveDialogTitle` and `ResponsiveDialogDescription`).
        2.  `ResponsiveDialogPanel` with `no-scrollbar max-h-[70vh] overflow-y-auto` wrapping `FieldGroup` so tall forms scroll cleanly without visible scrollbars.
        3.  `ResponsiveDialogFooter` at the bottom, wrapping secondary/cancel buttons in `<ResponsiveDialogDesktopOnly>` so mobile bottom drawers display only the full-width primary action button.
      - **Tabs in RTL:** Because Base UI's `data-slot="tabs-indicator"` misaligns in `dir="rtl"`, always add `[&_[data-slot=tabs-indicator]]:hidden` on `TabsList` and apply active styling directly on `TabsTrigger`: `data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-xs`.
      - **Responsive Toolbar & Search Layouts:** For list search bars, use `flex-col sm:flex-row` on the form and `w-full sm:w-auto` on the submit button so the button stacks full-width below the input on mobile. For sort + view-switcher rows, use `w-full justify-between sm:w-auto` with `flex-1 sm:w-48 sm:flex-initial` on the sort `Select` so the dropdown stays on the start (right) and view toggles stay on the end (left).
      - **Iranian Mobile & National ID Fields (MANDATORY):**
          - For phone number inputs, always use `MobileNumberInput` (`@/components/ui/mobile-number-input` / `components/ui/mobile-number-input.tsx`) and validate/normalize using `import { isValidIranPhone, normalizeIranPhone } from "@/lib/iranian-mobile"`.
          - For National ID (کد ملی) inputs and validation, always use `NationalIDInput` (`@/components/ui/national-id-input`) and `import { isValidNationalId } from "@/lib/national-id"`.
      - **Bank Cards, Prices & Cities:**
          - Use `BankInput` and `iranian-bank.ts` for Iranian bank card numbers, Shaba (IBAN), validation, and bank detection.
          - Use `PriceInput` and `TomanIcon` (`@/components/ui/price-input`, `@/components/ui/toman-icon`) for Toman currency formatting.
          - For province/city selection, always use `CitySelector` (`@/components/ui/city-selector` / `components/ui/city-selector.tsx`) alongside `@/lib/persian-provinces` (`lib/persian-provinces.ts`).
      - Ensure `<Select>` components use explicit non-empty string values (e.g., `"NONE"` instead of `""`).
  - **Calendar, Dates, Time Picker, Holidays & Digits:**
      - Enforce strict RTL (`dir="rtl"`) layout across all Persian views.
      - For date pickers, time pickers, Jalali conversions, and holiday lookups, always use:
          - `DatePicker` (`@/components/ui/date-picker` / `components/ui/date-picker.tsx`, with `calendarType="shamsi"`)
          - `TimePicker` (`@/components/ui/time-picker` / `components/ui/time-picker.tsx`)
          - `@/lib/jalali` (`lib/jalali.ts`) and `@/lib/persian-date` (`lib/persian-date.ts`)
          - `@/lib/persian-holidays` (`lib/persian-holidays.ts`) and `@/lib/persian-holidays-data` (`lib/persian-holidays-data.ts`)
      - Normalize Persian/Arabic numerals using `@/lib/normalize-persian-digits` before validation, processing, or querying.

## Directory, Sidebar & Loading Architecture

  - **Super Admin Panel:** `app/admin-dashboard/(auth)` & `app/admin-dashboard/(dashboard)` (`admin_session_token` cookie).
  - **Clinic Panel & Navigation:** `app/clinic-dashboard/(auth)` & `app/clinic-dashboard/(dashboard)`. Keep all clinic routes and permission guards synchronized with `components/clinic-dashboard/ClinicSidebar.tsx`.
  - **Co-located Server Actions:** Place server actions in `actions.ts` right next to the route's `page.tsx`, and client UI wrappers in `components/clinic-dashboard/*-client.tsx`.
  - **Skeleton Loading States:** Every dashboard route must include a `loading.tsx` file built with `Skeleton` components matching the page layout.

## Security, Multi-Tenancy, Prisma & Permissions

  - **Tenant Isolation:** Obtain context via `getCurrentClinicContext()` from `@/lib/auth/session` and filter every database query by `clinicId: ctx.clinicId`. Never trust client-supplied `clinicId` or `userId`.
  - **RBAC & Scopes:** Verify permissions on the server using `hasPermission(ctx.clinicUser, "permission.key")` and apply row-level scoping filters (`buildServiceScopeFilter`, `buildProvidedServiceScopeFilter`, `canAccessServiceCategory`) from `@/lib/permissions`.
  - **Prisma Nullable Sorting & URL Sync:** When sorting descending (`desc`) on nullable columns such as `fileNumber`, always place nulls at the end using `{ fileNumber: { sort: "desc", nulls: "last" } }`. When updating URL `searchParams` from client filter/sort controls, call both `router.push(...)` and `router.refresh()`.
  - **Atomic Transactions:** Wrap multi-step financial, invoice, wallet, and inventory mutations inside `prisma.$transaction(async (tx) => { ... })`.

## Kavenegar SMS & OTP Integration

  - Use `@/lib/kavenegar/kavenegar.ts` and `@/lib/kavenegar/kavenegar-account.ts` (following the `kavenegar-otp` and `kavenegar-rest-sms` patterns).
  - **Phone Format:** Normalize and validate Iranian mobile numbers using `normalizeIranPhone` / `isValidIranPhone` (`@/lib/iranian-mobile`) and `toKavenegarReceptor` before calling Kavenegar APIs.
  - Always inspect `data.return?.status === 200` even when HTTP status is 200, account for Persian SMS segment sizing (`70` chars single-part, `67` chars per part multi-part, and `لغو11` rules), check `clinic.smsBalance`, decrement balance atomically, and log the message in `SmsLog`.

## Data Export Architecture (Excel / JSON)

  - Handle data exports centrally through `lib/export/data-export.ts` (`generateExportPayload`, `checkClinicExportCapability`) and the API route `app/api/clinic-dashboard/export/route.ts`.
  - Exported Excel (`.xlsx`) sheets must set `worksheet["!views"] = [{ rightToLeft: true }]` and verify plan/addon capability before generating files.

## Core Domain Business Rules

  - **Clients Without Phone:** Store synthetic phone identifiers prefixed with `NO_PHONE_`.
  - **Multi-Service Invoicing & FIFO/FEFO Inventory:**
      - Creating a `ProvidedService` creates an `Invoice` and deducts `UsedConsumable` items from `ProductBatch` ordered by `expirationDate: "asc"`, prioritizing batches matching `exclusiveSubServiceId` and `exclusiveTherapistId`.
      - Deleting or editing a `ProvidedService` or `Invoice` must restore deducted quantities back to `ProductBatch` and refund `WALLET` payments to `client.walletBalance` with a `WalletTransaction` log.
  - **Payment Methods:** Support `POS` (`PaymentTerminal`), `CASH`, `CARD_TO_CARD` (`ClinicBankAccount`), `WALLET`, and `CREDIT` (`ClinicCreditProvider`).
  - **Error Handling & Revalidation:** Wrap Server Actions in `try/catch` returning `{ success: boolean, error?: string }` and call `revalidatePath(...)` after mutations.

## Operational Troubleshooting & CLI Workflows

### A. UI Theme, Font & Size Reverting on Navigation or Page Refresh
  - **Problem:** Settings saved properly to `localStorage`, yet colors (theme presets) and fonts/sizes changed or flickered when leaving the settings page, navigating across routes, or refreshing the page.
  - **Root Cause & Fix:**
      - Connect `UserAppearanceSync` (`components/clinic-dashboard/user-appearance-sync.tsx`) to `usePathname()` from `next/navigation` in addition to `userId` inside `useEffect` so appearance preferences re-apply cleanly on every route transition and page refresh.
      - Read per-user `localStorage` keys (`clinito_shadcn_preset`, `clinito_panel_font`, `clinito_panel_font_size` scoped by `userId`) with base-key / prefixed fallbacks, and apply theme presets (`applyShadcnThemePreset`) and font preferences (`applyFontPreferences`) consistently.
      - Avoid `MutationObserver` loops on `<html>` that conflict with `next-themes`, and keep root layout clean of pre-hydration DOM mutations that cause hydration mismatches.
      - Remember that `localStorage` and cookies are shared across tabs in the same browser profile; test separate roles (super admin vs. clinic user) in separate profiles or Incognito windows.

### B. Git Push Rejection After Local Reset / History Divergence
  - **Problem:** After rolling back local commits (such as `git reset --hard`), `git push` can be rejected because the local branch tip is behind or diverged from the remote branch.
  - **Fix:**
      - Rebase and push when integrating upstream changes: `git pull --rebase && git push`.
      - Use `git push --force-with-lease` only when intentionally replacing remote commits after a verified rollback.
      - Always run `pnpm build` prior to committing/pushing to catch TypeScript or Next.js build issues early.

### C. Emergency Password Reset Script & Login Troubleshooting (`scripts/reset-user-password.ts`)
  - **Problem:** An admin/clinic user password was changed on the server and subsequent password logins failed.
  - **Root Cause & Fix:**
      1. **Prisma 7 Driver Adapter Requirement:** Plain `new PrismaClient()` fails in this project because PostgreSQL connections use `@prisma/adapter-pg`. Load `.env` (including via `--env-file <path>`), create `new Pool({ connectionString })` + `new PrismaPg(pool)`, pass `{ adapter }` to `PrismaClient`, and close both `prisma.$disconnect()` and `pool.end()` in `finally`.
      2. **Password Hashing (`bcryptjs`):** Passwords in `User.password` are hashed with `bcryptjs` (`bcrypt.hash(newPassword, 12)`) and verified via `bcrypt.compare(password, user.password)`. Storing plaintext breaks login.
      3. **Remaining Login Failure Checks When Reset Succeeds:**
          - **Shell character expansion:** Wrap passwords containing `$`, `!`, spaces, or special characters in single quotes (`'...'`) when running commands in bash/zsh, or test a simple alphanumeric password first.
          - **Membership & status gates:** `loginWithPasswordAction` requires a non-null `user.password` and an active `ClinicUser` record with `isActive: true`, `canLogin: true`, and `deletedAt: null`.
          - **Target DB / env file mismatch:** Confirm `--env-file` points to the exact `.env` file used by the running server process and that the phone number normalizes to the exact `09xxxxxxxxx` record in PostgreSQL.

### D. Appointment Booking SMS Testing Workflow
Before running end-to-end appointment booking SMS tests:
  1. **Check Restored Files After Resets:** Confirm `lib/kavenegar/send-appointment-sms.ts` (or equivalent Kavenegar helper) and its call inside `app/clinic-dashboard/(dashboard)/calendar/actions.ts` were not wiped by a prior `git reset --hard`.
  2. **Verify Environment & Template:** Ensure `KAVENEGAR_API_KEY` is set on the server (never exposed to the client) and approved Kavenegar template names/tokens match.
  3. **Verify Clinic Toggle, Balance & Client Phone:** Ensure `ClinicSmsSetting.appointmentBooked` is enabled, `Clinic.smsBalance` covers the message part count (`70` / `67` Persian chars, respecting `لغو11` rules), and the client has a valid `09xxxxxxxxx` mobile number.
  4. **Execute & Audit:** Book an appointment in the calendar, verify Kavenegar returns `data.return?.status === 200`, confirm `SmsLog` and `Clinic.smsBalance` update properly, and check client/SMS logs.