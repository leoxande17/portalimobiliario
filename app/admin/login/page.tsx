import Link from "next/link";
import type { Metadata } from "next";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import EncaminharLinkEmail from "@/lib/EncaminharLinkEmail";
import { entrar, sair } from "./actions";

export const metadata: Metadata = { title: "Entrar no painel", robots: { index: false } };

const msgs: Record<string, string> = {
  credenciais: "E-mail ou senha incorretos.",
  convite: "Link inválido ou expirado. Peça um novo convite ao administrador ou use “Esqueci minha senha”.",
  semacesso: "Este usuário não está vinculado a nenhuma imobiliária. Peça acesso ao administrador.",
  inativo: "Seu acesso a esta imobiliária está desativado. Fale com o administrador da imobiliária.",
  imobiliaria: "Esta imobiliária está desativada na plataforma. Fale com o suporte.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string; saiu?: string }> }) {
  const { erro, saiu } = await searchParams;
  return (
    <main className="wrap" style={{ maxWidth: 400, padding: "72px 20px" }}>
      <EncaminharLinkEmail />
      <h1 style={{ marginBottom: 4 }}>Entrar no painel</h1>
      <p className="meta" style={{ marginTop: 0 }}>Acesso das imobiliárias para cadastrar imóveis e ver contatos.</p>
      {erro && msgs[erro] && <Aviso tipo="erro">{msgs[erro]}</Aviso>}
      {saiu && <Aviso tipo="ok">Você saiu do painel.</Aviso>}
      <form action={entrar} className="lead">
        <label>E-mail<input className="campo" name="email" type="email" required autoComplete="email" /></label>
        <label>Senha<input className="campo" name="senha" type="password" required autoComplete="current-password" /></label>
        <BotaoEnviar enviando="Entrando…">Entrar</BotaoEnviar>
      </form>
      <p><Link href="/admin/recuperar" className="meta">Esqueci minha senha</Link></p>
      {["semacesso", "inativo", "imobiliaria"].includes(erro ?? "") && <form action={sair}><button className="link-discreto">Sair desta conta</button></form>}
    </main>
  );
}
