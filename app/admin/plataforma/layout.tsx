import Link from "next/link";
import type { Metadata } from "next";
import { exigirPlataforma } from "@/lib/admin";
import { sair } from "../login/actions";
import NavPlataforma from "./NavPlataforma";

export const metadata: Metadata = { title: { default: "Plataforma", template: "%s · Plataforma" }, robots: { index: false } };

export default async function PlataformaLayout({ children }: { children: React.ReactNode }) {
  await exigirPlataforma();
  return (
    <>
      <header className="topo">
        <div className="wrap">
          <Link href="/admin/plataforma" className="marca">Plataforma</Link>
          <nav aria-label="Menu da plataforma">
            <NavPlataforma />
            <form action={sair}><button className="link-discreto">Sair</button></form>
          </nav>
        </div>
      </header>
      <main className="wrap" style={{ paddingBottom: 56 }}>{children}</main>
    </>
  );
}
