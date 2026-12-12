import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { isIP } from 'node:net';

export function configureHttp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  const production = config.get<string>('NODE_ENV') === 'production';
  const origins = (config.get<string>('CORS_ALLOWED_ORIGINS') ??
    (production ? '' : 'http://localhost:3000,http://127.0.0.1:3000'))
    .split(',').map((value) => value.trim()).filter(Boolean);

  for (const origin of origins) {
    const parsed = new URL(origin);
    if (origin !== parsed.origin || !(production ? ['https:'] : ['https:', 'http:']).includes(parsed.protocol)) {
      throw new Error('CORS_ALLOWED_ORIGINS must contain exact web origins (HTTPS in production).');
    }
  }

  const proxyCidrs = (config.get<string>('TRUSTED_PROXY_CIDRS') ?? '')
    .split(',').map((value) => value.trim()).filter(Boolean);
  for (const entry of proxyCidrs) {
    const [address, mask, ...extra] = entry.split('/');
    const version = isIP(address);
    if (!version || extra.length || (mask !== undefined &&
        (!/^\d+$/.test(mask) || Number(mask) < 1 || Number(mask) > (version === 4 ? 32 : 128)))) {
      throw new Error('TRUSTED_PROXY_CIDRS must contain specific proxy IP addresses or CIDRs.');
    }
  }

  app.setGlobalPrefix('api/v1');
  app.set('trust proxy', proxyCidrs.length ? proxyCidrs : false);
  app.use(helmet({
    strictTransportSecurity: production,
    crossOriginResourcePolicy: { policy: 'same-site' },
  }));
  // CORS controls response access. Reject untrusted browser origins before any route can mutate state.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.headers.origin && !origins.includes(req.headers.origin)) {
      res.status(403).json({ statusCode: 403, message: 'Origin tidak diizinkan' });
      return;
    }
    next();
  });
  app.enableCors({
    origin: origins,
    credentials: true,
    allowedHeaders: ['Authorization', 'Content-Type', 'If-Match', 'Idempotency-Key'],
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
}
