---
name: kavenegar-rest-sms
description: Integrate Kavenegar REST API in TypeScript/Next.js for Verify Lookup (OTP and approved template tokens), standard SMS sending, delivery status checks, account info, and Persian SMS length with لغو11 rules. Use whenever building or debugging SMS workflows, templates, or Kavenegar REST API integrations.
---

# Kavenegar REST API Integration

Use Kavenegar REST API over HTTPS (`https://api.kavenegar.com/v1/{API_KEY}/...`) exclusively on the server side so `KAVENEGAR_API_KEY` is never exposed to the client.

## When to Use

- Sending OTP codes or approved template SMS messages via `verify/lookup.json`.
- Sending standard or bulk SMS messages via `sms/send.json` or `sms/sendarray.json`.
- Checking delivery statuses or account balance via `sms/status.json` and `account/info.json`.
- Calculating Persian SMS parts and `لغو11` footer character impact for UI counters and balance deductions.

## Steps

1. **Configure Environment Variables**
   Store `KAVENEGAR_API_KEY` and `KAVENEGAR_VERIFY_TEMPLATE` in server-side environment variables and read them only inside server actions, API routes, or server modules.

2. **Normalize Iranian Mobile Numbers**
   Format Iranian mobile numbers as `09xxxxxxxxx` (11 digits) before passing `receptor` to Kavenegar endpoints.

3. **Call Kavenegar REST Endpoints**
   - **Template / Verify Lookup:** Request `GET https://api.kavenegar.com/v1/{API_KEY}/verify/lookup.json` with `receptor`, `token`, and `template`, plus optional `token2`, `token3`, `token10`, `token20`, `type` (`sms` or `call`), or `tag`.
   - **Standard SMS:** Request `https://api.kavenegar.com/v1/{API_KEY}/sms/send.json` with `receptor` and `message` (plus optional `sender` or `date`).
   - **Account and Status:** Query `account/info.json` for credit/balance and `sms/status.json` for delivery state.

4. **Calculate Persian SMS Length and `لغو11`**
   - Treat standard single-part Persian SMS capacity as 70 characters and multi-part Persian SMS segments as 67 characters each.
   - When `لغو11` opt-out notice is required on promotional or non-OTP Persian messages, include the `لغو11` notice length in total character and part calculations before sending or deducting SMS balance.

5. **Handle Approved vs. Custom Care Templates**
   - Keep system templates (such as `welcome` and `otp`) aligned with approved Kavenegar template names and token slots.
   - For user-authored pre/post-care templates, track approval workflow state (draft / pending Kavenegar approval / active) and only trigger live template dispatch once approved.

## Gotchas

- Kavenegar often returns HTTP 200 even when the API rejects a request; always inspect `data.return?.status === 200` and surface `data.return?.message` on failure.
- Never trust client-supplied OTP codes or expose secret keys in client bundles.
- Keep `لغو11` character accounting consistent between the UI character counter and server-side part/balance calculation so users are not surprised by multi-part SMS deductions.