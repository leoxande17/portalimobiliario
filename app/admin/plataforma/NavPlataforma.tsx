"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavPlataforma() {
  const atual = usePathname();
  const conta = atual.startsWith("/admin/plataforma/conta");
  return (
    <>
      <Link href="/admin/plataforma" aria-current={conta ? undefined : "page"}>Imobiliárias</Link>
      <Link href="/admin/plataforma/conta" aria-current={conta ? "page" : undefined}>Conta</Link>
    </>
  );
}
