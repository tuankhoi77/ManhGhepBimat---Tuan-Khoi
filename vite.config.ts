import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    build: {
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      modulePreload: false,
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Bundles all generated CSS & JS into one single self-contained index.html
      // (both dist/index.html and standalone/index.html)
      {
        name: 'bundle-single-index-html',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const htmlPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(htmlPath)) {
            return;
          }

          let html = fs.readFileSync(htmlPath, 'utf8');

          const resolveSafeDistAsset = (rawHref: string): string | null => {
            const cleaned = rawHref.replace(/^\.?\//, '').split('?')[0].split('#')[0];
            if (!cleaned) return null;
            const resolved = path.resolve(distDir, cleaned);
            if (!resolved.startsWith(distDir + path.sep) || !fs.existsSync(resolved)) {
              return null;
            }
            return resolved;
          };

          // Remove modulepreload hints
          html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');

          // Inline all stylesheet <link> tags into <style>
          html = html.replace(
            /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
            (match, href: string) => {
              const assetPath = resolveSafeDistAsset(href);
              if (!assetPath) return match;
              const css = fs.readFileSync(assetPath, 'utf8').replace(/<\/style/gi, '<\\/style');
              return `<style>${css}</style>`;
            }
          );

          // Inline all module <script src="..."> tags into inline <script type="module">
          html = html.replace(
            /<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
            (match, src: string) => {
              const assetPath = resolveSafeDistAsset(src);
              if (!assetPath) return match;
              const js = fs.readFileSync(assetPath, 'utf8').replace(/<\/script/gi, '<\\/script');
              return `<script type="module">${js}</script>`;
            }
          );

          // Write back single-file dist/index.html
          fs.writeFileSync(htmlPath, html, 'utf8');

          // Remove external dist/assets directory so dist/ contains only 1 index.html
          const distAssetsDir = path.join(distDir, 'assets');
          if (fs.existsSync(distAssetsDir)) {
            fs.rmSync(distAssetsDir, {recursive: true, force: true});
          }

          // Also write a copy to standalone/index.html for direct access & download
          const standaloneDir = path.resolve(__dirname, 'standalone');
          fs.mkdirSync(standaloneDir, {recursive: true});
          fs.writeFileSync(path.join(standaloneDir, 'index.html'), html, 'utf8');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
