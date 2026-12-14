import { useEffect, useRef } from "react";
import type { Socket } from "socket.io-client";
import { getApiBaseUrl } from "@/shared/api/client";
import { useNotificationStore } from "../store/useNotificationStore";
import {
  mapBackendNotificationToItem,
  type BackendNotificationDto,
} from "../api/notificationMapper";
import { notificationApi } from "../api/notificationApi";
import { messagesApi } from "@/shared/api";
import type { DirectMessageDto } from "@/shared/api/types";
import { useMessagesStore } from "@/features/messages/store/useMessagesStore";

let activeNotificationSocket: Socket | null = null;
type NotificationSocketListener = (socket: Socket | null) => void;
const notificationSocketListeners = new Set<NotificationSocketListener>();

function setActiveNotificationSocket(next: Socket | null): void {
  if (activeNotificationSocket === next) return;
  activeNotificationSocket = next;
  for (const listener of notificationSocketListeners) {
    listener(next);
  }
}

export function getActiveNotificationSocket(): Socket | null {
  return activeNotificationSocket;
}

export function subscribeNotificationSocket(
  listener: NotificationSocketListener
): () => void {
  notificationSocketListeners.add(listener);
  return () => {
    notificationSocketListeners.delete(listener);
  };
}

export function emitDmTyping(
  conversationId: string,
  recipientId: string,
  isTyping: boolean
): void {
  if (!conversationId || !recipientId || !activeNotificationSocket?.connected) {
    return;
  }
  activeNotificationSocket.emit("dm:typing", {
    conversationId,
    recipientId,
    isTyping,
  });
}

export function resolveNotificationSocketUrl(baseUrl: string): string {
  const raw = baseUrl.trim();
  if (!raw) return "";
  const trimmed = raw.replace(/\/+$/, "");
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return `${new URL(trimmed).origin}/notifications`;
    } catch {
      return `${trimmed}/notifications`;
    }
  }
  // Relative proxy paths (e.g. "/api") must connect to the root "/notifications"
  // Socket.IO namespace; passing "/api/notifications" makes Socket.IO request an
  // invalid namespace "/api/notifications".
  return "/notifications";
}

