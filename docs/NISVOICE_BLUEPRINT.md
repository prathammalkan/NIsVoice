# NisVoice — Product & Engineering Blueprint

**Tagline:** *"Say it once. Stay organized."*  
**Package ID:** `com.nisvoice.app`  
**Architecture:** 100% Offline-First Local Engine (`IndexedDB` + Deterministic NLP Parser) · Next.js Static Export (`out/`) · Capacitor Native Shell (Android APK/AAB + 1-Step iOS Pipeline)

---

## 1. Why NisVoice Exists (What Paywalled Apps Lock Away)

Everyday tools split your life into painful silos and lock core features behind monthly paywalls:
1. **AI voice-dump apps** (AudioPen, Motion) charge **$10–$30/month** just to turn one messy spoken sentence into clean action items.
2. **Split trackers** (Splitwise) throttle free users with **daily expense caps and cooldown timers**.
3. **Subscription/trial trackers** (Rocket Money) charge monthly fees just to warn you before free trials auto-debit.
4. **Personal finance apps** force **8 taps and accounting forms** just to log `₹240 petrol`.

**NisVoice** combines all four into **one zero-paywall, zero-login, offline-first daily companion**: speak or type **one messy sentence in 2 seconds**, and the engine automatically splits it into structured **Money**, **People IOUs**, **Reminders / Trial Guards**, and **Vault Notes**.

---

## 2. The 4-Pillar Product Mixture

A single capture like:
> *"Paid 240 petrol via UPI, Aman owes me 800 dinner, Netflix 7 day trial ends Sunday, gate code 4491"*

routes offline in `< 5 ms` into four clean structures:

| Pillar | What It Captures | Daily Value |
| :--- | :--- | :--- |
| **1. Quick Money Flow** | Instant spends (`₹240 · Fuel · UPI`) & income/refunds | Zero accounting forms; instant daily & monthly pulse |
| **2. People & Split IOUs** | Net lent/borrowed balances + multi-way splits (`split 1200 dinner with Aman, Riya`) | Unlimited splits, zero cooldowns, 1-tap WhatsApp/UPI settle message |
| **3. Trial, Bill & Task Radar** | Tasks, free-trial exit alarms (`trial_exit`), bill dues (`bill_due`), warranties (`warranty_expiry`) | Native local alarms (`48h`, `12h`, `due`) so auto-debits & deadlines never surprise you |
| **4. Private Quick Vault** | PINs, gate codes, Wi-Fi passwords, gift ideas, health/work notes with `#tags` | Instant offline search without digging through WhatsApp |

---

## 3. Lean 4-Tab Information Architecture

No 28-page sidebar maze. Every screen serves one job in under 2 taps:

1. **Capture (Home):** Thumb-first voice mic button (`Hold or Tap to Speak`), smart quick chips, live split-preview cards (`Spend / IOU / Reminder / Vault`) with 1-tap **Undo Entire Drop**, and recent drops feed.
2. **Today:** Overdue & Today reminders, expiring free trials / warranties / bills, today's spends, and 1-tap completion.
3. **Money & People:** Daily vs. Monthly spend snapshot, clean category distribution, and consolidated **Who Owes Whom** net balances with 1-tap settle + WhatsApp share.
4. **Vault:** Instant offline full-text search across notes, tags, spends, and history + local JSON backup export/restore + optional free-tier Gemini AI key (off by default; 100% client-only).

---

## 4. Bottom-Up MNC Build Roadmap

1. **Step 1 (Level 0 — Core Domain & Offline Parser):** Product spec, TypeScript schema, deterministic multi-clause NLP parser (India `₹`/shorthand, split math, natural date/duration parsing, IOU direction, trial/warranty detection), ledger math, and Level 0 unit tests.
2. **Step 2 (Level 1 — Local Storage & Undo Engine):** IndexedDB + fallback persistent store, atomic `commitDrop()` / `undoDrop()` transactions, JSON export/import backup, and onboarding examples.
3. **Step 3 (Level 2 — Native Bridges):** Speech-to-Text voice recognition (Capacitor + Web Speech fallback), Local Notification alarm scheduling (`48h / 12h / due`), tactile Haptics, Share Sheet, and App Lifecycle integration.
4. **Step 4 (Level 3 — Sleek 4-Tab Mobile UI):** High-craft mobile-first UI with safe-area ergonomics, live mic waveform feedback, editable split-preview chips, and instant offline zero-login UX.
5. **Step 5 (Level 4 — Optional AI Boost & Full QA):** Optional client-only Gemini parser upgrade for long messy paragraphs + `next build` static export + `tsc` / `eslint` / unit / Playwright browser verification.
6. **Step 6 (Level 5 — Android APK/AAB & 1-Step iOS):** Rebrand Capacitor project to `NisVoice` (`com.nisvoice.app`), configure `RECORD_AUDIO` + notification permissions, generate assets, build & sign Android APK/AAB, and verify 1-step iOS pipeline.
