import Link from "next/link";
import type { Metadata } from "next";
import FormImovel from "../FormImovel";
import Aviso from "@/lib/Aviso";

export const metadata: Metadata = { title: "Cadastrar imóvel" };

export default async function Novo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <>
      <Link href="/admin" className="voltar">← Voltar aos imóveis</Link>
      <h1 style={{ margin: "12px 0 20px" }}>Cadastrar imóvel</h1>
      {erro && <Aviso tipo="erro">Não foi possível salvar. Confira os valores informados (por exemplo, números muito grandes).</Aviso>}
      <p className="meta">Depois de salvar, você poderá adicionar as fotos.</p>
      <FormImovel />
    </>
  );
}
