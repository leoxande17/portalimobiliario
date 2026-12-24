import { createClient } from "@supabase/supabase-js";

// Cliente público (anon). O acesso é limitado pelas políticas RLS.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false } }
);
