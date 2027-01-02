"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { localizar, type Mapa } from "@/lib/mapa";
import { mapaLabel } from "@/lib/format";

// Escolha do mapa do anúncio e ajuste do ponto.
// O mapa é feito com os quadros do OpenStreetMap, sem biblioteca: arrastar move o mapa,
// tocar num lugar põe o ponto ali. lat/lng vão em campos ocultos; sem JavaScript,
// o servidor localiza pelo endereço ao salvar.
const T = 256, ALTURA = 300, ZMIN = 4, ZMAX = 19;
const px = (lat: number, lng: number, z: number) => {
  const n = T * 2 ** z, s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
};
const geo = (x: number, y: number, z: number) => {
  const n = T * 2 ** z;
  return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI, lng: (x / n) * 360 - 180 };
};
const BRASIL = { lat: -14.2, lng: -51.9 };
type Ponto = { lat: number; lng: number };

export default function CampoMapa({ modoInicial, latInicial, lngInicial }: { modoInicial: Mapa; latInicial: number | null; lngInicial: number | null }) {
  const raiz = useRef<HTMLFieldSetElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const [modo, setModo] = useState<Mapa>(modoInicial);
  const [ponto, setPonto] = useState<Ponto | null>(latInicial != null && lngInicial != null ? { lat: latInicial, lng: lngInicial } : null);
  const [centro, setCentro] = useState<Ponto>(ponto ?? BRASIL);
  const [zoom, setZoom] = useState(ponto ? 16 : ZMIN);
  const [largura, setLargura] = useState(600);
  const [aviso, setAviso] = useState("");
  const [buscando, setBuscando] = useState(false);
  const manual = useRef(false); // ponto ajustado à mão não é trocado pela busca automática
  const arraste = useRef<{ x: number; y: number; cx: number; cy: number; moveu: boolean } | null>(null);

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLargura(el.clientWidth || 600));
    ro.observe(el);
    return () => ro.disconnect();
  }, [modo]);

  const buscar = useCallback(async (automatico: boolean) => {
    const form = raiz.current?.closest("form");
    if (!form || (automatico && manual.current)) return;
    const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? "";
    if (!v("endereco").trim() && !v("cidade").trim()) {
      if (!automatico) setAviso("Preencha o CEP ou o endereço e a cidade primeiro.");
      return;
    }
    setBuscando(true); setAviso("Procurando o endereço no mapa…");
    const p = await localizar({ endereco: v("endereco"), bairro: v("bairro"), cidade: v("cidade"), uf: v("uf") });
    setBuscando(false);
    if (!p) { setAviso("Não achei esse endereço no mapa. Arraste o mapa até o imóvel e toque no lugar certo."); return; }
    manual.current = false;
    setPonto({ lat: p.lat, lng: p.lng }); setCentro({ lat: p.lat, lng: p.lng }); setZoom(p.precisao === "rua" ? 17 : 13);
    setAviso(p.precisao === "rua"
      ? "Ponto encontrado pelo endereço. Confira e, se precisar, toque no lugar certo do mapa."
      : "Achei só a cidade. Arraste o mapa até o imóvel e toque no lugar certo.");
  }, []);

  // CEP preenchido: localiza sozinho se o mapa estiver ligado
  useEffect(() => {
    const form = raiz.current?.closest("form");
    if (!form) return;
    const aoCep = () => { if (modo !== "oculto") buscar(true); };
    form.addEventListener("cep-preenchido", aoCep);
    return () => form.removeEventListener("cep-preenchido", aoCep);
  }, [modo, buscar]);

  const escolher = (m: Mapa) => {
    setModo(m);
    if (m !== "oculto" && !ponto) buscar(true);
  };

  const c = px(centro.lat, centro.lng, zoom);
  const x0 = c.x - largura / 2, y0 = c.y - ALTURA / 2;
  const n = 2 ** zoom, quadros: { k: string; src: string; l: number; t: number }[] = [];
  for (let tx = Math.floor(x0 / T); tx <= Math.floor((x0 + largura) / T); tx++) {
    for (let ty = Math.floor(y0 / T); ty <= Math.floor((y0 + ALTURA) / T); ty++) {
      if (ty < 0 || ty >= n) continue;
      const wx = ((tx % n) + n) % n;
      quadros.push({ k: `${zoom}/${tx}/${ty}`, src: `https://tile.openstreetmap.org/${zoom}/${wx}/${ty}.png`, l: tx * T - x0, t: ty * T - y0 });
    }
  }
  const pp = ponto ? px(ponto.lat, ponto.lng, zoom) : null;

  const mudarZoom = (d: number) => setZoom((z) => Math.min(ZMAX, Math.max(ZMIN, z + d)));
  const mover = (dx: number, dy: number) => setCentro(geo(c.x + dx, c.y + dy, zoom));

  return (
    <fieldset ref={raiz} className="full mapa-form">
      <legend>Mapa no anúncio</legend>
      <div className="opcoes">
        {(Object.entries(mapaLabel) as [Mapa, string][]).map(([valor, nome]) => (
          <label key={valor} className="opcao">
            <input type="radio" name="mapa" value={valor} checked={modo === valor} onChange={() => escolher(valor)} /> {nome}
          </label>
        ))}
      </div>
      <input type="hidden" name="lat" value={ponto ? ponto.lat.toFixed(6) : ""} />
      <input type="hidden" name="lng" value={ponto ? ponto.lng.toFixed(6) : ""} />
      {modo !== "oculto" && (
        <>
          <p className="ajuda">
            {modo === "exato" ? "O anúncio mostra um marcador no ponto abaixo." : "O anúncio mostra só a região em volta, sem marcador, e esconde a rua e o número. Ajuste o ponto mesmo assim: ele define a região."}
          </p>
          <div className="mapa-barra">
            <button type="button" className="btn btn-sec btn-peq" onClick={() => buscar(false)} disabled={buscando}>{buscando ? "Procurando…" : "Localizar pelo endereço"}</button>
            <button type="button" className="btn-icone" onClick={() => mudarZoom(1)} aria-label="Aproximar">+</button>
            <button type="button" className="btn-icone" onClick={() => mudarZoom(-1)} aria-label="Afastar">−</button>
          </div>
          <div ref={caixa} className="mapa-caixa" style={{ height: ALTURA }} tabIndex={0}
            aria-label="Mapa para ajustar o ponto do imóvel. Setas movem o mapa; + e − mudam o zoom."
            onKeyDown={(e) => {
              const passo = 80;
              const k: Record<string, () => void> = {
                ArrowLeft: () => mover(-passo, 0), ArrowRight: () => mover(passo, 0), ArrowUp: () => mover(0, -passo), ArrowDown: () => mover(0, passo),
                "+": () => mudarZoom(1), "=": () => mudarZoom(1), "-": () => mudarZoom(-1),
              };
              if (k[e.key]) { e.preventDefault(); k[e.key](); }
            }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); arraste.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moveu: false }; }}
            onPointerMove={(e) => {
              const a = arraste.current; if (!a) return;
              const dx = e.clientX - a.x, dy = e.clientY - a.y;
              if (Math.abs(dx) + Math.abs(dy) > 4) a.moveu = true;
              if (a.moveu) setCentro(geo(a.cx - dx, a.cy - dy, zoom));
            }}
            onPointerUp={(e) => {
              const a = arraste.current; arraste.current = null;
              if (!a || a.moveu) return;
              const r = caixa.current!.getBoundingClientRect();
              const novo = geo(x0 + (e.clientX - r.left), y0 + (e.clientY - r.top), zoom);
              manual.current = true; setPonto(novo);
              setAviso("Ponto ajustado. Salve o imóvel para guardar.");
            }}
            onPointerCancel={() => { arraste.current = null; }}>
            {quadros.map((q) => <img key={q.k} src={q.src} alt="" draggable={false} width={T} height={T} style={{ left: q.l, top: q.t }} />)}
            {pp && <span className="mapa-pino" style={{ left: pp.x - x0, top: pp.y - y0 }} aria-hidden="true" />}
            <span className="mapa-creditos" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a></span>
          </div>
          <p className="ajuda" role="status" aria-live="polite">
            {aviso || (ponto ? "Toque no mapa para mudar o ponto. Mudou o endereço? Toque em Localizar pelo endereço." : "Toque em Localizar pelo endereço ou no lugar do imóvel no mapa.")}
          </p>
        </>
      )}
    </fieldset>
  );
}
