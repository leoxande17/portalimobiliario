import "server-only";

function cfg() {
  const { VERCEL_TOKEN: token, VERCEL_PROJECT_ID: proj, VERCEL_TEAM_ID: team } = process.env;
  if (!token || !proj) return null;
  return { token, url: `https://api.vercel.com/v10/projects/${proj}/domains`, qs: team ? `?teamId=${team}` : "" };
}

export async function vercelAddDomain(name: string) {
  const c = cfg(); if (!c) return;
  await fetch(`${c.url}${c.qs}`, {
    method: "POST", headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" }, body: JSON.stringify({ name }),
  }).catch(() => {});
}

export async function vercelRemoveDomain(name: string) {
  const c = cfg(); if (!c) return;
  await fetch(`${c.url}/${name}${c.qs}`, { method: "DELETE", headers: { Authorization: `Bearer ${c.token}` } }).catch(() => {});
}
