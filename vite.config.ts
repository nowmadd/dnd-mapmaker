/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage } from 'node:http';
import { handleDeleteAsset, handleSignUpload, type ApiResult } from './api/_lib.ts';

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch { resolve({}); }
    });
  });
}

/** Serves /api/* locally during `npm run dev` with the same logic as the Vercel functions. */
function localApi(env: Record<string, string>): Plugin {
  const routes: Record<string, (body: any) => ApiResult | Promise<ApiResult>> = {
    '/api/sign-upload': (b) => handleSignUpload(b, env),
    '/api/delete-asset': (b) => handleDeleteAsset(b, env),
  };
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = req.url && routes[req.url.split('?')[0]];
        if (!route) return next();
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end(JSON.stringify({ error: 'Method not allowed' }));
        }
        const result = await route(await readJson(req));
        res.statusCode = result.status;
        res.end(JSON.stringify(result.json));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), localApi(env)],
    test: { environment: 'node' },
  };
});
