export const baseUrl = (host: string) =>
  `${/localhost|127\.0\.0\.1/.test(host) ? "http" : "https"}://${host}`;
