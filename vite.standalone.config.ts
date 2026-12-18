import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { transformSync } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * Post-processes the single-file HTML emitted by vite-plugin-singlefile so it
 * runs reliably both via double-click (file://) and when hosted on any web server:
 * - Converts the inlined ES bundle to a classic self-contained IIFE
 *   <script data-yarumo-bundle="true"> placed right before </body> (after <div id="root"></div>),
 *   removing type="module" and crossorigin so browsers never block execution under file:// policies.
 * - Uses index-based slicing (never String.prototype.replace with string replacement) so
 *   dollar-sign sequences ($&, $', $`) in minified JS/GLSL are never corrupted.
 * - Writes the finished file to public/especimen-yarumo-interactivo.html.
 */
function finalizeStandaloneHtmlPlugin(): Plugin {
  const rootDir = import.meta.dirname;
  const outDir = path.resolve(rootDir, '.standalone-dist');
  const targetFile = path.resolve(rootDir, 'public/especimen-yarumo-interactivo.html');

  return {
    name: 'finalize-standalone-html',
    apply: 'build',
    enforce: 'post',
    closeBundle(error?: Error): void {
      if (error) return;
      const builtHtmlPath = path.join(outDir, 'index.html');
      if (!fs.existsSync(builtHtmlPath)) {
        throw new Error('Standalone build did not produce index.html');
      }

      let html = fs.readFileSync(builtHtmlPath, 'utf-8');

      // Remove any leftover modulepreload hints or crossorigin attributes on inline <style>
      html = html.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');
      html = html.replace(/<style([^>]*?)\s+crossorigin(?:=["'][^"']*["'])?([^>]*)>/gi, '<style$1$2>');

      // Extract the inlined JS bundle emitted by vite-plugin-singlefile
      const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
      let bundleCode = '';
      html = html.replace(scriptRegex, (fullMatch, attrs: string, content: string) => {
        if (/\bsrc\s*=/.test(attrs)) return fullMatch;
        if (content.trim().length > bundleCode.length) {
          bundleCode = content;
          return '';
        }
        return fullMatch;
      });

      if (bundleCode.length < 50_000) {
        throw new Error(`Expected full inlined JS bundle, got only ${bundleCode.length} bytes`);
      }

      // Wrap/convert to classic IIFE so it runs without type="module" on file:// and http(s)://
      const transformed = transformSync(bundleCode, {
        loader: 'js',
        format: 'iife',
        target: 'es2020',
        charset: 'utf8',
        minify: true,
        legalComments: 'none',
      });

      // Escape closing script / HTML comment sequences inside JS safely
      const safeJs = transformed.code
        .replace(/<\/script>/gi, '<\\/script>')
        .replace(/<!--/g, '\\x3C!--')
        .trim();

      const scriptTag = `<script data-yarumo-bundle="true">${safeJs}</script>`;
      const bodyCloseIdx = html.lastIndexOf('</body>');
      if (bodyCloseIdx !== -1) {
        html = `${html.slice(0, bodyCloseIdx)}${scriptTag}\n${html.slice(bodyCloseIdx)}`;
      } else {
        html = `${html}\n${scriptTag}`;
      }

      fs.mkdirSync(path.dirname(targetFile), { recursive: true });
      fs.writeFileSync(targetFile, html, 'utf-8');
      fs.rmSync(outDir, { recursive: true, force: true });
    },
  };
}

export default defineConfig(() => {
  const rootDir = import.meta.dirname;
  return {
    base: './',
    publicDir: false as const,
    plugins: [
      react(),
      tailwindcss(),
      viteSingleFile({ removeViteModuleLoader: true }),
      finalizeStandaloneHtmlPlugin(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    build: {
      outDir: '.standalone-dist',
      emptyOutDir: true,
      target: 'es2020',
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
    },
  };
});
