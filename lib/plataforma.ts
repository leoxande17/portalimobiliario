import "server-only";
import { headers } from "next/headers";

// Endereço da plataforma para links enviados por e-mail.
// Usa o Host da requisição só se ele for um host da plataforma (evita links apontando para outro domínio).
export async function origemPlataforma() {
  const hosts = (process.env.PLATFORM_HOSTS ?? "localhost:3000").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  const host = ((await headers()).get("host") ?? "").toLowerCase();
  const escolhido = hosts.includes(host) ? host : hosts.find((h) => h.startsWith("www.")) ?? hosts[0];
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(escolhido) ? "http" : "https"}://${escolhido}`;
}
