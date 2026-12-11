import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import cookieParser from "cookie-parser";
import express from "express";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true, limit: "4mb" }));
app.use(cookieParser());

  app.enableCors({
  origin: ["http://127.0.0.1:5173", "http://localhost:5173"],
  credentials: true,
});

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle("WayShare API")
    .setDescription("REST API приложения WayShare")
    .setVersion("1.0")
    .addBearerAuth(
  {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
  },
  "access-token",
)
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, swaggerDocument);

  await app.listen(3000, "127.0.0.1");
}

void bootstrap();