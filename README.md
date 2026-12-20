# QBridge — Interactive Quantum Algorithm Learning Platform

QBridge bridges quantum intuition and real quantum code by letting learners step through OpenQASM 3 circuits gate by gate, inspect amplitudes, phase wheels, and 3D Bloch spheres, and discover **why** a circuit fails through deterministic trajectory diagnosis and a constrained Socratic tutor — backed by Supabase Auth, PostgreSQL, and Row-Level Security (RLS).

---

## Tech Stack
- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS, Framer Motion, React Router, Lucide React
- **Visualizations & Editor:** Recharts, `@monaco-editor/react`, Three.js (`@react-three/fiber` + `@react-three/drei`)
- **Quantum Engine:** Pure TypeScript `Float64Array` statevector simulator running in a Web Worker (up to 12 qubits)
- **Backend:** `@supabase/supabase-js` (Supabase Auth, PostgreSQL, Row-Level Security)
- **Testing:** Vitest

---

## Running Locally

```bash
npm install
cp .env.example .env
# Populate VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env
npm run dev
```

Open `http://localhost:5173`.

### Quality Checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm test            # vitest run
npm run build       # tsc -b && vite build
```

---

## Supabase Production Setup Guide

### 1. Create a Supabase Project & Configure `.env`
1. Create a project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy **Project URL** and **Anon / Publishable Key** from **Project Settings -> API**.
3. Create `.env` from `.env.example` (never commit `.env`):
   ```env
   VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
   > **Security rule:** Never place `service_role`, database passwords, or SMTP credentials in frontend `.env` variables or client code.

### 2. Email Confirmation Configuration
1. Go to **Authentication -> Sign In / Providers -> Email**.
2. Enable **Confirm email** (`Enable email confirmations`) so newly registered users must confirm their email address before accessing `/progress`, `/profile`, or `/settings`.
3. Under **Authentication -> Sign In / Providers -> Email** (or **Authentication -> Policies**), enable strong password requirements (minimum 12 characters, mixed case, digits, symbols) and **Leaked Password Protection** (HaveIBeenPwned check) if available on your plan.
4. For production abuse prevention, configure **Cloudflare Turnstile / CAPTCHA** under **Authentication -> Bot and Abuse Protection** and configure a **Custom SMTP** provider (**Project Settings -> Authentication -> SMTP Settings**, e.g. Resend / Postmark / SES) instead of the default rate-limited test mail service.

### 3. Recovery OTP Email Template & Two-Factor Authentication (2FA)
QBridge uses a two-step **Email OTP** password recovery flow (`/forgot-password` -> `/reset-password`) via `supabase.auth.resetPasswordForEmail()` followed by `supabase.auth.verifyOtp({ email, token, type: 'recovery' })` and `supabase.auth.updateUser({ password })`, plus optional **TOTP 2FA** (`Settings -> Two-Factor Authentication`) via Supabase MFA (`aal1 -> aal2`).

1. Under **Authentication -> Sign In / Providers -> Email**, set **Email OTP Expiration** to **600 seconds (10 minutes)** for short-lived recovery codes.
2. Under **Authentication -> Multi-Factor Authentication**, ensure **TOTP (App Authenticator)** is enabled so users can enroll 2FA in `/settings`.
3. Go to **Authentication -> Email Templates -> Reset Password** and include `{{ .Token }}`:
   ```html
   <h2>Reset your QBridge password</h2>
   <p>Enter this 6-digit verification code on the QBridge Reset Password page (expires shortly):</p>
   <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">{{ .Token }}</p>
   <p>
     <a href="{{ .SiteURL }}/reset-password?email={{ .Email }}">Open Reset Password</a>
   </p>
   <p>If you did not request a password reset, you can safely ignore this email.</p>
   ```

### 4. Redirect URL Configuration
Go to **Authentication -> URL Configuration**:
- Set **Site URL** to your production HTTPS origin (or `http://localhost:5173` during local development).
- Add these **Redirect URLs** to the allowlist:
  - `http://localhost:5173/sign-in`
  - `http://localhost:5173/reset-password`
  - `https://your-production-domain.com/sign-in`
  - `https://your-production-domain.com/reset-password`

### 5. Running SQL Migrations & RLS Verification Tests
Migrations live under `supabase/migrations/`:
- [20261219000100_qbridge_core_schema.sql](supabase/migrations/20261219000100_qbridge_core_schema.sql) — `profiles`, `enrollments`, `lesson_progress`, `simulation_runs`, `projects`, `achievements`, `notifications`, unique constraints, indexes, `updated_at` triggers, and idempotent `handle_new_user()` signup trigger.
- [20261219000200_qbridge_rls_policies.sql](supabase/migrations/20261219000200_qbridge_rls_policies.sql) — Enables RLS on all user tables, revokes `anon` table access, and creates explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies for `to authenticated`.

Run via Supabase CLI:
```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```
Or paste the two migration files in numerical order into the Supabase **SQL Editor**.

To run the RLS & unique-constraint verification suite ([supabase/tests/rls_verification.sql](supabase/tests/rls_verification.sql)):
```bash
psql "$DATABASE_URL" -f supabase/tests/rls_verification.sql
```
*(The test script runs inside `BEGIN; ... ROLLBACK;` so it leaves zero test rows behind.)*

### 6. Testing Sign Up, Sign In & Password Reset Flows
1. **Sign Up (`/sign-up`):** Enter full name, valid email, strong 12+ character password (upper, lower, number, special), matching confirmation, and accept terms -> verifies `"Check your email to verify your QBridge account."`.
2. **Route Protection:** Visiting `/progress`, `/profile`, or `/settings` before verifying redirects to `/sign-in?redirectTo=...` (or displays the Email Verification Required gate if an unconfirmed session exists).
3. **Confirm & Sign In (`/sign-in`):** Click the confirmation link in your email, then sign in -> restores session, loads `public.profiles`, and redirects to `/progress`.
4. **Forgot & Reset Password (`/forgot-password` -> `/reset-password`):** Request OTP (60s cooldown enforced), enter email + 6-digit OTP + strong new password -> calls `verifyOtp(..., type: 'recovery')` then `updateUser({ password })`, invalidates recovery session, and redirects to `/sign-in`.
5. **Signed-Out Resilience:** Courses, lessons, mini circuits, challenges, and the Quantum Lab simulator remain fully usable while signed out; saving runs, projects, and lesson progress persists when signed in.

### 7. Production Security Checklist
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only in frontend `.env` (no `service_role`, DB password, or SMTP secrets).
- [ ] HTTPS enforced on Site URL and Redirect URLs.
- [ ] Email confirmation enabled before protected data access.
- [ ] Custom SMTP configured for production auth emails.
- [ ] Password strength (12+ chars) and Leaked Password Protection enabled.
- [ ] Cloudflare Turnstile / CAPTCHA enabled for Auth endpoints.
- [ ] RLS enabled on all `public` user tables (`20261219000200_qbridge_rls_policies.sql`) and verified via `supabase/tests/rls_verification.sql`.
