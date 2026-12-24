import Link from "next/link";
import { getContext } from "@/lib/admin";
import { sair } from "../login/actions";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { tenant, papel } = await getContext();
  return (
    <>
      <header className="topo">
        <div className="wrap">
          <Link href="/admin" className="marca">{tenant.nome}</Link>
          <nav>
            <Link href="/admin">Imóveis</Link>
            <Link href="/admin/leads">Contatos</Link>
            {papel === "admin" && (<>
              <Link href="/admin/marca">Marca</Link>
              <Link href="/admin/dominios">Domínios</Link>
              <Link href="/admin/equipe">Equipe</Link>
            </>)}
            <Link href="/admin/conta">Conta</Link>
            <form action={sair}><button className="meta" style={{ background: "none", border: 0, cursor: "pointer", font: "inherit" }}>Sair</button></form>
          </nav>
        </div>
      </header>
      <main className="wrap" style={{ paddingBottom: 56 }}>{children}</main>
    </>
  );
}
