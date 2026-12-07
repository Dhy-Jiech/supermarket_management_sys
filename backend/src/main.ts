import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { ganStaticUploads } from './common/utils/upload-anh.util';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  // Cho phép payload JSON lớn (tối đa 50MB) để gửi nhiều ảnh mẫu huấn luyện Camera AI (tối đa 12 ảnh)
  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ extended: true, limit: '50mb' }));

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

  // 3. Cấu hình CORS (hỗ trợ trình duyệt web, mạng LAN nội bộ và Electron Desktop app keymart:// / file://)
  const danhSachOriginCauHinh = process.env.CORS_ORIGINS
    ?.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const laMoiTruongProd = process.env.NODE_ENV === 'production';
  const regexOriginCucBoHoacLan =
    /^https?:\/\/(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/i;

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (origin.startsWith('keymart://') || origin.startsWith('app://') || origin === 'null') {
        return callback(null, true);
      }
      if (
        !danhSachOriginCauHinh ||
        danhSachOriginCauHinh.length === 0 ||
        danhSachOriginCauHinh.includes('*')
      ) {
        return callback(null, true);
      }
      if (danhSachOriginCauHinh.includes(origin)) {
        return callback(null, true);
      }
      if (!laMoiTruongProd && regexOriginCucBoHoacLan.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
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
