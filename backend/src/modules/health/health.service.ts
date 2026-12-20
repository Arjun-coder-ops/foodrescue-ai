import mongoose from "mongoose";
import {
  getDatabaseStatus,
  isDatabaseConnected,
  type DatabaseConnectionState,
} from "../../config/database.js";

export interface HealthReport {
  httpStatus: 200 | 503;
  payload: {
    status: "ok" | "degraded";
    service: string;
    database: {
      status: DatabaseConnectionState;
      configured: boolean;
      pingOk: boolean;
    };
    uptimeSeconds: number;
    timestamp: string;
  };
}

export async function getHealthReport(): Promise<HealthReport> {
  const dbStatus = getDatabaseStatus();
  let pingOk = false;

  if (isDatabaseConnected() && mongoose.connection.db) {
    try {
      await mongoose.connection.db.admin().ping();
      pingOk = true;
    } catch {
      pingOk = false;
    }
  }

  const healthy = dbStatus.status === "connected" && pingOk;

  return {
    httpStatus: healthy ? 200 : 503,
    payload: {
      status: healthy ? "ok" : "degraded",
      service: "foodrescue-ai-backend",
      database: {
        status: pingOk ? dbStatus.status : "disconnected",
        configured: dbStatus.configured,
        pingOk,
      },
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  };
}
