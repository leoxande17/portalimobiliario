import { supabase } from "@/lib/supabase";
import { getTenantByHost } from "@/lib/tenant";
import { baseUrl } from "@/lib/site";

export async function GET(_: Request, { params }: { params: Promise<{ host: string }> }) {
  const tenant = await getTenantByHost((await params).host);
  if (!tenant) return new Response("Not found", { status: 404 });

  const base = baseUrl(tenant.dominio_principal);
  const { data } = await supabase
    .from("properties").select("slug,updated_at")
    .eq("tenant_id", tenant.id).eq("status", "publicado")
    .order("updated_at", { ascending: false }).limit(5000);

  const urls = [
    `<url><loc>${base}/</loc></url>`,
    ...(data ?? []).map((i) => `<url><loc>${base}/imovel/${i.slug}</loc><lastmod>${new Date(i.updated_at).toISOString()}</lastmod></url>`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
