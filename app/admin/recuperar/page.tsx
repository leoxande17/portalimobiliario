import Link from "next/link";
import type { Metadata } from "next";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { recuperarSenha } from "../login/actions";

export const metadata: Metadata = { title: "Recuperar senha", robots: { index: false } };

export default async function Recuperar({ searchParams }: { searchParams: Promise<{ enviado?: string }> }) {
  const { enviado } = await searchParams;
  return (
    <main className="wrap" style={{ maxWidth: 400, padding: "72px 20px" }}>
      <h1 style={{ marginBottom: 4 }}>Recuperar senha</h1>
      {enviado ? (
        <Aviso tipo="ok">Se este e-mail tiver acesso ao painel, enviamos um link para criar uma nova senha. Confira também a caixa de spam.</Aviso>
      ) : (
        <>
          <p className="meta" style={{ marginTop: 0 }}>Informe o e-mail de acesso. Vamos enviar um link para você criar uma nova senha.</p>
          <form action={recuperarSenha} className="lead">
            <label>E-mail<input className="campo" name="email" type="email" required autoComplete="email" /></label>
            <BotaoEnviar enviando="Enviando…">Enviar link</BotaoEnviar>
          </form>
        </>
      )}
      <p><Link href="/admin/login" className="meta">← Voltar para o login</Link></p>
    </main>
  );
}
