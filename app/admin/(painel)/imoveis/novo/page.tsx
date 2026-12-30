import FormImovel from "../FormImovel";

export default async function Novo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <>
      <h1 style={{ margin: "28px 0" }}>Cadastrar imóvel</h1>
      {erro && <p role="alert" style={{ color: "#a32" }}>Não foi possível salvar. Confira os valores informados.</p>}
      <p className="meta">Depois de salvar, você poderá adicionar as fotos.</p>
      <FormImovel />
    </>
  );
}
