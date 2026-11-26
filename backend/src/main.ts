import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ganStaticUploads } from './common/utils/upload-anh.util';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  // 0. Phục vụ thư mục tĩnh /uploads/... (ảnh sản phẩm & bộ ảnh dự phòng danh mục KeyMart)
  ganStaticUploads(app.getHttpAdapter().getInstance());

  // 1. Tiền tố API v1 theo quy định
  app.setGlobalPrefix('api/v1');

  // 2. Tự động kiểm tra tính hợp lệ của DTO
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  // 3. Cấu hình CORS
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || true,
    credentials: true,
  });

  // 4. Tài liệu OpenAPI Swagger theo tiêu chí DoD 4
  const config = new DocumentBuilder()
    .setTitle('Hệ Thống Quản Lý Siêu Thị Mini - API')
    .setDescription('Đặc tả REST API chuẩn cho POS và Trang Quản trị theo SRS v0.1')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Nhập JWT Access Token',
      },
      'JWT-auth',
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'x-token-duyet',
        in: 'header',
        description: 'Token PIN phê duyệt thao tác nhạy cảm (hiệu lực 2 phút)',
      },
      'X-Token-Duyet',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
  SwaggerModule.setup('api/tai-lieu', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Ứng dụng Siêu thị Mini Backend đang chạy trên cổng ${port}`);
  console.log(`Tài liệu OpenAPI Swagger sẵn sàng tại: http://localhost:${port}/api/docs và http://localhost:${port}/api/tai-lieu`);
}
bootstrap();
