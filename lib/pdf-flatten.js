// Turns a PDF into a "non-editable" copy: every page is drawn to a picture
// and the copy is rebuilt from those pictures, so it has no text to select,
// copy or edit, and a watermark stamped beforehand becomes part of the image.
//
// Drawing uses pdf.js (pdfjs-dist, the same engine as the flipbook reader)
// with @napi-rs/canvas; the copy is assembled with pdf-lib.
//
// Server only. pdf.js and the native canvas are loaded at runtime from
// node_modules, outside the Next.js bundle (a native .node module can't be
// bundled, and pdf.js needs its own worker file next to it).

import path from "path";
import { pathToFileURL } from "url";
import { PDFDocument } from "pdf-lib";

// 1.5x is ~108 dpi: sharp on screen and when zoomed in the reader, at about
// 200 KB a page. JPEG quality 75 keeps text edges clean.
const RENDER_SCALE = 1.5;
const JPEG_QUALITY = 75;
// Guards against absurd page sizes (e.g. a 5 m wide drawing).
const MAX_PAGE_PIXELS = 12_000_000;

let enginePromise = null;

function loadEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      // Node's own loader, imported outside the bundle: webpack rewrites
      // createRequire calls it can see.
      const { createRequire } = await import(/* webpackIgnore: true */ "node:module");
      const req = createRequire(path.join(process.cwd(), "package.json"));
      const napi = req("@napi-rs/canvas");
      // pdf.js expects these browser classes to exist in Node.
      globalThis.DOMMatrix ??= napi.DOMMatrix;
      globalThis.Path2D ??= napi.Path2D;
      globalThis.ImageData ??= napi.ImageData;

      const pdfjsPath = req.resolve("pdfjs-dist/legacy/build/pdf.mjs");
      const pdfjs = await import(/* webpackIgnore: true */ pathToFileURL(pdfjsPath).href);
      const pdfjsDir = path.dirname(req.resolve("pdfjs-dist/package.json"));

      // Canvases pdf.js creates for itself (patterns, masks, images).
      class NapiCanvasFactory {
        create(width, height) {
          const canvas = napi.createCanvas(Math.ceil(width), Math.ceil(height));
          return { canvas, context: canvas.getContext("2d") };
        }
        reset(entry, width, height) {
          entry.canvas.width = Math.ceil(width);
          entry.canvas.height = Math.ceil(height);
        }
        destroy(entry) {
          entry.canvas.width = 0;
          entry.canvas.height = 0;
          entry.canvas = null;
          entry.context = null;
        }
      }

      return {
        napi,
        pdfjs,
        NapiCanvasFactory,
        standardFontDataUrl: path.join(pdfjsDir, "standard_fonts") + path.sep,
        cMapUrl: path.join(pdfjsDir, "cmaps") + path.sep,
      };
    })().catch((err) => {
      enginePromise = null; // allow a retry after e.g. a missing install
      throw err;
    });
  }
  return enginePromise;
}

/**
 * @param {Uint8Array|Buffer} bytes  The PDF (already watermarked if wanted).
 * @returns {Promise<Uint8Array>}    The picture-only copy, same page sizes.
 */
export async function flattenPdf(bytes) {
  const { napi, pdfjs, NapiCanvasFactory, standardFontDataUrl, cMapUrl } =
    await loadEngine();

  const doc = await pdfjs.getDocument({
    // pdf.js takes ownership of the array it's given; pass a copy.
    data: new Uint8Array(bytes),
    CanvasFactory: NapiCanvasFactory,
    standardFontDataUrl,
    cMapUrl,
    cMapPacked: true,
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
  }).promise;

  try {
    const out = await PDFDocument.create();
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      // Size in PDF points, so the copy keeps each page's exact size.
      const size = page.getViewport({ scale: 1 });
      let scale = RENDER_SCALE;
      if (size.width * size.height * scale * scale > MAX_PAGE_PIXELS) {
        scale = Math.sqrt(MAX_PAGE_PIXELS / (size.width * size.height));
      }
      const viewport = page.getViewport({ scale });

      const canvas = napi.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;

      const jpg = await canvas.encode("jpeg", JPEG_QUALITY);
      const image = await out.embedJpg(jpg);
      out
        .addPage([size.width, size.height])
        .drawImage(image, { x: 0, y: 0, width: size.width, height: size.height });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
    }
    out.setProducer("RACE Innovations");
    out.setCreator("RACE Innovations");
    return await out.save();
  } finally {
    await doc.destroy();
  }
}
