"use server";
import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getContext } from "@/lib/admin";

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);

export async function salvarImovel(formData: FormData) {
  const { supabase, tenant } = await getContext();
  const id = String(formData.get("id") ?? "");
  const str = (k: string) => String(formData.get(k) ?? "").trim() || null;
  const num = (k: string) => { const v = String(formData.get(k) ?? "").replace(",", "."); return v === "" ? null : Number(v); };

  const dados = {
    titulo: str("titulo") ?? "Sem título",
    descricao: str("descricao"),
    finalidade: str("finalidade"), tipo: str("tipo"), status: str("status"),
    preco: num("preco") ?? 0, condominio: num("condominio"), iptu: num("iptu"),
    quartos: num("quartos"), banheiros: num("banheiros"), vagas: num("vagas"), area_m2: num("area_m2"),
    cep: str("cep"), endereco: str("endereco"), bairro: str("bairro"), cidade: str("cidade"),
    uf: str("uf")?.toUpperCase().slice(0, 2) ?? null,
    updated_at: new Date().toISOString(),
  };

  let propId = id;
  if (id) {
    const { error } = await supabase.from("properties").update(dados).eq("id", id).eq("tenant_id", tenant.id);
    if (error) redirect(`/admin/imoveis/${id}?erro=salvar`);
  } else {
    const slug = `${slugify(dados.titulo)}-${randomUUID().slice(0, 4)}`;
    const { data } = await supabase.from("properties").insert({ ...dados, tenant_id: tenant.id, slug }).select("id").single();
    if (!data) redirect("/admin/imoveis/novo?erro=salvar");
    propId = data.id;
  }
  revalidatePath("/admin");
  redirect(`/admin/imoveis/${propId}?ok=1`);
}

// Chamada pelo navegador depois do upload direto para o Storage
export async function registrarFotos(propertyId: string, fotos: { path: string; url: string }[]) {
  const { supabase, tenant } = await getContext();
  const { data: imovel } = await supabase.from("properties").select("id").eq("id", propertyId).eq("tenant_id", tenant.id).maybeSingle();
  if (!imovel) return;
  // Só aceita arquivos na pasta deste imóvel, com nome gerado pelo próprio painel,
  // e calcula o endereço público aqui no servidor (não confia no navegador)
  const prefixo = `${tenant.id}/${propertyId}/`;
  const nomeValido = /^[0-9a-f-]{36}\.(webp|jpe?g|png)$/i;
  const validas = fotos
    .filter((f) => typeof f?.path === "string" && f.path.startsWith(prefixo) && nomeValido.test(f.path.slice(prefixo.length)))
    .slice(0, 30)
    .map((f) => ({ path: f.path, url: supabase.storage.from("imoveis").getPublicUrl(f.path).data.publicUrl }));
  const { count } = await supabase.from("property_images").select("id", { count: "exact", head: true }).eq("property_id", propertyId);
  let ordem = count ?? 0;
  if (validas.length) {
    await supabase.from("property_images").insert(
      validas.map((f) => ({ property_id: propertyId, tenant_id: tenant.id, url: f.url, storage_path: f.path, ordem: ordem++ }))
    );
  }
  revalidatePath(`/admin/imoveis/${propertyId}`);
}

export async function removerFoto(formData: FormData) {
  const { supabase, tenant } = await getContext();
  const imgId = String(formData.get("image_id"));
  const { data: img } = await supabase.from("property_images").select("storage_path,property_id").eq("id", imgId).eq("tenant_id", tenant.id).single();
  if (!img) return;
  if (img.storage_path) await supabase.storage.from("imoveis").remove([img.storage_path]);
  await supabase.from("property_images").delete().eq("id", imgId).eq("tenant_id", tenant.id);
  revalidatePath(`/admin/imoveis/${img.property_id}`);
}

export async function excluirImovel(formData: FormData) {
  const { supabase, tenant } = await getContext();
  const id = String(formData.get("id"));
  const { data: imgs } = await supabase.from("property_images").select("storage_path").eq("property_id", id).eq("tenant_id", tenant.id);
  const paths = (imgs ?? []).map((i) => i.storage_path).filter(Boolean) as string[];
  if (paths.length) await supabase.storage.from("imoveis").remove(paths);
  await supabase.from("properties").delete().eq("id", id).eq("tenant_id", tenant.id);
  revalidatePath("/admin");
  redirect("/admin?ok=excluido");
}
