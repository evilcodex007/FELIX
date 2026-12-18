import * as pdfjsLib from "pdfjs-dist";
// Vite resolves this to a hashed asset URL at build time and serves the
// real worker file — never a CDN, so the reader works fully offline,
// which matters since FELIX is a desktop app with no guaranteed network.
import workerUrl from "pdfjs-dist/build/pdf.worker.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export { pdfjsLib };

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
