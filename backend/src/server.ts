import type { Server } from "node:http";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { createServerLifecycle } from "./config/lifecycle.js";
import { createEscalationWorker } from "./modules/matching/escalation.worker.js";

async function bootstrap(): Promise<void> {
  const escalationWorker = createEscalationWorker({
    pollIntervalMs: env.escalation.pollIntervalMs,
  });

  const lifecycle = createServerLifecycle({
    connectDb: () => connectDatabase(env.mongodbUri),
    disconnectDb: disconnectDatabase,
    startHttpServer: () =>
      new Promise<Server>((resolve) => {
        const app = createApp();
        const httpServer = app.listen(env.port, () => {
          console.info(
            `[server] FoodRescue AI backend listening on port ${env.port} (${env.nodeEnv})`
          );
          resolve(httpServer);
        });
      }),
    closeHttpServer: (httpServer) =>
      new Promise<void>((resolve, reject) => {
        httpServer.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      }),
    worker: escalationWorker,
  });

  const handleShutdownSignal = async (signal: string): Promise<void> => {
    console.info(`[server] Received ${signal}. Starting graceful shutdown...`);

    const forceExitTimer = setTimeout(() => {
      console.error("[server] Graceful shutdown timed out. Forcing exit.");
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    try {
      await lifecycle.shutdown();
      clearTimeout(forceExitTimer);
      process.exit(0);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Unknown shutdown error";
      console.error(`[server] Error during shutdown: ${message}`);
      clearTimeout(forceExitTimer);
      process.exit(1);
    }
  };

  await lifecycle.start();

  process.on("SIGINT", () => {
    void handleShutdownSignal("SIGINT");
  });

  process.on("SIGTERM", () => {
    void handleShutdownSignal("SIGTERM");
  });

  process.on("unhandledRejection", (reason: unknown) => {
    const message =
      reason instanceof Error ? reason.message : "Unhandled promise rejection";
    console.error(`[process] Unhandled rejection: ${message}`);
  });

  process.on("uncaughtException", (error: Error) => {
    console.error(`[process] Uncaught exception: ${error.message}`);
    void handleShutdownSignal("uncaughtException");
  });
}

void bootstrap();
