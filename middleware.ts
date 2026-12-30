import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieItem = { name: string; value: string; options: CookieOptions };

const PLATFORM_HOSTS = (process.env.PLATFORM_HOSTS ?? "localhost:3000")
  .split(",").map((h) => h.trim().toLowerCase());

export async function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const path = req.nextUrl.pathname;

  // Plataforma: só renova a sessão do Supabase nas rotas do painel
  if (PLATFORM_HOSTS.includes(host)) {
    if (path.startsWith("/s/")) return NextResponse.rewrite(new URL("/_nao_encontrado", req.url));
    let res = NextResponse.next({ request: req });
    if (path.startsWith("/admin")) {
      const sb = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll: () => req.cookies.getAll(),
            setAll: (list: CookieItem[]) => {
              list.forEach(({ name, value }) => req.cookies.set(name, value));
              res = NextResponse.next({ request: req });
              list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
            },
          },
        }
      );
      await sb.auth.getUser();
    }
    return res;
  }

  // Arquivos estáticos passam direto; sitemap.xml e robots.txt são do tenant
  const estatico = /\.[a-z0-9]+$/i.test(path) && !["/sitemap.xml", "/robots.txt"].includes(path);
  if (estatico) return NextResponse.next();

  // Domínio da imobiliária -> /s/[host]/...
  const url = req.nextUrl.clone();
  url.pathname = `/s/${encodeURIComponent(host)}${path}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/|api/|favicon.ico).*)"] };
