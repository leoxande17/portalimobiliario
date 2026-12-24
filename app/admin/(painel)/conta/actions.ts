"use server";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/admin";

export async function definirSenha(formData: FormData) {
  const { supabase } = await getContext();
  const senha = String(formData.get("senha") ?? "");
  if (senha.length < 8) redirect("/admin/conta?erro=curta");
  const { error } = await supabase.auth.updateUser({ password: senha });
  redirect(error ? "/admin/conta?erro=falha" : "/admin/conta?ok=1");
}
