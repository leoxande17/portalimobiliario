import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getContext } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import FormImovel from "../FormImovel";
import { excluirImovel, removerFoto } from "../actions";
import BotaoConfirmar from "@/lib/BotaoConfirmar";
import { baseUrl } from "@/lib/site";
import { rotulo, statusLabel } from "@/lib/format";
import UploaderFotos from "./UploaderFotos";
import { opcoesEquipe } from "@/lib/equipe";

export const metadata: Metadata = { title: "Editar imóvel" };

export default async function Editar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const ctx = await getContext();
  const { supabase, tenant, user, pode } = ctx;
  // Imóveis publicados de colegas aparecem para todos no site, mas só abrem aqui para quem pode editá-los
  let consulta = supabase.from("properties").select("*, property_images(id,url,ordem)").eq("id", id).eq("tenant_id", tenant.id);
  if (!pode("imoveis_ver_todos")) consulta = consulta.eq("responsavel_id", user.id);
  const [{ data: imovel }, equipe] = await Promise.all([consulta.maybeSingle(), opcoesEquipe(ctx)]);
  if (!imovel) notFound();
  const fotos = [...(imovel.property_images ?? [])].sort((a: { ordem: number }, b: { ordem: number }) => a.ordem - b.ordem);
  const { data: dom } = await supabase.from("tenant_domains").select("domain").eq("tenant_id", tenant.id).eq("verificado", true).order("principal", { ascending: false }).limit(1).maybeSingle();
  const anuncio = dom && imovel.status === "publicado" ? `${baseUrl(dom.domain)}/imovel/${imovel.slug}` : null;

  return (
    <>
      <Link href="/admin" className="voltar">← Voltar aos imóveis</Link>
      <div className="titulo-tela" style={{ marginTop: 12 }}>
        <h1>{imovel.titulo} <span className={`selo selo-${imovel.status}`} style={{ verticalAlign: "middle" }}>{rotulo(statusLabel, imovel.status)}</span></h1>
        {anuncio && <a href={anuncio} target="_blank" rel="noopener noreferrer" className="btn btn-sec">Ver anúncio no site</a>}
      </div>
      {ok && <Aviso tipo="ok">Imóvel salvo.{imovel.status !== "publicado" && " Ele só aparece no site quando a situação for Publicado."}</Aviso>}
      {erro && <Aviso tipo="erro">{erro === "permissao" ? "Seu perfil não permite essa ação (por exemplo, publicar ou excluir). Fale com o administrador da imobiliária." : "Não foi possível salvar. Confira os valores informados (por exemplo, números muito grandes)."}</Aviso>}
      <FormImovel key={imovel.updated_at} imovel={imovel} equipe={equipe} podePublicar={pode("imoveis_publicar")} />

      <h2 style={{ marginTop: 40 }}>Fotos</h2>
      <UploaderFotos tenantId={tenant.id} propertyId={imovel.id} />
      {!fotos.length ? <p className="meta">Nenhuma foto enviada. A primeira foto vira a capa do anúncio.</p> : (
        <div className="grade">
          {fotos.map((f: { id: string; url: string }, i: number) => (
            <form key={f.id} action={removerFoto} className="foto-card">
              <input type="hidden" name="image_id" value={f.id} />
              <div className="foto" style={{ aspectRatio: "4/3", borderRadius: 6, overflow: "hidden" }}><img src={f.url} alt={`Foto ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
              {i === 0 && <span className="selo">Capa</span>}
              <button className="link-discreto" style={{ marginTop: 6 }}>Remover foto</button>
            </form>
          ))}
        </div>
      )}

      {pode("imoveis_excluir") && (
        <form action={excluirImovel} style={{ marginTop: 40, paddingTop: 20, borderTop: "1px solid var(--linha)" }}>
          <input type="hidden" name="id" value={imovel.id} />
          <BotaoConfirmar rotulo="Excluir este imóvel" />
          <p className="ajuda">A exclusão apaga o imóvel e as fotos e não pode ser desfeita. Para tirar do site sem apagar, mude a situação para Arquivado.</p>
        </form>
      )}
    </>
  );
}
