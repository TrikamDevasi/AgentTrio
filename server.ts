import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApiApp } from './server/app';
import { env, validateStartupEnv } from './server/config/env';
import { logger } from './server/utils/logger';

function resolveDistDir(): string {
  const cwdDist = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(path.join(cwdDist, 'index.html'))) {
    return cwdDist;
  }
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  return currentDir.endsWith(`${path.sep}dist`) ? currentDir : cwdDist;
}

async function startServer() {
  const { hasGeminiKey, model } = validateStartupEnv();
  if (!hasGeminiKey) {
    logger.warn(
      'Server',
      'GEMINI_API_KEY is missing or placeholder; /api/health reports degraded AI availability until configured.'
    );
  }

  const app = createApiApp();
  const distDir = resolveDistDir();
  const runningBundledServer = fileURLToPath(import.meta.url).endsWith(`${path.sep}server.mjs`);
  const isProduction = env.NODE_ENV === 'production' || runningBundledServer;

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(path.join(distDir, 'index.html'))) {
      throw new Error(
        `Production frontend bundle not found at ${distDir}. Run "npm run build" before "npm start".`
      );
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(env.PORT, '0.0.0.0', () => {
    logger.info(
      'Server',
      `Agent Trio server listening on http://0.0.0.0:${env.PORT} (${isProduction ? 'production' : 'development'}, model=${model})`
    );
  });
}

startServer().catch((err) => {
  logger.error('Server', 'Failed to start Agent Trio server', err);
  process.exit(1);
});
