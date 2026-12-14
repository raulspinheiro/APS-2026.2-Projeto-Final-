// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

export const PHOTO_HINT =
  "JPG ou PNG, proporção 1 × 1, entre 10 KB e 5 MB.";

const MIN_BYTES = 10 * 1024;
const MAX_BYTES = 5 * 1024 * 1024;

export function readProfilePhoto(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const typeOk = file.type === "image/jpeg" || file.type === "image/png";
  if (!/\.(jpe?g|png)$/.test(name) || !typeOk) {
    return Promise.reject(new Error("Use um arquivo JPG ou PNG."));
  }
  if (file.size < MIN_BYTES) return Promise.reject(new Error("A imagem deve ter no mínimo 10 KB."));
  if (file.size > MAX_BYTES) return Promise.reject(new Error("A imagem deve ter no máximo 5 MB."));

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth !== image.naturalHeight) {
        reject(new Error("A imagem deve ter proporção 1 × 1."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        if (typeof result !== "string" || !result.startsWith("data:image/")) {
          reject(new Error("Não foi possível ler a imagem."));
          return;
        }
        resolve(result);
      };
      reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      reader.readAsDataURL(file);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler a imagem."));
    };
    image.src = url;
  });
}
