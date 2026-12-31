"use server";
import { redirect } from "next/navigation";
import { exigirPlataforma } from "@/lib/admin";

export async function definirSenhaPlataforma(formData: FormData) {
  const { supabase } = await exigirPlataforma();
  const senha = String(formData.get("senha") ?? "");
  if (senha.length < 8) redirect("/admin/plataforma/conta?erro=curta");
  const { error } = await supabase.auth.updateUser({ password: senha });
  redirect(error ? "/admin/plataforma/conta?erro=falha" : "/admin/plataforma/conta?ok=1");
}
