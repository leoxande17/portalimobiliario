import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieItem = { name: string; value: string; options: CookieOptions };
import { cookies } from "next/headers";

// Cliente com a sessão do usuário logado (painel). As políticas RLS valem para ele.
export async function createClient() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list: CookieItem[]) => {
          try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* chamado de Server Component; o middleware renova */ }
        },
      },
    }
  );
}
