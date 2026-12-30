import { notFound } from "next/navigation";
import { getContext } from "@/lib/admin";
import FormImovel from "../FormImovel";
import { excluirImovel, removerFoto } from "../actions";
import BotaoConfirmar from "@/lib/BotaoConfirmar";
import UploaderFotos from "./UploaderFotos";

export default async function Editar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const { supabase, tenant } = await getContext();
  const { data: imovel } = await supabase.from("properties").select("*, property_images(id,url,ordem)").eq("id", id).eq("tenant_id", tenant.id).maybeSingle();
  if (!imovel) notFound();
  const fotos = [...(imovel.property_images ?? [])].sort((a: { ordem: number }, b: { ordem: number }) => a.ordem - b.ordem);

  return (
    <>
      <h1 style={{ margin: "28px 0" }}>Editar imóvel</h1>
      {ok && <p role="status">Imóvel salvo.</p>}
      {erro && <p role="alert" style={{ color: "#a32" }}>Não foi possível salvar. Confira os valores informados.</p>}
      <FormImovel key={imovel.updated_at} imovel={imovel} />

      <h2 style={{ marginTop: 40 }}>Fotos</h2>
      <UploaderFotos tenantId={tenant.id} propertyId={imovel.id} />
      {!fotos.length ? <p className="meta">Nenhuma foto enviada. A primeira foto é a capa.</p> : (
        <div className="grade">
          {fotos.map((f: { id: string; url: string }) => (
            <form key={f.id} action={removerFoto}>
              <input type="hidden" name="image_id" value={f.id} />
              <div className="foto" style={{ aspectRatio: "4/3", borderRadius: 6, overflow: "hidden" }}><img src={f.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
              <button className="meta" style={{ background: "none", border: 0, cursor: "pointer" }}>Remover foto</button>
            </form>
          ))}
        </div>
      )}

      <form action={excluirImovel} style={{ marginTop: 40 }}>
        <input type="hidden" name="id" value={imovel.id} />
        <BotaoConfirmar rotulo="Excluir este imóvel" />
      </form>
    </>
  );
}
