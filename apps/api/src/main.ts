import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { configureHttp } from './configure-http';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureHttp(app);

  const port = process.env.API_PORT || 4000;
  await app.listen(port);
  console.log(`SIM Klinik API running on http://localhost:${port}/api/v1`);
}

bootstrap();
