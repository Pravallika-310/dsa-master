/* ==========================================================================
   SUPABASE CLIENT
   Fill in your project's URL + anon (public) key below — find them in
   Supabase Dashboard → Project Settings → API. The anon key is safe to
   expose in client-side code; access is enforced by Row Level Security
   (see supabase/schema.sql), not by keeping this key secret.
   ========================================================================== */
'use strict';

const SUPABASE_URL = 'https://lmogprqeoznvrtgyygpi.supabase.co'; // e.g. https://xxxxxxxxxxxx.supabase.co
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxtb2dwcnFlb3pudnJ0Z3l5Z3BpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ0OTI4OTksImV4cCI6MjEwMDA2ODg5OX0.s3VTB-dCGcQ8T40aG2l-7ubDjUfh_qrkf5bvZrP8e6w';

if (typeof window.supabase === 'undefined') {
  console.error(
    'Supabase JS SDK not found. Make sure the CDN script tag is included ' +
    'in index.html before supabase-client.js.'
  );
}

if (SUPABASE_URL.includes('YOUR_SUPABASE') || SUPABASE_ANON_KEY.includes('YOUR_SUPABASE')) {
  console.warn(
    '⚠️ Supabase is not configured yet. Open supabase-client.js and set ' +
    'SUPABASE_URL / SUPABASE_ANON_KEY to your project credentials.'
  );
}

// Exposed globally as `sb` — used by both auth.js and script.js.
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

window.sb = sb;
