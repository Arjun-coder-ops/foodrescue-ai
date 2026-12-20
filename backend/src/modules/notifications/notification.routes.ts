import { Router, type RequestHandler } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { createNotificationController } from "./notification.controller.js";
import {
  defaultNotificationService,
  type NotificationService,
} from "./notification.service.js";

export interface NotificationRouterDependencies {
  authMiddleware?: RequestHandler;
  notificationService?: NotificationService;
  controller?: ReturnType<typeof createNotificationController>;
}

export function createNotificationRouter(
  deps: NotificationRouterDependencies = {}
): Router {
  const router = Router();
  const auth = deps.authMiddleware ?? requireAuth();
  const controller =
    deps.controller ??
    createNotificationController(
      deps.notificationService ?? defaultNotificationService
    );

  router.use(auth);

  router.get("/", controller.listMyNotifications);
  router.get("/unread-count", controller.getUnreadCount);
  router.patch("/read-all", controller.markAllAsRead);
  router.patch("/:notificationId/read", controller.markAsRead);

  return router;
}

export const notificationRouter = createNotificationRouter();
