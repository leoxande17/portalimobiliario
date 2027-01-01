import Link from "next/link";
import { redirect } from "next/navigation";
import EncaminharLinkEmail from "@/lib/EncaminharLinkEmail";

export default async function PlataformaHome({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  // Se o link de redefinição de senha cair na página inicial, segue para a confirmação
  const { code } = await searchParams;
  if (code) redirect(`/auth/confirm?code=${encodeURIComponent(code)}`);
  return (
    <main className="wrap" style={{ padding: "96px 20px", maxWidth: 720 }}>
      <EncaminharLinkEmail />
      <h1 style={{ fontSize: "2.2rem", marginBottom: 8 }}>Portal Imobiliário</h1>
      <p style={{ fontSize: "1.15rem" }}>Sites para imobiliárias, cada uma no seu próprio domínio, com cadastro de imóveis, fotos e contatos num painel simples.</p>
      <p><Link href="/admin" className="btn">Acessar o painel</Link></p>
    </main>
  );
}
