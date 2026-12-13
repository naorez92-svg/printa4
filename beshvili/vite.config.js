import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

// Stamp the build so events can reveal whether a failing user is running stale
// cached code (old version) vs the latest (a real runtime issue). Prefer a real
// commit SHA over Date.now() so every production artifact maps to a commit
// (Date.now() made two builds of the same code look different, defeating the point).
function buildStamp() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (sha) return sha.slice(0, 8);
  try { return execSync("git rev-parse --short HEAD").toString().trim(); } catch { return "local"; }
}
const BUILD = buildStamp();

// The pack pages (public/packs.html, public/packs-thanks.html) are copied as-is,
// so Vite can't inject env there. After the build, put the Meta Pixel id in
// place of __FB_PIXEL_ID__ (or leave it empty, which turns the pixel off).
function staticPixel(mode) {
  return {
    name: "static-pixel-id",
    apply: "build",
    closeBundle() {
      const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env };
      const raw = String(env.VITE_FB_PIXEL_ID || "").trim();
      const id = /^\d{6,20}$/.test(raw) ? raw : "";
      for (const name of ["packs.html", "packs-thanks.html"]) {
        const p = resolve(process.cwd(), "dist", name);
        if (!existsSync(p)) continue;
        writeFileSync(p, readFileSync(p, "utf8").replaceAll("__FB_PIXEL_ID__", id));
      }
      console.log(`[static-pixel-id] pack pages pixel ${id ? "on" : "off (no VITE_FB_PIXEL_ID)"}`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), staticPixel(mode)],
  define: {
    __APP_VERSION__: JSON.stringify(BUILD),
  },
  build: {
    rollupOptions: {
      output: {
        // Split rarely-changing vendor code into its own cached chunks so a
        // frequent app-code deploy doesn't bust the (large) react/supabase cache
        // on repeat visits. Also keeps each chunk under the 500KB warning.
        manualChunks: {
          react: ["react", "react-dom"],
          supabase: ["@supabase/supabase-js"],
        },
      },
    },
  },
}));
