# Smart Bookmark App

A simple bookmark manager built with Next.js (App Router), Supabase (Auth, Database, Realtime), and Tailwind CSS.

## Features

- Google OAuth sign-in (no email/password)
- Add bookmarks (URL + title)
- Bookmarks are private per user (RLS enforced)
- Real-time updates across tabs via Supabase Realtime
- Delete your own bookmarks

## Setup

### 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Go to **SQL Editor** and run the contents of `supabase-schema.sql` to create the `bookmarks` table with RLS policies and enable Realtime.

### 2. Configure Google OAuth

1. In Supabase Dashboard, go to **Authentication** → **Providers** → **Google**.
2. Enable it and add your Google OAuth Client ID and Secret.
3. Create OAuth credentials at [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`

### 3. Set Environment Variables

Copy `.env.local` and fill in your Supabase credentials:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

You can find these in your Supabase project settings under **API**.

### 4. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Deploy to Vercel

1. Push this repo to GitHub.
2. Import it on [vercel.com](https://vercel.com).
3. Add the same environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) in Vercel project settings.
4. Update the Google OAuth redirect URI to include your Vercel domain as well.

## Problems Encountered and Solutions

1. **Supabase Realtime not receiving events**: Realtime requires explicitly adding the table to the `supabase_realtime` publication. Solved by running `ALTER PUBLICATION supabase_realtime ADD TABLE public.bookmarks;` in the SQL editor.

2. **Auth session not persisting on page refresh**: The Supabase SSR package (`@supabase/ssr`) requires middleware to refresh the auth token on every request. Solved by creating `src/middleware.ts` that intercepts all routes and refreshes the session cookie.

3. **RLS blocking inserts**: The `user_id` column needs a default value of `auth.uid()` so that Supabase automatically fills in the user's ID on insert without requiring the client to send it (which RLS would block). Solved by setting `default auth.uid()` on the `user_id` column.

4. **Duplicate items appearing in real-time list**: When a user adds a bookmark, both the optimistic local update and the Realtime INSERT event could add the same item. Solved by de-duplicating in the Realtime handler using the bookmark ID.

## Tech Stack

- **Next.js 16** (App Router)
- **Supabase** (Auth, PostgreSQL, Realtime)
- **Tailwind CSS v4**
- **TypeScript**
