import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1');
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Ứng dụng Siêu thị Mini Backend đang chạy trên cổng ${port}`);
}
bootstrap();
