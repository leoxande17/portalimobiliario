import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTenantByHost } from "@/lib/tenant";
import { baseUrl } from "@/lib/site";
import JsonLd from "@/lib/JsonLd";
import { foneBR, waLink } from "@/lib/format";

type Params = { params: Promise<{ host: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const tenant = await getTenantByHost((await params).host);
  if (!tenant) return { title: "Não encontrado", robots: { index: false } };
  return {
    metadataBase: new URL(baseUrl(tenant.dominio_principal)),
    title: { default: tenant.nome, template: `%s | ${tenant.nome}` },
    description: `Imóveis à venda e para alugar com ${tenant.nome}.`,
    openGraph: { siteName: tenant.nome, locale: "pt_BR", type: "website" },
  };
}

export default async function TenantLayout({ children, params }: { children: React.ReactNode } & Params) {
  const tenant = await getTenantByHost((await params).host);
  if (!tenant) notFound();
  return (
    <div style={{ ["--cor" as string]: tenant.cor_primaria }}>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "RealEstateAgent",
        name: tenant.nome, url: baseUrl(tenant.dominio_principal),
        ...(tenant.logo_url && { logo: tenant.logo_url }),
        ...(tenant.whatsapp && { telephone: `+${tenant.whatsapp}` }),
        ...(tenant.email_contato && { email: tenant.email_contato }),
      }} />
      <header className="topo">
        <div className="wrap">
          <Link href="/" className="marca">
            {tenant.logo_url && <img src={tenant.logo_url} alt="" />}
            {tenant.nome}
          </Link>
          <nav>
            <Link href="/?finalidade=venda">Comprar</Link>
            <Link href="/?finalidade=locacao">Alugar</Link>
          </nav>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="rodape">
        <div className="wrap">
          <span>© {new Date().getFullYear()} {tenant.nome}</span>
          <span style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px" }}>
            {waLink(tenant.whatsapp) && <a href={waLink(tenant.whatsapp)!}>WhatsApp {foneBR(tenant.whatsapp)}</a>}
            {tenant.email_contato && <a href={`mailto:${tenant.email_contato}`}>{tenant.email_contato}</a>}
          </span>
        </div>
      </footer>
    </div>
  );
}
