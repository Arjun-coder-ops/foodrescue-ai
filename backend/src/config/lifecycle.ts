import type { Server } from "node:http";
import type { EscalationWorker } from "../modules/matching/escalation.worker.js";

export interface ServerRuntimeDependencies {
  connectDb: () => Promise<boolean>;
  disconnectDb: () => Promise<void>;
  startHttpServer: () => Promise<Server>;
  closeHttpServer: (server: Server) => Promise<void>;
  worker: EscalationWorker;
}

export function createServerLifecycle(deps: ServerRuntimeDependencies) {
  let server: Server | null = null;
  let isShuttingDown = false;

  return {
    async start(): Promise<{ dbConnected: boolean; workerStarted: boolean }> {
      const dbConnected = await deps.connectDb();
      server = await deps.startHttpServer();

      let workerStarted = false;
      if (dbConnected) {
        workerStarted = deps.worker.start();
      } else {
        console.warn(
          "[server] Skipping escalation worker startup because database is not connected."
        );
      }

      return { dbConnected, workerStarted };
    },

    async shutdown(): Promise<void> {
      if (isShuttingDown) return;
      isShuttingDown = true;

      if (server) {
        await deps.closeHttpServer(server);
        server = null;
        console.info("[server] HTTP server closed.");
      }

      await deps.worker.stop();
      await deps.disconnectDb();
      console.info("[server] Database connection closed.");
    },
  };
}
