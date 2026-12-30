import "server-only";

// Endereço automático da imobiliária na plataforma: {slug}.{domínio base}
// O domínio base vem de PLATFORM_BASE_DOMAINS (primeiro item) ou do host "www." de PLATFORM_HOSTS.
export function dominioBase() {
  const extra = (process.env.PLATFORM_BASE_DOMAINS ?? "").split(",").map((d) => d.trim().toLowerCase()).filter(Boolean)[0];
  if (extra) return extra;
  const hosts = (process.env.PLATFORM_HOSTS ?? "localhost:3000").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return (hosts.find((h) => h.startsWith("www.")) ?? hosts[0]).replace(/^www\./, "");
}

export const slugValido = (s: string) => /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(s) && !["www", "admin", "api", "app", "mail"].includes(s);

export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40).replace(/-$/, "");
