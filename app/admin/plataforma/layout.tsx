import Link from "next/link";
import type { Metadata } from "next";
import { exigirPlataforma } from "@/lib/admin";
import { sair } from "../login/actions";

export const metadata: Metadata = { title: { default: "Plataforma", template: "%s · Plataforma" }, robots: { index: false } };

export default async function PlataformaLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await exigirPlataforma();
  const { data: m } = await supabase.from("memberships").select("tenant_id").eq("user_id", user.id).eq("ativo", true).limit(1).maybeSingle();
  return (
    <>
      <header className="topo">
        <div className="wrap">
          <Link href="/admin/plataforma" className="marca">Plataforma</Link>
          <nav aria-label="Menu da plataforma">
            <Link href="/admin/plataforma" aria-current="page">Imobiliárias</Link>
            {m && <Link href="/admin">Meu painel</Link>}
            <form action={sair}><button className="link-discreto">Sair</button></form>
          </nav>
        </div>
      </header>
      <main className="wrap" style={{ paddingBottom: 56 }}>{children}</main>
    </>
  );
}
