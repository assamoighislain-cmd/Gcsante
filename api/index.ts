import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApiApp } from './_app.ts';

let cachedAppPromise: Promise<Express> | null = null;

function getApiApp(): Promise<Express> {
  if (!cachedAppPromise) {
    cachedAppPromise = createApiApp().catch((err) => {
      cachedAppPromise = null;
      throw err;
    });
  }
  return cachedAppPromise;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  try {
    const app = await getApiApp();
    await new Promise<void>((resolve, reject) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      res.once('error', reject);
      app(req as never, res as never);
    });
  } catch (err) {
    console.error('GCsanté Vercel API handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'Erreur interne du serveur. Veuillez réessayer.',
        })
      );
    }
  }
}
