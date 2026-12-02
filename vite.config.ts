// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: {
    plugins: [
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        filename: "sw.js",
        outDir: "dist/client",
        devOptions: { enabled: false },
        workbox: {
          // Every page's code is stored on the device so any screen opens without internet.
          // Images stay out: one failed file aborts the whole install, and 5 MB of pictures made
          // it fail on weak mobile connections. They are stored when first shown instead.
          globPatterns: ["**/*.{js,css,woff2,webmanifest}", "icons/*.png", "favicon.png"],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
              options: {
                networkTimeoutSeconds: 5,
                plugins: [
                  {
                    // A screen never stored on this device (such as one sale's details) opens from the
                    // stored app page: the app's pages are drawn on the device from the address.
                    handlerDidError: async ({ request }) =>
                      /^\/(app|admin|dashboard)(\/|$)/.test(new URL(request.url).pathname)
                        ? (await caches.match("/app")) ?? (await caches.match("/login"))
                        : undefined,
                  },
                ],
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/assets/"),
              handler: "CacheFirst",
              options: { cacheName: "sahlapos-hashed-assets" },
            },
            {
              // Uploaded pictures such as the logo live outside /assets/ and never change.
              urlPattern: ({ request, url, sameOrigin }) =>
                sameOrigin && request.destination === "image" && url.pathname.startsWith("/__l5e/assets-v1/"),
              handler: "CacheFirst",
              options: { cacheName: "sahlapos-uploaded-images" },
            },
          ],
        },
      }),
    ],
  },
});
