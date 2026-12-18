/// <reference types="vite/client" />

// Vite's own `vite/client.d.ts` only declares `?url` imports for assets it
// already recognizes (images, fonts, etc). pdfjs-dist's worker is a plain
// `.mjs` file imported with an explicit `?url` suffix (see
// src/modules/books/reader/pdfWorker.ts) so it's never bundled/executed as
// a JS module import — this declares that import shape for TypeScript.
declare module "*?url" {
  const src: string;
  export default src;
}
