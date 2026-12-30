import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const TIPOS: EmailOtpType[] = ["invite", "recovery", "signup", "magiclink", "email_change", "email"];

// Destino dos links de e-mail: convite (token_hash) e redefinição de senha (token_hash ou code, conforme o template)
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const token_hash = sp.get("token_hash");
  const type = sp.get("type") as EmailOtpType | null;
  const code = sp.get("code");
  const supabase = await createClient();
  let ok = false;
  if (token_hash && type && TIPOS.includes(type)) ok = !(await supabase.auth.verifyOtp({ type, token_hash })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(ok ? "/admin/conta?definir=1" : "/admin/login?erro=convite", req.url));
}
