# MusePad

Start typing or paste a draft. Review the suggestions, select a change to locate it, then accept or dismiss it. **Revised** previews the full result before you commit. **Copy** uses whichever view is open. **Undo** reverses review decisions and clearing until you type again or reload.

One plain-text draft is saved in this browser profile, including after sign-out. Clear it on shared computers. Keep your own backup. Existing Supabase books and chapters remain in the database, but this version has no library, rich text or cloud sync. Keep the previous version available if you need to export older work.

## Local use

Use Node 24. Run `npm ci`, `npm test`, then `npm run dev`. Open http://127.0.0.1:5173. Restart after source changes. The static build in `dist` uses relative paths for GitHub Pages and requires no package installation for browser checks.

Basic checks run immediately. After a short pause, or when you select **Check writing**, MusePad loads Harper 2.4.0 from unpkg and checks Australian English in the browser. The draft is not sent to a proofreading API. If the download fails, the status explains that only basic checks ran. The button also restores dismissed suggestions. Browser spellcheck remains available. They catch common mistakes and wordy phrases, and can miss context or flag deliberate usage. They never call the review service automatically.

## GitHub Pages

For direct branch publishing choose **Deploy from a branch**, the branch containing this editor and **/(root)**. The root index loads the files in web directly. No build, login or Supabase project is needed. This mode uses local checks only. GitHub Actions secrets are unavailable in a raw branch deployment.

For AI review use the built dist artifact and the GitHub Actions publishing source after configuring the backend below.

## Optional AI review

1. On the linked Supabase project, apply the pending SQL migrations in order with `supabase db push`. The quota migration can also be run alone in the SQL editor on an existing project. It allows ten reviews per user and fifty overall per minute.
2. Set PERPLEXITY_API_KEY in Edge Function secrets and run `supabase functions deploy review-writing`. Keep the service role and provider keys out of the web build.
3. Copy .env.example to .env for local builds. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY locally or as the existing GitHub Actions secrets for Pages. Without both values the app stays local. The Pages workflow only deploys the frontend on main.
4. Use an existing Supabase email/password account or provision one in Supabase Auth. The app keeps the token in memory. After signing in choose **Review with AI** again. A review sends up to 12,000 characters through Supabase to Perplexity Sonar and can incur provider charges.

The editor asks for minimal changes to grammar, spelling, punctuation, clarity, word choice, repetition, structure and filler while preserving voice, meaning and uncertainty. It assembles the revision from explained changes and shows a tone assessment. Review the suggestions before accepting them. Ambiguous or overlapping AI edits invalidate the response. Editing cancels pending results.

The old analyze-writing and sync-chapter-context functions are no longer called. Removing their source does not retire deployed endpoints. Retire them separately once older clients no longer need them.
