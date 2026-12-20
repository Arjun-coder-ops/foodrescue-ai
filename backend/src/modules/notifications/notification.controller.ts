import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  defaultNotificationService,
  type NotificationService,
} from "./notification.service.js";
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from "./notification.validation.js";

function requireRecipientId(req: Request): string {
  if (!req.user) {
    throw new ApiError(401, "Authentication required.", "AUTH_REQUIRED");
  }
  return req.user.id;
}

export function createNotificationController(
  service: NotificationService = defaultNotificationService
) {
  return {
    listMyNotifications: asyncHandler(
      async (req: Request, res: Response) => {
        const recipientId = requireRecipientId(req);
        const query = listNotificationsQuerySchema.parse(req.query);
        const { notifications, pagination } =
          await service.listMyNotifications({
            recipientId,
            query,
          });

        res.status(200).json({
          success: true,
          data: notifications,
          meta: pagination,
        });
      }
    ),

    getUnreadCount: asyncHandler(async (req: Request, res: Response) => {
      const recipientId = requireRecipientId(req);
      const { unreadCount } = await service.getUnreadCount(recipientId);

      res.status(200).json({
        success: true,
        data: { unreadCount },
      });
    }),

    markAsRead: asyncHandler(async (req: Request, res: Response) => {
      const recipientId = requireRecipientId(req);
      const { notificationId } = notificationIdParamSchema.parse(req.params);
      const updated = await service.markAsRead({
        recipientId,
        notificationId,
      });

      res.status(200).json({
        success: true,
        data: updated,
      });
    }),

    markAllAsRead: asyncHandler(async (req: Request, res: Response) => {
      const recipientId = requireRecipientId(req);
      const result = await service.markAllAsRead(recipientId);

      res.status(200).json({
        success: true,
        data: result,
      });
    }),
  };
}
