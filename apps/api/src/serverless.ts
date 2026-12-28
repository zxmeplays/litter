/**
 * Serverless entry, used on Vercel (see tools/vercel/build.mjs).
 *
 * There is no process that stays up between requests, so what the server does
 * on a timer happens here when a request arrives and it is due: picking up
 * settings another instance saved, and publishing scheduled posts.
 */
import "reflect-metadata";
import type { IncomingMessage, ServerResponse } from "http";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { configureApp } from "./app.setup";
import { InstanceSettingsService } from "./instance/instance-settings.service";
import { ScheduledPostsService } from "./posts/scheduled-posts.service";

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

const CHORES_EVERY_MS = 30_000;

let starting: Promise<{ handle: Handler; chores: () => Promise<void> }> | undefined;

async function start() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ["error", "warn"],
  });
  configureApp(app);
  await app.init();

  const settings = app.get(InstanceSettingsService);
  const scheduled = app.get(ScheduledPostsService);
  let last = Date.now();
  let running: Promise<void> | undefined;

  return {
    handle: app.getHttpAdapter().getInstance() as Handler,
    chores: async () => {
      if (Date.now() - last >= CHORES_EVERY_MS) {
        last = Date.now();
        running = Promise.all([settings.reload(), scheduled.publishDue()])
          .then(() => undefined)
          .finally(() => (running = undefined));
      }
      await running;
    },
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  starting ??= start();
  try {
    const { handle, chores } = await starting;
    await chores();
    handle(req, res);
  } catch (error) {
    // Try again on the next request rather than keeping a failed start.
    starting = undefined;
    console.error("Request could not be handled:", error);
    if (!res.headersSent) {
      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json");
      res.end('{"message":"Litter is starting up. Try again in a moment."}');
    }
  }
}
