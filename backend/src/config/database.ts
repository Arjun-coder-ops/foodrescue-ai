import mongoose from "mongoose";

export type DatabaseConnectionState =
  | "connected"
  | "connecting"
  | "disconnected"
  | "disconnecting";

export interface DatabaseStatus {
  status: DatabaseConnectionState;
  readyState: number;
  configured: boolean;
}

let listenersRegistered = false;
let uriConfigured = false;

function sanitizeErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error ? error.message : "Unknown database error";
  return raw.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, "[REDACTED_MONGODB_URI]");
}

function registerConnectionListeners(): void {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on("connected", () => {
    console.info("[database] Connected to MongoDB Atlas.");
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[database] Disconnected from MongoDB Atlas.");
  });

  mongoose.connection.on("error", (error: unknown) => {
    console.error(
      `[database] Connection error: ${sanitizeErrorMessage(error)}`
    );
  });
}

export async function connectDatabase(uri?: string): Promise<boolean> {
  uriConfigured = Boolean(uri);

  if (!uri) {
    console.warn(
      "[database] MONGODB_URI is not set. Server will run without an active MongoDB connection."
    );
    return false;
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    return true;
  } catch (error: unknown) {
    console.error(
      `[database] Initial connection failed: ${sanitizeErrorMessage(error)}`
    );
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus(): DatabaseStatus {
  const readyState = mongoose.connection.readyState;

  let status: DatabaseConnectionState = "disconnected";
  if (readyState === 1) {
    status = "connected";
  } else if (readyState === 2) {
    status = "connecting";
  } else if (readyState === 3) {
    status = "disconnecting";
  }

  return {
    status,
    readyState,
    configured: uriConfigured,
  };
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
