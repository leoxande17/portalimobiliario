"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Menu do painel com a tela atual destacada.
// plataforma: id da imobiliária aberta pelo organizador (os usuários dela ficam na área da plataforma)
export default function NavPainel({ admin, plataforma }: { admin: boolean; plataforma?: string }) {
  const atual = usePathname();
  const itens: [string, string][] = [["/admin", "Imóveis"], ["/admin/leads", "Contatos"]];
  if (admin) itens.push(["/admin/marca", "Marca"], ["/admin/dominios", "Domínios"], plataforma ? [`/admin/plataforma/${plataforma}`, "Usuários"] : ["/admin/equipe", "Equipe"], ["/admin/perfis", "Perfis"]);
  itens.push(plataforma ? ["/admin/plataforma/conta", "Conta"] : ["/admin/conta", "Conta"]);
  const ativo = (href: string) => (href === "/admin" ? atual === "/admin" || atual.startsWith("/admin/imoveis") : atual.startsWith(href));
  return (
    <>
      {itens.map(([href, nome]) => (
        <Link key={href} href={href} aria-current={ativo(href) ? "page" : undefined}>{nome}</Link>
      ))}
    </>
  );
}
