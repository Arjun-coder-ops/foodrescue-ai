import cors, { type CorsOptions } from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorMiddleware } from "./middleware/error.middleware.js";
import { notFoundMiddleware } from "./middleware/not-found.middleware.js";
import {
  createApiV1Router,
  type ApiRouterDependencies,
} from "./routes/index.js";
import { ApiError } from "./utils/apiError.js";

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser clients (curl, health probes, server-to-server)
    if (!origin) {
      callback(null, true);
      return;
    }

    if (env.frontendOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(
      new ApiError(403, `Origin not allowed by CORS: ${origin}`, "CORS_FORBIDDEN")
    );
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

export function createApp(deps?: ApiRouterDependencies): express.Express {
  const app = express();

  app.disable("x-powered-by");

  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  app.use("/api/v1", createApiV1Router(deps));

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
