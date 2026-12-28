import { ValidationPipe } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import helmet from "helmet";

/** HTTP configuration shared by the long-running server and the serverless entry. */
export function configureApp(app: NestExpressApplication) {
  // Always behind a proxy on this host or a private network. Without this every
  // visitor has the proxy's address, and they all share one rate limit.
  app.set("trust proxy", ["loopback", "linklocal", "uniquelocal"]);

  app.use(helmet({
    contentSecurityPolicy: false, // adjusted by Caddy / frontend
  }));
  app.use(cookieParser());

  app.enableCors({
    origin: process.env.INSTANCE_URL || true,
    credentials: true,
  });

  app.setGlobalPrefix("api");
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
