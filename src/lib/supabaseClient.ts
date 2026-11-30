import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

// Anon key memang publik (dikirim ke browser). Data dilindungi RLS khusus
// pemilik, bukan oleh kerahasiaan kunci ini.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://grxqecmplrbgjhhxzmaz.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdyeHFlY21wbHJiZ2poaHh6bWF6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwOTYxNTcsImV4cCI6MjEwODY3MjE1N30.dgvYZGgYGwl3HFWcsqtbGzwZwow_kfgPlvZx9HB8QCk';

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);
