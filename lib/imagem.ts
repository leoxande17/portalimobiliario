// Reduz a foto no navegador antes do envio: lado maior de 1600 px, WebP (ou JPEG se o navegador não gerar WebP)
export async function comprimir(file: File, ladoMax = 1600, qualidade = 0.8): Promise<{ blob: Blob; ext: string }> {
  const bmp = await createImageBitmap(file);
  const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();

  const gerar = (tipo: string) => new Promise<Blob | null>((res) => canvas.toBlob(res, tipo, qualidade));
  let blob = await gerar("image/webp");
  if (!blob || blob.type !== "image/webp") blob = await gerar("image/jpeg");
  if (!blob) throw new Error("Falha ao comprimir a imagem");
  return { blob, ext: blob.type === "image/webp" ? "webp" : "jpg" };
}
