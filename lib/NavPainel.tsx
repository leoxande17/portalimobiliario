"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Menu do painel com a tela atual destacada
export default function NavPainel({ admin, plataforma }: { admin: boolean; plataforma?: boolean }) {
  const atual = usePathname();
  const itens: [string, string][] = [["/admin", "Imóveis"], ["/admin/leads", "Contatos"]];
  if (admin) itens.push(["/admin/marca", "Marca"], ["/admin/dominios", "Domínios"], ["/admin/equipe", "Equipe"], ["/admin/perfis", "Perfis"]);
  if (plataforma) itens.push(["/admin/plataforma", "Imobiliárias"]);
  itens.push(["/admin/conta", "Conta"]);
  const ativo = (href: string) => (href === "/admin" ? atual === "/admin" || atual.startsWith("/admin/imoveis") : atual.startsWith(href));
  return (
    <>
      {itens.map(([href, nome]) => (
        <Link key={href} href={href} aria-current={ativo(href) ? "page" : undefined}>{nome}</Link>
      ))}
    </>
  );
}
