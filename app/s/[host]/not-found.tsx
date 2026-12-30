import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <section className="nao-encontrado">
      <h1>Página não encontrada</h1>
      <p className="meta">Este imóvel pode ter sido vendido, alugado ou retirado do site.</p>
      <p><Link href="/" className="btn">Ver todos os imóveis</Link></p>
    </section>
  );
}
