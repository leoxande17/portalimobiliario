import { redirect } from "next/navigation";
import { getContext } from "@/lib/admin";
import BotaoEnviar from "@/lib/BotaoEnviar";
import Aviso from "@/lib/Aviso";
import type { Metadata } from "next";
import { definirSenha } from "./actions";

export const metadata: Metadata = { title: "Minha conta" };

export default async function Conta({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; definir?: string }> }) {
  const sp = await searchParams;
  const { user, plataforma } = await getContext();
  if (plataforma) redirect("/admin/plataforma/conta");
  return (
    <main style={{ maxWidth: 380 }}>
      <h1 style={{ margin: "28px 0 4px" }}>Minha conta</h1>
      <p className="meta" style={{ marginTop: 0 }}>{user.email}</p>
      {sp.definir && <Aviso tipo="ok">Defina a sua senha para os próximos acessos.</Aviso>}
      {sp.ok && <Aviso tipo="ok">Senha atualizada. Use a nova senha no próximo acesso.</Aviso>}
      {sp.erro && <Aviso tipo="erro">{sp.erro === "curta" ? "Use ao menos 8 caracteres." : "Não foi possível atualizar a senha. Tente outra, diferente da atual."}</Aviso>}
      <form action={definirSenha} className="lead">
        <label>Nova senha<input className="campo" name="senha" type="password" placeholder="Mínimo de 8 caracteres" minLength={8} required autoComplete="new-password" /></label>
        <BotaoEnviar>Salvar senha</BotaoEnviar>
      </form>
    </main>
  );
}
