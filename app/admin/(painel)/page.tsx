import Link from "next/link";
import type { Metadata } from "next";
import { getContext } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import { brl, finalidadeLabel, rotulo, statusLabel } from "@/lib/format";
import { baseUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Imóveis" };

export default async function Imoveis({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const { erro, ok } = await searchParams;
  const { supabase, tenant } = await getContext();
  const [{ data: imoveis }, { data: dom }] = await Promise.all([
    supabase.from("properties").select("id,slug,titulo,finalidade,tipo,status,preco,bairro,cidade,property_images(url,ordem)")
      .eq("tenant_id", tenant.id).order("created_at", { ascending: false }),
    supabase.from("tenant_domains").select("domain").eq("tenant_id", tenant.id).eq("verificado", true).order("principal", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const site = dom ? baseUrl(dom.domain) : null;

  return (
    <>
      {erro === "permissao" && <Aviso tipo="erro">Você não tem permissão para acessar essa tela. Fale com o administrador da imobiliária.</Aviso>}
      {ok === "excluido" && <Aviso tipo="ok">Imóvel excluído.</Aviso>}
      <div className="titulo-tela">
        <h1>Imóveis</h1>
        <span style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {site && <a href={site} target="_blank" rel="noopener noreferrer" className="btn btn-sec">Ver meu site</a>}
          <Link href="/admin/imoveis/novo" className="btn">Cadastrar imóvel</Link>
        </span>
      </div>
      {!imoveis?.length ? (
        <p className="meta">Nenhum imóvel cadastrado ainda. Clique em <b>Cadastrar imóvel</b> para começar; depois de salvar, você adiciona as fotos.</p>
      ) : (
        <table className="tabela cartoes">
          <thead><tr><th><span className="oculto">Foto</span></th><th>Título</th><th>Finalidade</th><th>Preço</th><th>Local</th><th>Situação</th></tr></thead>
          <tbody>
            {imoveis.map((i) => {
              const capa = [...(i.property_images ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.url;
              return (
                <tr key={i.id}>
                  <td className="sem-rotulo">{capa ? <img className="miniatura" src={capa} alt="" /> : <span className="miniatura" aria-hidden="true" />}</td>
                  <td>
                    <Link href={`/admin/imoveis/${i.id}`}><b>{i.titulo}</b></Link>
                    {site && i.status === "publicado" && <><br /><a className="meta" href={`${site}/imovel/${i.slug}`} target="_blank" rel="noopener noreferrer">Ver anúncio</a></>}
                  </td>
                  <td data-rotulo="Finalidade">{rotulo(finalidadeLabel, i.finalidade)}</td>
                  <td data-rotulo="Preço">{brl(i.preco)}{i.finalidade === "locacao" && "/mês"}</td>
                  <td data-rotulo="Local">{[i.bairro, i.cidade].filter(Boolean).join(", ") || "—"}</td>
                  <td><span className={`selo selo-${i.status}`}>{rotulo(statusLabel, i.status)}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
