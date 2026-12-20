import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { useNgoApi } from "@/hooks/useNgoApi";
import { formatDonorApiError } from "@/services/donor-api";
import {
  createNotificationApiClient,
  type NotificationApiClient,
} from "@/services/notifications-api";
import type { NgoApiClient } from "@/services/ngo-api";
import type { BackendNotification } from "@/types/ngo-api";

export function resolveNgoNotificationRoute(
  notification: BackendNotification
): string {
  switch (notification.relatedEntityType) {
    case "food_offer":
      return `/ngo/offers/${notification.relatedEntityId}`;
    case "food_rescue":
      return "/pickups";
    case "ngo":
      return "/ngo";
    default:
      return "/ngo";
  }
}

export function resolveVolunteerNotificationRoute(
  notification: BackendNotification
): string {
  switch (notification.relatedEntityType) {
    case "food_rescue":
      return "/volunteer";
    default:
      return "/volunteer";
  }
}

export interface NotificationCenterPopoverProps {
  readonly notificationApi?: NotificationApiClient;
  readonly ariaLabelPrefix?: string;
  readonly emptyText?: string;
  readonly resolveRoute?: (notification: BackendNotification) => string;
}

export function NotificationCenterPopover(
  props: NotificationCenterPopoverProps = {}
) {
  const { getAccessToken, refreshSession } = useAuth();
  const defaultClient = useMemo(
    () =>
      createNotificationApiClient({
        getAccessToken,
        onUnauthorized: () => {
          void refreshSession();
        },
      }),
    [getAccessToken, refreshSession]
  );

  const client = props.notificationApi ?? defaultClient;
  const ariaLabelPrefix = props.ariaLabelPrefix ?? "Notifications";
  const emptyText = props.emptyText ?? "No notifications yet.";
  const resolveRoute = props.resolveRoute ?? (() => "/overview");

  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<BackendNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await client.getUnreadNotificationCount();
      setUnreadCount(res.unreadCount);
    } catch {
      // Unread badge fetch errors are surfaced when opening the panel
    }
  }, [client]);

  const loadNotifications = useCallback(
    async (filterUnread: boolean) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const [listRes, countRes] = await Promise.all([
          client.listNotifications({
            page: 1,
            limit: 10,
            unreadOnly: filterUnread,
          }),
          client.getUnreadNotificationCount(),
        ]);
        setNotifications(listRes.notifications);
        setUnreadCount(countRes.unreadCount);
      } catch (error: unknown) {
        setErrorMessage(formatDonorApiError(error));
      } finally {
        setLoading(false);
      }
    },
    [client]
  );

  useEffect(() => {
    let cancelled = false;
    async function loadInitialCount() {
      try {
        const res = await client.getUnreadNotificationCount();
        if (!cancelled) {
          setUnreadCount(res.unreadCount);
        }
      } catch {
        // Unread badge fetch errors are surfaced when opening the panel
      }
    }
    void loadInitialCount();
    return () => {
      cancelled = true;
    };
  }, [client]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications(unreadOnly);
    }
  };

  const handleMarkRead = async (notificationId: string) => {
    if (markingId) return;
    setMarkingId(notificationId);
    try {
      const updated = await client.markNotificationRead(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? updated : n))
      );
      await refreshUnreadCount();
    } catch (error: unknown) {
      toast.error(formatDonorApiError(error));
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await client.markAllNotificationsRead();
      const nowIso = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) => (n.readAt ? n : { ...n, readAt: nowIso }))
      );
      await refreshUnreadCount();
      toast.success("All notifications marked read");
    } catch (error: unknown) {
      toast.error(formatDonorApiError(error));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={`${ariaLabelPrefix} (${unreadCount} unread)`}
          />
        }
      >
        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="tabular-nums">{unreadCount}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">
            Notifications
          </span>
          <div className="flex items-center gap-1.5">
            <Badge variant="secondary">{unreadCount} unread</Badge>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Refresh notifications"
              onClick={() => void loadNotifications(unreadOnly)}
              disabled={loading}
            >
              <RefreshCw
                className={loading ? "h-3 w-3 animate-spin" : "h-3 w-3"}
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            size="sm"
            variant={unreadOnly ? "secondary" : "ghost"}
            onClick={() => {
              const next = !unreadOnly;
              setUnreadOnly(next);
              void loadNotifications(next);
            }}
          >
            {unreadOnly ? "Showing unread" : "Unread only"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={markingAll || unreadCount === 0}
            onClick={() => void handleMarkAllRead()}
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mark all read</span>
          </Button>
        </div>

        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : errorMessage ? (
          <div className="space-y-2 rounded-md border border-destructive/40 p-2.5 text-xs text-destructive">
            <p>{errorMessage}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadNotifications(unreadOnly)}
            >
              Retry
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            {unreadOnly ? "No unread notifications." : emptyText}
          </p>
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className="space-y-1.5 rounded-md border border-border bg-muted/35 p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={resolveRoute(notif)}
                    onClick={() => setOpen(false)}
                    className="font-medium text-foreground hover:text-forest hover:underline"
                  >
                    {notif.title}
                  </Link>
                  {!notif.readAt ? (
                    <Badge variant="primary" className="shrink-0">
                      New
                    </Badge>
                  ) : null}
                </div>
                <p className="text-muted-foreground">{notif.message}</p>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{new Date(notif.createdAt).toLocaleString()}</span>
                  {!notif.readAt ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={markingId === notif.id}
                      onClick={() => void handleMarkRead(notif.id)}
                    >
                      Mark read
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export interface NgoNotificationPopoverProps {
  readonly ngoApi?: NgoApiClient;
}

export function NgoNotificationPopover(
  props: NgoNotificationPopoverProps = {}
) {
  const defaultNgoApi = useNgoApi();
  const ngoApi = props.ngoApi ?? defaultNgoApi;

  return (
    <NotificationCenterPopover
      notificationApi={ngoApi}
      ariaLabelPrefix="NGO notifications"
      emptyText="No NGO notifications yet."
      resolveRoute={resolveNgoNotificationRoute}
    />
  );
}

export interface VolunteerNotificationPopoverProps {
  readonly volunteerApi?: NotificationApiClient;
}

export function VolunteerNotificationPopover(
  props: VolunteerNotificationPopoverProps = {}
) {
  return (
    <NotificationCenterPopover
      notificationApi={props.volunteerApi}
      ariaLabelPrefix="Volunteer notifications"
      emptyText="No volunteer notifications yet."
      resolveRoute={resolveVolunteerNotificationRoute}
    />
  );
}
