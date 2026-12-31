import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeClientRequest, isGeminiConfigured } from './server/analyzer.ts';
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from './server/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/status', (_req, res) => {
    res.json({
      configured: isGeminiConfigured(),
      maxInputChars: MAX_INPUT_CHARS,
      minInputChars: MIN_INPUT_CHARS,
    });
  });

  app.post('/api/analyze', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const rawRequest = body && typeof body === 'object' ? body.requestText : undefined;
    const rawOutputLanguage = body && typeof body === 'object' ? body.outputLanguage : undefined;

    const result = await analyzeClientRequest(rawRequest, rawOutputLanguage);
    if (result.ok) {
      res.status(200).json(result.data);
      return;
    }

    res.status(result.status).json(result.body);
  });

  // Handle malformed JSON payloads sent to the API
  app.use(
    (
      err: Error & { status?: number; type?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api/')) {
        if (err.type === 'entity.too.large') {
          res.status(413).json({
            error: 'The submitted request payload is too large.',
            code: 'INPUT_TOO_LONG',
            retryable: false,
          });
          return;
        }
        if (err instanceof SyntaxError && err.status === 400) {
          res.status(400).json({
            error: 'Invalid JSON payload sent to the server.',
            code: 'INVALID_INPUT',
            retryable: false,
          });
          return;
        }
        res.status(500).json({
          error: 'An unexpected server error occurred.',
          code: 'SERVER_ERROR',
          retryable: true,
        });
        return;
      }
      next(err);
    }
  );

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefReady server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BriefReady server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
