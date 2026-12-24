import { getContext } from "@/lib/admin";
import { definirSenha } from "./actions";

export default async function Conta({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; definir?: string }> }) {
  const sp = await searchParams;
  const { user } = await getContext();
  return (
    <main style={{ maxWidth: 380 }}>
      <h1 style={{ margin: "28px 0" }}>Minha conta</h1>
      <p className="meta">{user.email}</p>
      {sp.definir && <p role="status">Bem-vindo. Defina a sua senha para os próximos acessos.</p>}
      {sp.ok && <p role="status">Senha atualizada.</p>}
      {sp.erro && <p role="alert" style={{ color: "#a32" }}>{sp.erro === "curta" ? "Use ao menos 8 caracteres." : "Não foi possível atualizar a senha."}</p>}
      <form action={definirSenha} className="lead">
        <input className="campo" name="senha" type="password" placeholder="Nova senha (mín. 8 caracteres)" minLength={8} required autoComplete="new-password" />
        <button className="btn">Salvar senha</button>
      </form>
    </main>
  );
}
