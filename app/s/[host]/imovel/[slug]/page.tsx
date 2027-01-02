import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { getTenantByHost } from "@/lib/tenant";
import Link from "next/link";
import { brl, custosTexto, finalidadeLabel, tipoLabel, waLink } from "@/lib/format";
import { agruparComodidades, comodidadeLabel } from "@/lib/comodidades";
import { baseUrl } from "@/lib/site";
import JsonLd from "@/lib/JsonLd";
import FormContato from "./FormContato";
import Carrossel from "./Carrossel";
import { mapaEmbutido } from "@/lib/mapa";

type P = { params: Promise<{ host: string; slug: string }> };

const carregar = cache(async (host: string, slug: string) => {
  const tenant = await getTenantByHost(host);
  if (!tenant) return {};
  const { data: imovel } = await supabase
    .from("properties").select("*, property_images(url,ordem)")
    .eq("tenant_id", tenant.id).eq("slug", slug).eq("status", "publicado").maybeSingle();
  return { tenant, imovel };
});

const ordenar = (fotos: { url: string; ordem: number }[] | null) => [...(fotos ?? [])].sort((a, b) => a.ordem - b.ordem);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { host, slug } = await params;
  const { imovel } = await carregar(host, slug);
  if (!imovel) return { robots: { index: false } };
  const capa = ordenar(imovel.property_images)[0]?.url;
  const descricao = imovel.descricao?.replace(/\s+/g, " ").slice(0, 155);
  return {
    title: imovel.titulo,
    description: descricao,
    alternates: { canonical: `/imovel/${slug}` },
    openGraph: { title: imovel.titulo, description: descricao, url: `/imovel/${slug}`, ...(capa && { images: [capa] }) },
  };
}

