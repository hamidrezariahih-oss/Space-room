# SPACE ROOM

A bilingual Persian/English video-conferencing web application.

## Stack
- Static frontend hosted on Netlify
- Netlify Functions for trusted server operations
- Supabase Auth, Postgres, Realtime and Storage
- LiveKit Cloud for WebRTC media

## Requirements
Node.js 20+, a Supabase project, and a LiveKit Cloud project.

## Local development
```bash
npm install
npm run dev
```

## Netlify environment variables
Set these in **Site configuration → Environment variables** (never commit secrets):
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (the Supabase publishable key is accepted here)
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

## Deploy
Connect this repository to Netlify. Build command: `npm run build`; publish directory: `dist`; functions directory: `netlify/functions`.

## Security
The browser must never receive the Supabase service-role key or LiveKit API secret. LiveKit tokens are issued only by the server after checking the authenticated user, membership approval and global capacity.

## Initial implementation status
This repository contains the application foundation and deployment configuration. Apply the SQL migration in `supabase/migrations` before enabling real accounts and rooms. Configure all environment variables before deploying functions.
