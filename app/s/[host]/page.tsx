import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { getTenantByHost } from "@/lib/tenant";
import { brl } from "@/lib/format";

type SP = Record<string, string | undefined>;

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Listagem({ params, searchParams }: { params: Promise<{ host: string }>; searchParams: Promise<SP> }) {
  const tenant = await getTenantByHost((await params).host);
  if (!tenant) notFound();
  const f = await searchParams;

  let q = supabase
    .from("properties")
    .select("id,slug,titulo,finalidade,tipo,preco,quartos,vagas,area_m2,bairro,cidade,property_images(url,ordem)")
    .eq("tenant_id", tenant.id).eq("status", "publicado")
    .order("created_at", { ascending: false }).limit(24);
  if (f.finalidade) q = q.eq("finalidade", f.finalidade);
  if (f.tipo) q = q.eq("tipo", f.tipo);
  if (f.quartos) q = q.gte("quartos", Number(f.quartos));
  if (f.bairro) q = q.ilike("bairro", `%${f.bairro}%`);
  if (f.max) q = q.lte("preco", Number(f.max));
  const { data: imoveis } = await q;

  return (
    <>
      <form className="filtros" method="get" key={JSON.stringify(f)}>
        <select name="finalidade" defaultValue={f.finalidade ?? ""}>
          <option value="">Venda e locação</option>
          <option value="venda">Venda</option>
          <option value="locacao">Locação</option>
        </select>
        <select name="tipo" defaultValue={f.tipo ?? ""}>
          <option value="">Todos os tipos</option>
          {["apartamento", "casa", "terreno", "comercial", "rural"].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input name="bairro" placeholder="Bairro" defaultValue={f.bairro} />
        <input name="quartos" type="number" min={1} placeholder="Quartos (mín.)" defaultValue={f.quartos} />
        <input name="max" type="number" min={0} placeholder="Preço máximo" defaultValue={f.max} />
        <button className="btn">Buscar</button>
      </form>

      {!imoveis?.length ? <p className="meta">Nenhum imóvel encontrado. Tente ampliar os filtros.</p> : (
        <div className="grade">
          {imoveis.map((i) => {
            const foto = [...(i.property_images ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.url;
            return (
              <Link key={i.id} href={`/imovel/${i.slug}`} className="item">
                <div className="foto">{foto && <img src={foto} alt="" loading="lazy" />}</div>
                <h3>{i.titulo}</h3>
                <div className="preco">{brl(i.preco)}{i.finalidade === "locacao" && "/mês"}</div>
                <div className="meta">{[i.bairro, i.cidade].filter(Boolean).join(", ")}</div>
                <div className="meta">{[i.quartos && `${i.quartos} quartos`, i.vagas && `${i.vagas} vagas`, i.area_m2 && `${i.area_m2} m²`].filter(Boolean).join(" · ")}</div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
