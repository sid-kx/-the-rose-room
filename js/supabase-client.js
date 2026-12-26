
'use strict';

// The Rose Room — Supabase client

window.roseSupabase = window.supabase.createClient(
    window.RoseConfig.supabaseUrl,
    window.RoseConfig.supabaseKey,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);

console.log('Rose Room Supabase client initialized.');
