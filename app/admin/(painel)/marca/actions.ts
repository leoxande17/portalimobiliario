"use server";
import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin";

export async function salvarMarca(formData: FormData) {
  const { supabase, tenant } = await exigirAdmin();
  const texto = (k: string) => String(formData.get(k) ?? "").trim();
  const cor = texto("cor_primaria");
  let fone = texto("whatsapp").replace(/\D/g, "");
  if (fone.length === 10 || fone.length === 11) fone = `55${fone}`; // DDD + número: acrescenta o Brasil

  const campos: Record<string, string | null> = {
    nome: texto("nome") || tenant.nome,
    cor_primaria: /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : "#1f4e3d",
    whatsapp: fone || null,
    email_contato: texto("email_contato") || null,
  };

  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    // Só PNG, JPG ou WebP (SVG pode carregar script). A extensão vem do tipo, não do nome do arquivo.
    const tipos: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
    const ext = tipos[logo.type];
    if (logo.size > 2 * 1024 * 1024 || !ext) redirect("/admin/marca?erro=logo");
    const path = `${tenant.id}/marca/${randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("imoveis").upload(path, logo, { contentType: logo.type });
    if (error) redirect("/admin/marca?erro=logo");
    campos.logo_url = supabase.storage.from("imoveis").getPublicUrl(path).data.publicUrl;
  } else if (formData.get("remover_logo")) {
    campos.logo_url = null;
  }

  await supabase.from("tenants").update(campos).eq("id", tenant.id);
  revalidatePath("/admin/marca");
  redirect("/admin/marca?ok=1");
}
