import express from "express";
import type { NextFunction, Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

interface CompressedAssetInfo {
  brPath?: string;
  gzPath?: string;
  contentType: string;
}

function getCacheControl(urlPath: string): string {
  if (
    urlPath === "/" ||
    urlPath === "/index.html" ||
    urlPath === "/sw.js" ||
    urlPath === "/registerSW.js" ||
    urlPath === "/manifest.webmanifest"
  ) {
    return "no-cache";
  }
  if (urlPath.startsWith("/assets/") || /^\/workbox-[^/]+\.js$/.test(urlPath)) {
    return "public, max-age=31536000, immutable";
  }
  const ext = path.extname(urlPath).toLowerCase();
  if (
    ext === ".png" ||
    ext === ".svg" ||
    ext === ".ico" ||
    ext === ".webp" ||
    ext === ".woff2" ||
    ext === ".woff"
  ) {
    return "public, max-age=86400";
  }
  return "public, max-age=3600";
}

function indexPrecompressedAssets(distPath: string): Map<string, CompressedAssetInfo> {
  const index = new Map<string, CompressedAssetInfo>();
  if (!fs.existsSync(distPath)) return index;

  const visit = (dir: string, relPrefix: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = `${relPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        visit(full, rel);
      } else if (entry.isFile()) {
        if (entry.name.endsWith(".br") || entry.name.endsWith(".gz")) continue;
        const brCandidate = `${full}.br`;
        const gzCandidate = `${full}.gz`;
        const hasBr = fs.existsSync(brCandidate);
        const hasGz = fs.existsSync(gzCandidate);
        if (hasBr || hasGz) {
          const ext = path.extname(entry.name).toLowerCase();
          index.set(rel, {
            brPath: hasBr ? brCandidate : undefined,
            gzPath: hasGz ? gzCandidate : undefined,
            contentType: MIME_TYPES[ext] || "application/octet-stream",
          });
        }
      }
    }
  };
  visit(distPath, "");
  return index;
}

function sendMaybePrecompressed(
  req: Request,
  res: Response,
  distPath: string,
  urlPath: string,
  assetIndex: Map<string, CompressedAssetInfo>
): boolean {
  const info = assetIndex.get(urlPath);
  if (!info) return false;

  const accept = String(req.headers["accept-encoding"] || "");
  let chosenPath: string | undefined;
  let encoding: "br" | "gzip" | undefined;
  if (info.brPath && accept.includes("br")) {
    chosenPath = info.brPath;
    encoding = "br";
  } else if (info.gzPath && accept.includes("gzip")) {
    chosenPath = info.gzPath;
    encoding = "gzip";
  }
  if (!chosenPath || !encoding) return false;

  const resolved = path.resolve(chosenPath);
  if (!resolved.startsWith(distPath + path.sep)) return false;

  res.setHeader("Content-Encoding", encoding);
  res.setHeader("Vary", "Accept-Encoding");
  res.setHeader("Content-Type", info.contentType);
  res.setHeader("Cache-Control", getCacheControl(urlPath));
  res.sendFile(resolved, { cacheControl: false, dotfiles: "ignore" });
  return true;
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  app.get("/healthz", (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ ok: true });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    const assetIndex = indexPrecompressedAssets(distPath);

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      let decodedPath: string;
      try {
        decodedPath = decodeURIComponent(req.path);
      } catch {
        res.status(400).end();
        return;
      }
      if (decodedPath.endsWith(".br") || decodedPath.endsWith(".gz")) {
        res.status(404).end();
        return;
      }
      const lookupPath = decodedPath === "/" ? "/index.html" : decodedPath;
      if (sendMaybePrecompressed(req, res, distPath, lookupPath, assetIndex)) {
        return;
      }
      next();
    });

    app.use(
      express.static(distPath, {
        cacheControl: false,
        index: "index.html",
        setHeaders(res: Response, filePath: string) {
          const rel = "/" + path.relative(distPath, filePath).split(path.sep).join("/");
          res.setHeader("Cache-Control", getCacheControl(rel));
          if (rel.endsWith(".js") || rel.endsWith(".css") || rel.endsWith(".html")) {
            res.setHeader("Vary", "Accept-Encoding");
          }
        },
      })
    );

    app.get("*", (req: Request, res: Response) => {
      if (sendMaybePrecompressed(req, res, distPath, "/index.html", assetIndex)) {
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Vary", "Accept-Encoding");
      res.sendFile(path.join(distPath, "index.html"), { cacheControl: false });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Plan It Hella server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
