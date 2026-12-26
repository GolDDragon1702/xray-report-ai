import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import type { ReadableStream } from "stream/web";
import react from "@vitejs/plugin-react-swc";
import { defineConfig, loadEnv, type Plugin } from "vite";

/** Serves the backend under /api during development, so one command runs the whole app. */
const devApi = (): Plugin => ({
  name: "dev-api",
  configureServer(server) {
    Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), "AI_"));
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith("/api/")) return next();
      try {
        const { default: app } = await server.ssrLoadModule("/server/app.ts");
        const hasBody = req.method !== "GET" && req.method !== "HEAD";
        const response: Response = await app.fetch(
          new Request(new URL(req.url, "http://localhost"), {
            method: req.method,
            headers: { "Content-Type": req.headers["content-type"] ?? "" },
            ...(hasBody && { body: Readable.toWeb(req) as BodyInit, duplex: "half" }),
          }),
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        if (!response.body) return res.end();
        await pipeline(Readable.fromWeb(response.body as ReadableStream), res);
      } catch (error) {
        next(error);
      }
    });
  },
});

export default defineConfig({
  server: { host: "::", port: 8080 },
  plugins: [react(), devApi()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
});
