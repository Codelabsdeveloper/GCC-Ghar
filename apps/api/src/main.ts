import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { env, integrationStatus } from "./config/env";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.setGlobalPrefix("api/v1");
  app.enableCors({ origin: env.WEB_ORIGIN.split(",").map((item) => item.trim()), credentials: true });
  app.use(helmet());
  app.use(cookieParser());
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle(`${env.BRAND_NAME} API`)
      .setDescription(`${env.BRAND_TAGLINE} Version 1 covers customers, providers, relationship managers, and administrators.`)
      .setVersion("1.0.0")
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup("api/docs", app, document);
  await app.listen(env.API_PORT);
  const integrations = integrationStatus();
  console.log(`${env.BRAND_NAME} API listening on ${env.API_PORT}`);
  console.log(`Integrations: ${JSON.stringify(integrations)}`);
}

bootstrap();
