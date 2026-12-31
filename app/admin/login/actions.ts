"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_IMOBILIARIA } from "@/lib/admin";
import { origemPlataforma } from "@/lib/plataforma";

export async function entrar(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("senha") ?? ""),
  });
  if (error) redirect("/admin/login?erro=credenciais");
  (await cookies()).delete(COOKIE_IMOBILIARIA);
  redirect("/admin");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(COOKIE_IMOBILIARIA);
  redirect("/admin/login?saiu=1");
}

// Sempre responde a mesma coisa, para não revelar quais e-mails têm conta
export async function recuperarSenha(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (/^\S+@\S+\.\S+$/.test(email)) {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origemPlataforma()}/auth/confirm` });
  }
  redirect("/admin/recuperar?enviado=1");
}
