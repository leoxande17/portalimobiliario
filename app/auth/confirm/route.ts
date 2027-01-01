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
  // Links com token_hash passam por /auth/entrar, que só valida quando a pessoa toca em Continuar
  if (token_hash && type && TIPOS.includes(type)) {
    return NextResponse.redirect(new URL(`/auth/entrar?${new URLSearchParams({ token_hash, type })}`, req.url));
  }
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  if (!ok) return NextResponse.redirect(new URL("/admin/login?erro=convite", req.url));
  // O organizador da plataforma define a senha na área dele (o painel das imobiliárias o leva para lá)
  const { data: plataforma } = await supabase.rpc("is_platform_admin");
  return NextResponse.redirect(new URL(plataforma === true ? "/admin/plataforma/conta?definir=1" : "/admin/conta?definir=1", req.url));
}
