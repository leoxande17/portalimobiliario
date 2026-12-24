import { entrar, sair } from "./actions";

const msgs: Record<string, string> = {
  credenciais: "E-mail ou senha incorretos.",
  convite: "Link de convite inválido ou expirado. Peça um novo convite ao administrador.",
  semacesso: "Este usuário não está vinculado a nenhuma imobiliária. Peça acesso ao administrador.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="wrap" style={{ maxWidth: 380, padding: "80px 20px" }}>
      <h1>Entrar no painel</h1>
      {erro && <p role="alert" style={{ color: "#a32" }}>{msgs[erro]}</p>}
      <form action={entrar} className="lead">
        <input className="campo" name="email" type="email" placeholder="E-mail" required autoComplete="email" />
        <input className="campo" name="senha" type="password" placeholder="Senha" required autoComplete="current-password" />
        <button className="btn">Entrar</button>
      </form>
      {erro === "semacesso" && <form action={sair}><button className="meta" style={{ background: "none", border: 0, cursor: "pointer", marginTop: 12 }}>Sair desta conta</button></form>}
    </main>
  );
}
