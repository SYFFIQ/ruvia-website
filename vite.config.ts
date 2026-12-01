import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import netlify from '@netlify/vite-plugin';
import { getDatabase } from '@netlify/database';
import { applyMigrations } from '@netlify/database-dev';

// `npm run dev`   -> the shop at http://localhost:5173, Ruvia Admin at /admin.html, the API
//                    (netlify/functions) at /api and a local database, all from the Netlify plugin.
// `npm run build` -> the shop and the admin in /dist; Netlify bundles netlify/functions itself.

const MIGRATIONS = resolve(__dirname, 'netlify/database/migrations');

/**
 * Netlify applies database migrations on deploy. Locally, this applies any new ones
 * as soon as the Netlify plugin has started the local database, so `npm run dev`
 * is all a teammate needs (no Netlify CLI).
 */
function localMigrations(): Plugin {
  return {
    name: 'ruvia-local-migrations',
    apply: 'serve',
    configureServer(server) {
      const log = server.config.logger;
      const state = resolve(__dirname, '.netlify/state.json');
      const started = Date.now();
      const attempt = async () => {
        let url: string | undefined;
        try {
          url = JSON.parse(readFileSync(state, 'utf8')).dbConnectionString;
        } catch {
          /* not written yet */
        }
        if (!url) return retry();
        const db = getDatabase({ connectionString: url });
        const pool = db.pool as unknown as { query: (sql: string, p?: unknown[]) => Promise<{ rows: unknown[] }>; connect: () => Promise<{ query: (sql: string, p?: unknown[]) => Promise<{ rows: unknown[] }>; release: () => void }>; end: () => Promise<void> };
        try {
          const applied = await applyMigrations(
            {
              exec: (sql) => pool.query(sql),
              query: async <T,>(sql: string, params?: unknown[]) => ({ rows: (await pool.query(sql, params)).rows as T[] }),
              transaction: async (fn) => {
                const client = await pool.connect();
                const tx = { exec: (sql: string) => client.query(sql), query: async <T,>(sql: string, params?: unknown[]) => ({ rows: (await client.query(sql, params)).rows as T[] }) };
                try {
                  await client.query('BEGIN');
                  const out = await fn(tx);
                  await client.query('COMMIT');
                  return out;
                } catch (e) {
                  await client.query('ROLLBACK');
                  throw e;
                } finally {
                  client.release();
                }
              },
            },
            MIGRATIONS,
          );
          log.info(applied.length ? `  Local database: applied ${applied.join(', ')}` : '  Local database: up to date');
        } catch (e) {
          // A connection string left over from an earlier run: wait for the new one.
          if (Date.now() - started < 60_000) return retry();
          log.error(`  Local database: migrations not applied (${String(e)})`);
        } finally {
          await pool.end().catch(() => undefined);
        }
      };
      const retry = () => void (Date.now() - started < 60_000 && setTimeout(attempt, 500));
      setTimeout(attempt, 500);
    },
  };
}

export default defineConfig(({ mode }) => {
  // Server-side settings (ADMIN_SEED_PASSWORD, STRIPE_SECRET_KEY, ...) from a local .env file.
  // Only VITE_-prefixed values ever reach the browser bundle, and none are used.
  for (const [k, v] of Object.entries(loadEnv(mode, __dirname, ''))) process.env[k] ??= v;
  return {
    base: '/',
    plugins: [
      react(),
      // Only what Ruvia uses: functions, the database, env variables, headers. Edge functions,
      // the AI gateway, Blobs, images and geolocation stay off (they need Deno or network calls).
      netlify({
        edgeFunctions: { enabled: false },
        aiGateway: { enabled: false },
        blobs: { enabled: false },
        images: { enabled: false },
        geolocation: { enabled: false },
      }),
      localMigrations(),
    ],
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 1600,
      rollupOptions: { input: { shop: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin.html') } },
    },
    css: {
      preprocessorOptions: {
        scss: {
          // Bootstrap 5.3 still uses older Sass syntax; hide its library warnings.
          quietDeps: true,
          silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'],
        },
      },
    },
  };
});
