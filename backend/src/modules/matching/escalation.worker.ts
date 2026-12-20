import { env } from "../../config/env.js";
import {
  escalationService,
  type EscalationCycleSummary,
  type EscalationLogger,
} from "./escalation.service.js";

export interface EscalationWorkerDependencies {
  pollIntervalMs?: number;
  runCycle?: () => Promise<EscalationCycleSummary>;
  logger?: EscalationLogger;
}

export interface EscalationWorker {
  start(): boolean;
  stop(): Promise<void>;
  runOnce(): Promise<EscalationCycleSummary | null>;
  isRunning(): boolean;
  isCycleInFlight(): boolean;
}

const defaultLogger: EscalationLogger = {
  info: (msg) => console.info(msg),
  warn: (msg) => console.warn(msg),
  error: (msg) => console.error(msg),
};

export function createEscalationWorker(
  deps: EscalationWorkerDependencies = {}
): EscalationWorker {
  const pollIntervalMs = deps.pollIntervalMs ?? env.escalation.pollIntervalMs;
  const runCycle = deps.runCycle ?? (() => escalationService.runEscalationCycle());
  const logger = deps.logger ?? defaultLogger;

  let timer: ReturnType<typeof setInterval> | null = null;
  let inFlightCycle: Promise<EscalationCycleSummary | null> | null = null;
  let isStopped = false;

  async function runOnce(): Promise<EscalationCycleSummary | null> {
    if (inFlightCycle !== null) {
      return null;
    }

    const cyclePromise = (async (): Promise<EscalationCycleSummary | null> => {
      try {
        return await runCycle();
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Unknown worker error";
        logger.error(
          JSON.stringify({
            module: "escalation_worker",
            event: "worker_poll_failed",
            message,
          })
        );
        return null;
      } finally {
        inFlightCycle = null;
      }
    })();

    inFlightCycle = cyclePromise;
    return cyclePromise;
  }

  return {
    start(): boolean {
      if (timer !== null) {
        return false;
      }

      isStopped = false;
      timer = setInterval(() => {
        if (isStopped) return;
        void runOnce();
      }, pollIntervalMs);

      if (typeof timer.unref === "function") {
        timer.unref();
      }

      logger.info(
        JSON.stringify({
          module: "escalation_worker",
          event: "worker_started",
          pollIntervalMs,
        })
      );
      return true;
    },

    async stop(): Promise<void> {
      isStopped = true;
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }

      if (inFlightCycle !== null) {
        await inFlightCycle;
      }

      logger.info(
        JSON.stringify({
          module: "escalation_worker",
          event: "worker_stopped",
        })
      );
    },

    runOnce,

    isRunning(): boolean {
      return timer !== null;
    },

    isCycleInFlight(): boolean {
      return inFlightCycle !== null;
    },
  };
}