export default async function Imovel({ params }: P) {
  const { host, slug } = await params;
  const { tenant, imovel } = await carregar(host, slug);
  if (!tenant || !imovel) notFound();
  const fotos = ordenar(imovel.property_images);
  const url = `${baseUrl(tenant.dominio_principal)}/imovel/${imovel.slug}`;
  const wa = waLink(tenant.whatsapp, `Olá! Tenho interesse no imóvel: ${imovel.titulo} (${url})`);
  const caracteristicas = ([
    [imovel.quartos, imovel.quartos === 1 ? "quarto" : "quartos"],
    [imovel.banheiros, imovel.banheiros === 1 ? "banheiro" : "banheiros"],
    [imovel.vagas, imovel.vagas === 1 ? "vaga" : "vagas"],
    [imovel.area_m2 && `${imovel.area_m2} m²`, "área"],
  ] as [string | number | null, string][]).filter(([v]) => v);
  const custos = custosTexto(imovel);
  const comodidades = agruparComodidades(imovel.comodidades);

  const temPonto = typeof imovel.lat === "number" && typeof imovel.lng === "number";
  const mapa = temPonto && (imovel.mapa === "exato" || imovel.mapa === "aproximado") ? mapaEmbutido(imovel.lat, imovel.lng, imovel.mapa) : null;

  const tipoSchema = imovel.tipo === "apartamento" ? "Apartment" : imovel.tipo === "casa" ? "House" : "Place";
  const endereco = {
    "@type": "PostalAddress", addressCountry: "BR",
    ...(imovel.endereco && imovel.mapa !== "aproximado" && { streetAddress: imovel.endereco }),
    ...(imovel.bairro && { addressLocality: imovel.bairro }),
    ...(imovel.cidade && { addressRegion: `${imovel.cidade}${imovel.uf ? ` - ${imovel.uf}` : ""}` }),
    ...(imovel.cep && { postalCode: imovel.cep }),
  };

  return (
    <article className="detalhe">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "RealEstateListing",
        name: imovel.titulo, url, description: imovel.descricao ?? undefined,
        datePosted: imovel.created_at, dateModified: imovel.updated_at,
        ...(fotos.length && { image: fotos.map((f) => f.url) }),
        offers: { "@type": "Offer", price: imovel.preco, priceCurrency: "BRL", availability: "https://schema.org/InStock", url },
        about: {
          "@type": tipoSchema, address: endereco,
          ...(mapa && imovel.mapa === "exato" && { geo: { "@type": "GeoCoordinates", latitude: imovel.lat, longitude: imovel.lng } }),
          ...(tipoSchema !== "Place" && {
            ...(imovel.quartos != null && { numberOfBedrooms: imovel.quartos }),
            ...(imovel.banheiros != null && { numberOfBathroomsTotal: imovel.banheiros }),
            ...(imovel.area_m2 != null && { floorSize: { "@type": "QuantitativeValue", value: imovel.area_m2, unitCode: "MTK" } }),
            ...(imovel.comodidades?.length && {
              amenityFeature: (imovel.comodidades as string[]).filter((k) => comodidadeLabel[k])
                .map((k) => ({ "@type": "LocationFeatureSpecification", name: comodidadeLabel[k], value: true })),
            }),
          }),
        },
        provider: { "@type": "RealEstateAgent", name: tenant.nome, url: baseUrl(tenant.dominio_principal) },
      }} />
      <div>
        <Link href="/" className="voltar">← Ver todos os imóveis</Link>
        <h1 style={{ marginBottom: 4 }}>{imovel.titulo}</h1>
        <p className="meta" style={{ marginTop: 0 }}>{[tipoLabel[imovel.tipo as keyof typeof tipoLabel], finalidadeLabel[imovel.finalidade as keyof typeof finalidadeLabel], [imovel.bairro, imovel.cidade, imovel.uf].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</p>
        {fotos.length > 0 && <Carrossel fotos={fotos.map((f) => f.url)} titulo={imovel.titulo} />}
        {caracteristicas.length > 0 && (
          <ul className="caracteristicas" aria-label="Características">
            {caracteristicas.map(([v, nome]) => <li key={nome}><b>{v}</b><span>{nome}</span></li>)}
          </ul>
        )}
        {comodidades.length > 0 && (
          <section className="comodidades" aria-labelledby="titulo-comodidades">
            <h2 id="titulo-comodidades">Comodidades</h2>
            {comodidades.map((g) => (
              <div key={g.grupo}>
                <h3>{g.grupo}</h3>
                <ul>{g.itens.map((nome) => <li key={nome}>{nome}</li>)}</ul>
              </div>
            ))}
          </section>
        )}
        {imovel.descricao && <><h2 style={{ fontSize: "1.1rem" }}>Sobre o imóvel</h2><p style={{ whiteSpace: "pre-line" }}>{imovel.descricao}</p></>}
        {imovel.endereco && imovel.mapa !== "aproximado" && <p className="meta">Endereço: {[imovel.endereco, imovel.bairro, imovel.cidade].filter(Boolean).join(", ")}</p>}
        {mapa && (
          <section className="mapa-anuncio" aria-labelledby="titulo-mapa">
            <h2 id="titulo-mapa">Localização</h2>
            <div className="mapa-estatico" role="img"
              aria-label={imovel.mapa === "exato" ? "Mapa com a localização do imóvel" : "Mapa com a região aproximada do imóvel"}>
              {mapa.quadros.map((q) => (
                <img key={q.src} src={q.src} alt="" width={256} height={256} loading="lazy" decoding="async"
                  style={{ left: `calc(50% + ${q.dx}px)`, top: `calc(50% + ${q.dy}px)` }} />
              ))}
              {mapa.raio > 0
                ? <span className="mapa-regiao" style={{ width: mapa.raio * 2, height: mapa.raio * 2 }} />
                : <span className="mapa-pino" style={{ left: "50%", top: "50%" }} />}
              <a className="mapa-creditos" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
            </div>
            <p className="meta">
              {imovel.mapa === "aproximado" && "Região aproximada; o endereço exato é informado pela imobiliária. "}
              <a href={mapa.ampliar} target="_blank" rel="noopener noreferrer">Ver mapa maior</a>
              {mapa.rotas && <> · <a href={mapa.rotas} target="_blank" rel="noopener noreferrer">Como chegar</a></>}
            </p>
          </section>
        )}
      </div>
      <aside className="lead" style={{ marginTop: 24 }}>
        <div className="preco" style={{ fontSize: "1.6rem" }}>{brl(imovel.preco)}{imovel.finalidade === "locacao" && "/mês"}</div>
        {custos && <p className="custos">{custos}</p>}
        {wa && <a className="btn" href={wa} target="_blank" rel="noopener noreferrer">Chamar no WhatsApp</a>}
        <h2>Ou deixe seu contato</h2>
        <FormContato tenantId={tenant.id} propertyId={imovel.id} titulo={imovel.titulo} />
      </aside>
    </article>
  );
}
