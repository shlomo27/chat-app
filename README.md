# ChatApp

A WhatsApp-style chat app built with Expo (React Native + TypeScript) and Supabase.

> **Status: MVP — Stage 1 of a multi-stage build.**

## What's in the MVP (Stage 1)

- Sign up / sign in with **email + password** _or_ **phone OTP** (no phone required)
- 1-on-1 chat with **realtime** message delivery
- **Anonymous send** toggle per message — the recipient sees "Anonymous" instead of the sender's name
- **Hebrew + English** with auto-detection (Hebrew if device locale is `he` or region is `IL`, otherwise English) and **RTL** support for Hebrew
- Mobile-first (iOS + Android via Expo); also runs on web

## Roadmap (next stages)

1. **Voice / video calls** — via LiveKit or Twilio.
2. **AI assistant** — Claude-powered chat for editing messages, answering questions, etc. (`@anthropic-ai/sdk` already in dependencies).
3. **Wallet & payments** — top up, send to another user, withdraw to card / digital wallet via Paddle.

## Project layout

```
app/                       # Expo Router (file-based navigation)
  _layout.tsx              # root: auth gate + providers
  (auth)/                  # sign-in / sign-up
  (app)/                   # authenticated screens
    chats.tsx              # conversation list
    new-chat.tsx           # find user by email/phone, start chat
    chat/[id].tsx          # 1-on-1 chat with realtime
src/
  i18n/                    # i18next + locale detection + RTL
    locales/{en,he}.json
  lib/
    supabase.ts            # Supabase client (AsyncStorage session)
    auth.tsx               # AuthProvider / useAuth
    chat.ts                # chat queries (conversations, messages)
    theme.ts               # colors, spacing, radii
supabase/
  schema.sql               # tables + RLS policies (run once in Supabase)
```

## Setup

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a free project.
2. Open **SQL Editor** → paste the contents of `supabase/schema.sql` → **Run**.
3. Open **Authentication → Providers**:
   - Enable **Email** (the default Email/Password flow is fine for the MVP).
   - Enable **Phone** if you want SMS OTP. You'll need to plug in a Twilio / MessageBird / Vonage account in Supabase's Phone settings.
4. Copy your **Project URL** and **anon public key** from **Settings → API**.

### 2. Configure local env

```bash
cp .env.example .env
# Fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
```

`ANTHROPIC_API_KEY` and `PADDLE_API_KEY` are placeholders for the next stages — leave them empty for now.

### 3. Install + run

```bash
npm install --legacy-peer-deps
npm run start          # opens Expo Dev Tools
# then press: i (iOS sim) / a (Android) / w (web)
```

> **Note:** `--legacy-peer-deps` is required because Expo SDK 51 pins React 18.2.0 while a transitive dep of `react-native-web` advertises a peer of `react@^18.3.1`. The runtime works fine on 18.2.0 — this is just npm being strict.

To run on a physical device install **Expo Go** from the App Store / Play Store and scan the QR code.

## How anonymous messages work

`messages.is_anonymous` is a boolean column. When `true`, the recipient's UI displays "Anonymous" as the sender label instead of the profile name. The `sender_id` is _still stored_ on the row (we need it for RLS and to let the sender see their own bubble). This is **soft anonymity** — appropriate for an MVP. True end-to-end / server-blind anonymity would require a different schema (e.g. nullable sender + signed tokens) and is on the roadmap.

## Notes / known limitations (MVP)

- No avatar uploads yet (placeholder initial-letter circle).
- No typing indicators / read receipts.
- No push notifications — Realtime only delivers while the app is open.
- Profile lookup is exact-match on email or phone (no fuzzy search / contacts sync).
