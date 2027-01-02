// Mapa e endereço sem chave nem custo: CEP pelo ViaCEP (com a BrasilAPI de reserva),
// coordenadas pelo Nominatim e o mapa pelo OpenStreetMap.
// O Nominatim pede no máximo 1 busca por segundo e nada de busca a cada tecla:
// aqui só buscamos quando a pessoa pede (CEP completo, botão ou salvar sem ponto).

export type Mapa = "oculto" | "exato" | "aproximado";
export const MAPAS: Mapa[] = ["oculto", "exato", "aproximado"];
export const mapaValido = (v: unknown): Mapa => (MAPAS.includes(v as Mapa) ? (v as Mapa) : "oculto");

export type EnderecoCep = { logradouro: string; bairro: string; cidade: string; uf: string };

export const soDigitos = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

async function json(url: string, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// null: CEP inexistente ou serviços fora do ar
export async function buscarCep(cep: string): Promise<EnderecoCep | null> {
  const d = soDigitos(cep);
  if (d.length !== 8) return null;
  const via = await json(`https://viacep.com.br/ws/${d}/json/`);
  if (via && !via.erro && via.localidade) {
    return { logradouro: via.logradouro ?? "", bairro: via.bairro ?? "", cidade: via.localidade, uf: via.uf ?? "" };
  }
  const br = await json(`https://brasilapi.com.br/api/cep/v1/${d}`);
  if (br && br.city) return { logradouro: br.street ?? "", bairro: br.neighborhood ?? "", cidade: br.city, uf: br.state ?? "" };
  return null;
}

export type Local = { endereco?: string | null; bairro?: string | null; cidade?: string | null; uf?: string | null; cep?: string | null };
export type Ponto = { lat: number; lng: number; precisao: "rua" | "cidade" };

// Tenta do mais preciso para o menos: endereço completo, depois só rua, depois a cidade.
// headers: no servidor o Nominatim pede um User-Agent que identifique o app.
export async function localizar(l: Local, headers?: Record<string, string>): Promise<Ponto | null> {
  const partes = (xs: (string | null | undefined)[]) => xs.map((x) => (x ?? "").trim()).filter(Boolean).join(", ");
  const rua = (l.endereco ?? "").replace(/[\s,]+$/, "");
  const tentativas: [string, Ponto["precisao"]][] = [];
  if (rua) tentativas.push([partes([rua, l.bairro, l.cidade, l.uf, "Brasil"]), "rua"]);
  if (rua) tentativas.push([partes([rua.replace(/,?\s*\d+.*$/, ""), l.cidade, l.uf, "Brasil"]), "rua"]);
  if (l.cidade) tentativas.push([partes([l.cidade, l.uf, "Brasil"]), "cidade"]);
  for (const [q, precisao] of tentativas) {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    try {
      const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json", ...headers } });
      const lista = r.ok ? await r.json() : null;
      const p = Array.isArray(lista) ? lista[0] : null;
      const lat = Number(p?.lat), lng = Number(p?.lon);
      if (p && Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng, precisao };
    } catch {
      /* tenta a próxima */
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}

// Coordenada válida vinda de formulário; null se vazia ou fora dos limites
export function coordenada(v: unknown, limite: number) {
  const s = String(v ?? "").trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) <= limite ? Math.round(n * 1e6) / 1e6 : null;
}

// Região aproximada: o centro vai para uma grade de ~1 km, assim o mapa não entrega o ponto exato
export const arredondar = (n: number) => Math.round(n * 100) / 100;

// Mapa embutido do OpenStreetMap (zoom, arrastar e créditos já vêm nele)
export function mapaEmbutido(lat: number, lng: number, modo: Exclude<Mapa, "oculto">) {
  const exato = modo === "exato";
  const [cLat, cLng] = exato ? [lat, lng] : [arredondar(lat), arredondar(lng)];
  const dLat = exato ? 0.004 : 0.014, dLng = exato ? 0.006 : 0.02;
  const bbox = [cLng - dLng, cLat - dLat, cLng + dLng, cLat + dLat].map((n) => n.toFixed(5)).join(",");
  const marcador = exato ? `&marker=${lat.toFixed(6)},${lng.toFixed(6)}` : "";
  return {
    embed: `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik${marcador}`,
    ampliar: exato
      ? `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`
      : `https://www.openstreetmap.org/#map=14/${cLat.toFixed(4)}/${cLng.toFixed(4)}`,
    rotas: exato ? `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}` : null,
  };
}
