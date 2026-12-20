// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

/** GitHub Pages project site: https://<user>.github.io/<repo>/ */
const isGitHubPages = process.env.GITHUB_PAGES === "true";
const ghPagesBase = isGitHubPages ? `/${process.env.GITHUB_REPOSITORY_NAME ?? "daycraft-life-command"}/` : "/";

const prerenderRoutes = ["/", "/schedule", "/projects", "/analytics", "/assistant", "/settings", "/auth/callback"] as const;

export default defineConfig({
  vite: {
    base: ghPagesBase,
    server: {
      proxy: {
        "^/(.*/)?api/ollama": {
          target: "http://127.0.0.1:11434",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^.*\/api\/ollama/, "") || "/",
        },
      },
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    server: { entry: "server" },
    ...(isGitHubPages
      ? {
          prerender: {
            enabled: true,
            filter: (page: { path: string }) =>
              prerenderRoutes.includes(page.path as (typeof prerenderRoutes)[number]),
          },
          pages: prerenderRoutes.map((path) => ({ path, prerender: { enabled: true } })),
        }
      : {}),
  },
  // GitHub Pages serves static files only; skip Cloudflare Worker output for GH Pages CI builds.
  nitro: isGitHubPages ? false : undefined,
});
