import { createClient } from '@supabase/supabase-js';

// Reemplaza 'TU_ANON_KEY' con la clave pública de tu proyecto Supabase
const supabaseUrl = 'https://koijeohwfsfgfghxoucp.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtvaWplb2h3ZnNmZ2ZnaHhvdWNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNTkxODgsImV4cCI6MjA5NzczNTE4OH0.qeNCbvhoX7U_SkY9OLluDSpNlL-0V3nnf8OUYgDDank'; 

export const supabase = createClient(supabaseUrl, supabaseAnonKey);