export function useNotificationSocket(userId?: string) {
  const socketRef = useRef<Socket | null>(null);
  const fetchedForUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const token =
      localStorage.getItem("ludon_access_token") ||
      localStorage.getItem("indieg_access_token") ||
      localStorage.getItem("access_token");

    if (!token || !userId) {
      fetchedForUserIdRef.current = null;
      useMessagesStore.getState().reset();
      if (socketRef.current) {
        if (activeNotificationSocket === socketRef.current) {
          setActiveNotificationSocket(null);
        }
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    // Initial fetch of notifications & unread DM count once per authenticated user session
    if (fetchedForUserIdRef.current !== userId) {
      fetchedForUserIdRef.current = userId;
      void notificationApi.getNotifications(userId);
      void messagesApi
        .getUnreadCount()
        .then((res) => {
          if (typeof res?.count === "number") {
            useMessagesStore.getState().setUnreadCount(res.count);
          }
        })
        .catch(() => {});
    }

    const socketUrl = resolveNotificationSocketUrl(getApiBaseUrl());
    if (!socketUrl) return;

    let cancelled = false;
    let heartbeatTimer: number | null = null;
    let hasConnectedOnce = false;
    const typingExpiryTimers = new Map<string, number>();

    const getLatestToken = () =>
      localStorage.getItem("ludon_access_token") ||
      localStorage.getItem("indieg_access_token") ||
      localStorage.getItem("access_token") ||
      token;

    const clearTypingTimer = (conversationId: string) => {
      const existing = typingExpiryTimers.get(conversationId);
      if (existing !== undefined) {
        window.clearTimeout(existing);
        typingExpiryTimers.delete(conversationId);
      }
    };

    const handleTokenRefreshed = (e: Event) => {
      const nextToken =
        (e as CustomEvent<{ accessToken?: string }>).detail?.accessToken || getLatestToken();
      if (!nextToken || !socketRef.current) return;
      socketRef.current.auth = { token: nextToken };
      if (socketRef.current.io?.opts?.extraHeaders) {
        socketRef.current.io.opts.extraHeaders.Authorization = `Bearer ${nextToken}`;
      }
    };

    window.addEventListener("ludon:token-refreshed", handleTokenRefreshed);
    window.addEventListener("indieg:token-refreshed", handleTokenRefreshed);

    void (async () => {
      try {
        const { io } = await import("socket.io-client");
        if (cancelled) return;

        const socket = io(socketUrl, {
          auth: { token: getLatestToken() },
          extraHeaders: {
            Authorization: `Bearer ${getLatestToken()}`,
          },
          transports: ["websocket", "polling"],
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 2000,
          reconnectionDelayMax: 10_000,
        });

        socketRef.current = socket;
        setActiveNotificationSocket(socket);

        socket.on("connect", () => {
          useMessagesStore.getState().setUserOnline(userId, true);
          socket.emit("presence:heartbeat");
          if (hasConnectedOnce) {
            useMessagesStore.getState().bumpReconnectTick();
          } else {
            hasConnectedOnce = true;
          }
        });

        socket.on("connect_error", () => {
          const latestToken = getLatestToken();
          socket.auth = { token: latestToken };
          if (socket.io?.opts?.extraHeaders) {
            socket.io.opts.extraHeaders.Authorization = `Bearer ${latestToken}`;
          }
        });

        heartbeatTimer = window.setInterval(() => {
          if (socket.connected) {
            socket.emit("presence:heartbeat");
          }
        }, 45_000);

        socket.on("presence:update", (data: { userId?: string; online?: boolean }) => {
          if (data?.userId && typeof data.online === "boolean") {
            useMessagesStore.getState().setUserOnline(data.userId, data.online);
          }
        });

        socket.on("dm:new", (msg: DirectMessageDto) => {
          if (msg?.id && msg?.conversationId) {
            clearTypingTimer(msg.conversationId);
            useMessagesStore.getState().pushIncomingMessage(msg, userId);
          }
        });

        socket.on(
          "dm:typing",
          (ev: { conversationId?: string; userId?: string; isTyping?: boolean }) => {
            if (!ev?.conversationId || !ev?.userId || ev.userId === userId) return;
            const convId = ev.conversationId;
            const typingUserId = ev.userId;
            const isTyping = Boolean(ev.isTyping);
            clearTypingTimer(convId);
            useMessagesStore.getState().setPeerTyping(convId, typingUserId, isTyping);
            if (isTyping) {
              const timerId = window.setTimeout(() => {
                typingExpiryTimers.delete(convId);
                useMessagesStore.getState().setPeerTyping(convId, typingUserId, false);
              }, 5000);
              typingExpiryTimers.set(convId, timerId);
            }
          }
        );

        socket.on(
          "dm:read",
          (ev: { conversationId?: string; readerId?: string; readAt?: string }) => {
            if (ev?.conversationId && ev?.readerId && ev?.readAt) {
              useMessagesStore.getState().pushReadEvent({
                conversationId: ev.conversationId,
                readerId: ev.readerId,
                readAt: ev.readAt,
              });
            }
          }
        );

        socket.on("notification:new", (raw: BackendNotificationDto) => {
          if (raw) {
            const item = mapBackendNotificationToItem(raw, userId);
            useNotificationStore.getState().addNotification(item);
          }
        });

        socket.on("notification:read", (data: { id: string }) => {
          if (data?.id) {
            useNotificationStore.getState().markAsRead(data.id);
          }
        });

        socket.on("notification:read_all", () => {
          useNotificationStore.getState().markAllAsRead(userId);
        });
      } catch {
        // Gracefully ignore socket connection errors
      }
    })();

    return () => {
      cancelled = true;
      window.removeEventListener("ludon:token-refreshed", handleTokenRefreshed);
      window.removeEventListener("indieg:token-refreshed", handleTokenRefreshed);
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
      }
      for (const timerId of typingExpiryTimers.values()) {
        window.clearTimeout(timerId);
      }
      typingExpiryTimers.clear();
      if (socketRef.current) {
        if (activeNotificationSocket === socketRef.current) {
          setActiveNotificationSocket(null);
        }
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [userId]);
}
