"use client";
import { useEffect, useRef, useState } from "react";

// Foto grande com setas, contador e miniaturas logo abaixo.
// Funciona com clique, setas do teclado (com o foco no carrossel) e deslizando o dedo no celular.
export default function Carrossel({ fotos, titulo }: { fotos: string[]; titulo: string }) {
  const [atual, setAtual] = useState(0);
  const toque = useRef<{ x: number; y: number } | null>(null);
  const miniaturas = useRef<HTMLDivElement>(null);
  const total = fotos.length;

  const ir = (i: number) => setAtual(((i % total) + total) % total);

  useEffect(() => {
    // Mantém a miniatura escolhida visível sem rolar a página inteira
    const faixa = miniaturas.current;
    const el = faixa?.children[atual] as HTMLElement | undefined;
    if (faixa && el) faixa.scrollTo({ left: el.offsetLeft - (faixa.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }, [atual]);

  if (!total) return null;
  if (total === 1) return <div className="carrossel"><div className="carrossel-palco"><img src={fotos[0]} alt={`${titulo}, foto 1`} /></div></div>;

  function teclado(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") { e.preventDefault(); ir(atual + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); ir(atual - 1); }
    else if (e.key === "Home") { e.preventDefault(); ir(0); }
    else if (e.key === "End") { e.preventDefault(); ir(total - 1); }
  }

  return (
    <section className="carrossel" aria-roledescription="carrossel" aria-label={`Fotos de ${titulo}`} onKeyDown={teclado}>
      <div
        className="carrossel-palco"
        onTouchStart={(e) => { const t = e.touches[0]; toque.current = { x: t.clientX, y: t.clientY }; }}
        onTouchEnd={(e) => {
          const ini = toque.current; toque.current = null;
          if (!ini) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - ini.x, dy = t.clientY - ini.y;
          // Só conta como deslizar se o gesto for mais lateral que vertical (não atrapalha a rolagem)
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) ir(atual + (dx < 0 ? 1 : -1));
        }}
      >
        <img
          key={atual}
          src={fotos[atual]}
          alt={`${titulo}, foto ${atual + 1} de ${total}`}
          fetchPriority={atual === 0 ? "high" : undefined}
          draggable={false}
        />
        <button type="button" className="carrossel-seta carrossel-ant" aria-label="Foto anterior" onClick={() => ir(atual - 1)}>‹</button>
        <button type="button" className="carrossel-seta carrossel-prox" aria-label="Próxima foto" onClick={() => ir(atual + 1)}>›</button>
        <span className="carrossel-contador" aria-live="polite" aria-atomic="true">{atual + 1} / {total}</span>
      </div>
      <div className="carrossel-miniaturas" ref={miniaturas}>
        {fotos.map((url, i) => (
          <button
            key={url}
            type="button"
            className="carrossel-mini"
            aria-label={`Ver foto ${i + 1} de ${total}`}
            aria-current={i === atual ? "true" : undefined}
            onClick={() => ir(i)}
          >
            <img src={url} alt="" loading={i < 6 ? "eager" : "lazy"} draggable={false} />
          </button>
        ))}
      </div>
    </section>
  );
}
