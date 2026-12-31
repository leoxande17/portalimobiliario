import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { getTenantByHost } from "@/lib/tenant";
import { brl, custosTexto, finalidadeLabel, qtd, tipoLabel } from "@/lib/format";
import { comodidadeLabel, limparComodidades } from "@/lib/comodidades";

type SP = Record<string, string | string[] | undefined>;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Listagem({ params, searchParams }: { params: Promise<{ host: string }>; searchParams: Promise<SP> }) {
  const tenant = await getTenantByHost((await params).host);
  if (!tenant) notFound();
  const sp = await searchParams;
  const f = { finalidade: um(sp.finalidade), tipo: um(sp.tipo), quartos: um(sp.quartos), bairro: um(sp.bairro), max: um(sp.max) };
  const marcadas = limparComodidades([sp.comodidade ?? []].flat());

  let q = supabase
    .from("properties")
    .select("id,slug,titulo,finalidade,tipo,preco,condominio,iptu,iptu_periodo,quartos,vagas,area_m2,bairro,cidade,property_images(url,ordem)", { count: "exact" })
    .eq("tenant_id", tenant.id).eq("status", "publicado")
    .order("created_at", { ascending: false }).limit(24);
  if (f.finalidade) q = q.eq("finalidade", f.finalidade);
  if (f.tipo) q = q.eq("tipo", f.tipo);
  if (f.quartos) q = q.gte("quartos", Number(f.quartos));
  if (f.bairro) q = q.ilike("bairro", `%${f.bairro}%`);
  if (f.max) q = q.lte("preco", Number(f.max));
  if (marcadas.length) q = q.contains("comodidades", marcadas);
  // O filtro de comodidades só oferece o que algum imóvel publicado desta imobiliária tem
  const [{ data: imoveis, count }, { data: usadas }] = await Promise.all([
    q,
    supabase.from("properties").select("comodidades").eq("tenant_id", tenant.id).eq("status", "publicado").neq("comodidades", "{}").limit(1000),
  ]);
  const disponiveis = limparComodidades([...(usadas ?? []).flatMap((u) => u.comodidades ?? []), ...marcadas]);
  const filtrando = Object.values(f).some(Boolean) || marcadas.length > 0;
  const total = count ?? imoveis?.length ?? 0;

  return (
    <>
      <form className="filtros" method="get" key={JSON.stringify(sp)} role="search" aria-label="Buscar imóveis">
        <label><span className="oculto">Finalidade</span>
          <select name="finalidade" defaultValue={f.finalidade ?? ""}>
            <option value="">Comprar ou alugar</option>
            <option value="venda">Comprar</option>
            <option value="locacao">Alugar</option>
          </select>
        </label>
        <label><span className="oculto">Tipo de imóvel</span>
          <select name="tipo" defaultValue={f.tipo ?? ""}>
            <option value="">Todos os tipos</option>
            {Object.entries(tipoLabel).map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
          </select>
        </label>
        <label><span className="oculto">Bairro</span><input name="bairro" placeholder="Bairro" defaultValue={f.bairro} /></label>
        <label><span className="oculto">Quartos (mínimo)</span><input name="quartos" type="number" min={1} inputMode="numeric" placeholder="Quartos (mín.)" defaultValue={f.quartos} /></label>
        <label><span className="oculto">Preço máximo em reais</span><input name="max" type="number" min={0} inputMode="numeric" placeholder="Preço máximo (R$)" defaultValue={f.max} /></label>
        {disponiveis.length > 0 && (
          <details className="filtro-comodidades" open={marcadas.length > 0}>
            <summary>Comodidades{marcadas.length > 0 && ` (${marcadas.length})`}</summary>
            <div className="opcoes">
              {disponiveis.map((k) => (
                <label key={k} className="opcao">
                  <input type="checkbox" name="comodidade" value={k} defaultChecked={marcadas.includes(k)} /> {comodidadeLabel[k]}
                </label>
              ))}
            </div>
          </details>
        )}
        <button className="btn">Buscar</button>
      </form>

      <div className="resumo" aria-live="polite">
        <span>{total === 0 ? "Nenhum imóvel encontrado" : total === 1 ? "1 imóvel encontrado" : `${total} imóveis encontrados`}</span>
        {filtrando && <Link href="/">Limpar filtros</Link>}
      </div>

      {!imoveis?.length ? (
        <p className="meta" style={{ paddingBottom: 48 }}>
          {filtrando ? "Tente ampliar a busca ou limpar os filtros." : "Ainda não há imóveis publicados. Volte em breve."}
        </p>
      ) : (
        <div className="grade">
          {imoveis.map((i) => {
            const foto = [...(i.property_images ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.url;
            const detalhes = [qtd(i.quartos, "quarto", "quartos"), qtd(i.vagas, "vaga", "vagas"), i.area_m2 ? `${i.area_m2} m²` : ""].filter(Boolean).join(" · ");
            const custos = custosTexto(i, true);
            return (
              <Link key={i.id} href={`/imovel/${i.slug}`} className="item">
                <div className="foto">
                  {foto ? <img src={foto} alt="" loading="lazy" /> : <div className="sem-foto">Sem foto</div>}
                  <span className="selo">{i.finalidade === "locacao" ? "Aluguel" : finalidadeLabel.venda}</span>
                </div>
                <h3>{i.titulo}</h3>
                <div className="preco">{brl(i.preco)}{i.finalidade === "locacao" && "/mês"}</div>
                <div className="meta">{[tipoLabel[i.tipo as keyof typeof tipoLabel], [i.bairro, i.cidade].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</div>
                {custos && <div className="meta">{custos}</div>}
                {detalhes && <div className="meta">{detalhes}</div>}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
