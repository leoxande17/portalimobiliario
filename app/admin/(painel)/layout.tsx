import Link from "next/link";
import type { Metadata } from "next";
import { getContext } from "@/lib/admin";
import NavPainel from "@/lib/NavPainel";
import { sair } from "../login/actions";

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel" }, robots: { index: false } };

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { tenant, papel, plataforma } = await getContext();
  return (
    <>
      <header className="topo">
        <div className="wrap">
          {plataforma
            ? <span className="marca"><Link href="/admin/plataforma">Plataforma</Link> › <Link href="/admin">{tenant.nome}</Link></span>
            : <Link href="/admin" className="marca">{tenant.nome}</Link>}
          <nav aria-label="Menu do painel">
            <NavPainel admin={papel === "admin"} plataforma={plataforma ? tenant.id : undefined} />
            <form action={sair}><button className="link-discreto">Sair</button></form>
          </nav>
        </div>
      </header>
      <main className="wrap" style={{ paddingBottom: 56 }}>{children}</main>
    </>
  );
}
