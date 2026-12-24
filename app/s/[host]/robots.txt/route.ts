import { getTenantByHost } from "@/lib/tenant";
import { baseUrl } from "@/lib/site";

export async function GET(_: Request, { params }: { params: Promise<{ host: string }> }) {
  const tenant = await getTenantByHost((await params).host);
  const corpo = tenant
    ? `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl(tenant.dominio_principal)}/sitemap.xml\n`
    : `User-agent: *\nDisallow: /\n`;
  return new Response(corpo, { headers: { "Content-Type": "text/plain", "Cache-Control": "public, s-maxage=3600" } });
}
