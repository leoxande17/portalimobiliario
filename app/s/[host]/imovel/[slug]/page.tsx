import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { getTenantByHost } from "@/lib/tenant";
import { brl, finalidadeLabel } from "@/lib/format";
import { baseUrl } from "@/lib/site";
import JsonLd from "@/lib/JsonLd";
import { enviarLead } from "./actions";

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
  const wa = tenant.whatsapp && `https://wa.me/${tenant.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Olá! Tenho interesse no imóvel: ${imovel.titulo}`)}`;

  const tipoSchema = imovel.tipo === "apartamento" ? "Apartment" : imovel.tipo === "casa" ? "House" : "Place";
  const endereco = {
    "@type": "PostalAddress", addressCountry: "BR",
    ...(imovel.endereco && { streetAddress: imovel.endereco }),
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
          ...(tipoSchema !== "Place" && {
            ...(imovel.quartos != null && { numberOfBedrooms: imovel.quartos }),
            ...(imovel.banheiros != null && { numberOfBathroomsTotal: imovel.banheiros }),
            ...(imovel.area_m2 != null && { floorSize: { "@type": "QuantitativeValue", value: imovel.area_m2, unitCode: "MTK" } }),
          }),
        },
        provider: { "@type": "RealEstateAgent", name: tenant.nome, url: baseUrl(tenant.dominio_principal) },
      }} />
      <div>
        <div className="fotos">{fotos.map((f, i) => <img key={f.url} src={f.url} alt={`${imovel.titulo} — foto ${i + 1}`} loading={i ? "lazy" : "eager"} />)}</div>
        <h1>{imovel.titulo}</h1>
        <p className="meta">{finalidadeLabel[imovel.finalidade as keyof typeof finalidadeLabel]} · {[imovel.bairro, imovel.cidade, imovel.uf].filter(Boolean).join(", ")}</p>
        <p style={{ whiteSpace: "pre-line" }}>{imovel.descricao}</p>
      </div>
      <aside className="lead">
        <div className="preco" style={{ fontSize: "1.6rem" }}>{brl(imovel.preco)}{imovel.finalidade === "locacao" && "/mês"}</div>
        {wa && <a className="btn" href={wa}>Chamar no WhatsApp</a>}
        <form action={enviarLead} className="lead">
          <input type="hidden" name="tenant_id" value={tenant.id} />
          <input type="hidden" name="property_id" value={imovel.id} />
          <input className="campo" name="nome" placeholder="Seu nome" required />
          <input className="campo" name="telefone" placeholder="Telefone" required />
          <input className="campo" name="email" type="email" placeholder="E-mail (opcional)" />
          <textarea className="campo" name="mensagem" rows={3} placeholder="Mensagem" />
          <button className="btn">Enviar contato</button>
        </form>
      </aside>
    </article>
  );
}
