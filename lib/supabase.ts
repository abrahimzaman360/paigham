import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = 'https://lmvsnhphunlknwnmmrbo.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxtdnNuaHBodW5sa253bm1tcmJvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5NjQ5NTAsImV4cCI6MjA3NzU0MDk1MH0._w-rtNfCdHcKipU-sVSoQatPFQhDKGkyqPKeAH3qni8';

export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
