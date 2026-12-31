"use server";
import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getContext } from "@/lib/admin";
import { limparComodidades } from "@/lib/comodidades";

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);

export async function salvarImovel(formData: FormData) {
  const { supabase, tenant, user, pode } = await getContext();
  const id = String(formData.get("id") ?? "");
  const str = (k: string) => String(formData.get(k) ?? "").trim() || null;
  const num = (k: string) => { const v = String(formData.get(k) ?? "").replace(",", "."); return v === "" ? null : Number(v); };

  const dados: Record<string, unknown> = {
    titulo: str("titulo") ?? "Sem título",
    descricao: str("descricao"),
    finalidade: str("finalidade"), tipo: str("tipo"), status: str("status"),
    preco: num("preco") ?? 0, condominio: num("condominio"), iptu: num("iptu"),
    iptu_periodo: str("iptu_periodo") === "mensal" ? "mensal" : "anual",
    comodidades: limparComodidades(formData.getAll("comodidades")),
    quartos: num("quartos"), banheiros: num("banheiros"), vagas: num("vagas"), area_m2: num("area_m2"),
    cep: str("cep"), endereco: str("endereco"), bairro: str("bairro"), cidade: str("cidade"),
    uf: str("uf")?.toUpperCase().slice(0, 2) ?? null,
    updated_at: new Date().toISOString(),
  };
  // Quem pode atribuir escolhe o corretor responsável; os demais ficam responsáveis pelo que cadastram.
  // O banco confere as duas coisas (política e gatilho da migração 0008).
  if (pode("imoveis_atribuir") && formData.has("responsavel_id")) dados.responsavel_id = str("responsavel_id");
  else if (!id) dados.responsavel_id = user.id;

  const falha = (code: string | undefined, url: string): never =>
    redirect(`${url}?erro=${code === "42501" ? "permissao" : "salvar"}`);

  let propId = id;
  if (id) {
    const { data, error } = await supabase.from("properties").update(dados).eq("id", id).eq("tenant_id", tenant.id).select("id");
    if (error) falha(error.code, `/admin/imoveis/${id}`);
    if (!data?.length) redirect("/admin?erro=permissao");
  } else {
    const slug = `${slugify(String(dados.titulo))}-${randomUUID().slice(0, 4)}`;
    const { data, error } = await supabase.from("properties").insert({ ...dados, tenant_id: tenant.id, slug }).select("id").single();
    if (error || !data) falha(error?.code, "/admin/imoveis/novo");
    propId = data!.id;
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
  // As novas vão para o fim; usa a maior posição (não a contagem), que pode ter buracos depois de remover fotos
  const { data: ultima } = await supabase.from("property_images").select("ordem").eq("property_id", propertyId).order("ordem", { ascending: false }).limit(1).maybeSingle();
  let ordem = (ultima?.ordem ?? -1) + 1;
  if (validas.length) {
    await supabase.from("property_images").insert(
      validas.map((f) => ({ property_id: propertyId, tenant_id: tenant.id, url: f.url, storage_path: f.path, ordem: ordem++ }))
    );
  }
  revalidatePath(`/admin/imoveis/${propertyId}`);
}

// Chamada pelo painel ao reordenar as fotos ou escolher a capa (a primeira da lista é a capa)
export async function ordenarFotos(propertyId: string, ids: string[]): Promise<{ ok: true } | { ok: false; erro: "permissao" | "mudou" | "falha" }> {
  const { supabase, tenant } = await getContext();
  if (typeof propertyId !== "string" || !Array.isArray(ids) || ids.length > 200 || ids.some((i) => typeof i !== "string")) return { ok: false, erro: "falha" };
  const { data: imovel } = await supabase.from("properties").select("id,slug").eq("id", propertyId).eq("tenant_id", tenant.id).maybeSingle();
  if (!imovel) return { ok: false, erro: "permissao" };
  const { error } = await supabase.rpc("reordenar_fotos", { pid: propertyId, ids });
  if (error) return { ok: false, erro: error.code === "42501" ? "permissao" : error.code === "22023" ? "mudou" : "falha" };
  revalidatePath(`/admin/imoveis/${propertyId}`);
  revalidatePath("/admin");
  return { ok: true };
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
  const { supabase, tenant, pode } = await getContext();
  const id = String(formData.get("id"));
  const { data: editavel } = await supabase.rpc("pode_editar_imovel", { pid: id });
  if (!pode("imoveis_excluir") || editavel !== true) redirect(`/admin/imoveis/${id}?erro=permissao`);
  // Os arquivos saem antes do registro: depois que o imóvel some, o banco não deixa mais apagar as fotos dele
  const { data: imgs } = await supabase.from("property_images").select("storage_path").eq("property_id", id).eq("tenant_id", tenant.id);
  const paths = (imgs ?? []).map((i) => i.storage_path).filter(Boolean) as string[];
  if (paths.length) await supabase.storage.from("imoveis").remove(paths);
  const { data: apagado } = await supabase.from("properties").delete().eq("id", id).eq("tenant_id", tenant.id).select("id");
  if (!apagado?.length) redirect(`/admin/imoveis/${id}?erro=permissao`);
  revalidatePath("/admin");
  redirect("/admin?ok=excluido");
}
