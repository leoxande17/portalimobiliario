import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Acessar o painel", robots: { index: false } };

const TIPOS: EmailOtpType[] = ["invite", "recovery", "signup", "magiclink", "email_change", "email"];

// Valida o link só quando a pessoa toca em Continuar. Assim a pré-visualização de links do WhatsApp
// ou do e-mail, que abre o endereço sozinha, não gasta o link antes dela.
async function continuar(formData: FormData) {
  "use server";
  const token_hash = String(formData.get("token_hash") ?? "");
  const type = String(formData.get("type") ?? "") as EmailOtpType;
  if (!token_hash || !TIPOS.includes(type)) redirect("/admin/login?erro=convite");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash });
  if (error) redirect("/admin/login?erro=convite");
  const { data: plataforma } = await supabase.rpc("is_platform_admin");
  redirect(plataforma === true ? "/admin/plataforma/conta?definir=1" : "/admin/conta?definir=1");
}

export default async function Entrar({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash, type } = await searchParams;
  if (!token_hash || !type || !TIPOS.includes(type as EmailOtpType)) redirect("/admin/login?erro=convite");
  const convite = type === "invite";
  return (
    <main className="wrap" style={{ padding: "96px 20px", maxWidth: 560 }}>
      <h1 style={{ fontSize: "1.8rem", marginBottom: 8 }}>{convite ? "Bem-vindo ao Portal Imobiliário" : "Acessar o painel"}</h1>
      <p>{convite ? "Você foi convidado para o painel da sua imobiliária. Toque em Continuar para criar sua senha." : "Toque em Continuar para criar uma nova senha."}</p>
      <form action={continuar}>
        <input type="hidden" name="token_hash" value={token_hash} />
        <input type="hidden" name="type" value={type} />
        <BotaoEnviar enviando="Abrindo…">Continuar</BotaoEnviar>
      </form>
    </main>
  );
}
