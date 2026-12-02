"use client";

import { CheckCircle2, X, XCircle } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { shouldReportApiActionStatus } from "@/lib/http/toast-api-status";
import styles from "./toast-provider.module.css";

type ToastType = "success" | "error";
type Toast = {
  id: number;
  message: string;
  type: ToastType;
  statusCode?: number | null;
};
type ToastNotifier = (
  message: string,
  type: ToastType,
  statusCode?: number | null,
) => void;
type PendingStatus = {
  id: number;
  statusCode: number | null;
  type: ToastType;
  fallbackTimer: ReturnType<typeof setTimeout>;
  expiryTimer: ReturnType<typeof setTimeout>;
  attached: boolean;
};

const ToastContext = createContext<ToastNotifier | null>(null);

function getActionFallbackMessage(
  statusCode: number | null,
  method: string,
  type: ToastType,
) {
  if (statusCode === null) {
    return "The request could not reach the server. Check your connection and try again.";
  }
  if (type === "success") {
    if (method === "DELETE") return "The item was deleted successfully.";
    if (method === "POST") return "Your request was submitted successfully.";
    return "Your changes were saved successfully.";
  }

  if (statusCode === 401) return "Sign in again to continue.";
  if (statusCode === 403) return "You do not have permission to do this.";
  if (statusCode === 404) return "The requested item could not be found.";
  if (statusCode === 409) {
    return "This action conflicts with the current status. Refresh and try again.";
  }
  if (statusCode === 422) {
    return "Some information is invalid. Review the form and try again.";
  }
  if (statusCode === 429) return "Too many requests. Wait a moment and try again.";
  if (statusCode >= 500) {
    return "The server could not complete this action. Try again later.";
  }
  if (statusCode >= 400) {
    return "The request was not accepted. Check the information and try again.";
  }
  return "The action did not complete as expected.";
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingStatus = useRef<PendingStatus | null>(null);

  const showToast = useCallback(
    (message: string, type: ToastType, statusCode?: number | null) => {
      const text = message.trim();
      if (!text) return;

      if (timer.current) clearTimeout(timer.current);
      const id = ++toastId.current;
      setToast({ id, message: text, type, statusCode });
      timer.current = setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
        timer.current = null;
      }, 3000);
    },
    [],
  );

  const notify = useCallback<ToastNotifier>(
    (message, type, statusCode) => {
      if (!message.trim()) return;

      const pending = pendingStatus.current;
      const matchingPending = pending?.type === type && !pending.attached;
      if (matchingPending) pending.attached = true;
      showToast(
        message,
        type,
        statusCode ?? (matchingPending ? pending.statusCode : undefined),
      );
    },
    [showToast],
  );

  const reportActionStatus = useCallback(
    (statusCode: number | null, type: ToastType, method: string) => {
      const previous = pendingStatus.current;
      if (previous) {
        clearTimeout(previous.fallbackTimer);
        clearTimeout(previous.expiryTimer);
      }

      const id = ++toastId.current;
      const pending: PendingStatus = {
        id,
        statusCode,
        type,
        attached: false,
        fallbackTimer: setTimeout(() => {
          if (pendingStatus.current?.id !== id || pending.attached) return;
          showToast(
            getActionFallbackMessage(statusCode, method, type),
            type,
            statusCode,
          );
        }, 200),
        expiryTimer: setTimeout(() => {
          if (pendingStatus.current?.id === id) pendingStatus.current = null;
        }, 3000),
      };
      pendingStatus.current = pending;
    },
    [showToast],
  );

  useEffect(() => {
    const originalFetch = window.fetch;
    const wrappedFetch: typeof window.fetch = async (input, init) => {
      const request = input instanceof Request ? input : null;
      const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
      const requestUrl =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const shouldReport = shouldReportApiActionStatus(
        method,
        requestUrl,
        window.location.origin,
      );

      try {
        const response = await originalFetch.call(window, input, init);
        if (shouldReport) {
          reportActionStatus(
            response.status,
            response.ok ? "success" : "error",
            method,
          );
        }
        return response;
      } catch (error) {
        if (shouldReport) reportActionStatus(null, "error", method);
        throw error;
      }
    };

    window.fetch = wrappedFetch;
    return () => {
      if (window.fetch === wrappedFetch) window.fetch = originalFetch;
      const pending = pendingStatus.current;
      if (pending) {
        clearTimeout(pending.fallbackTimer);
        clearTimeout(pending.expiryTimer);
        pendingStatus.current = null;
      }
      if (timer.current) clearTimeout(timer.current);
    };
  }, [reportActionStatus]);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className={styles.viewport}>
        {toast && (
          <div
            aria-atomic="true"
            className={`${styles.toast} ${styles[toast.type]}`}
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
          >
            {toast.type === "success" ? (
              <CheckCircle2 aria-hidden="true" className={styles.icon} size={22} />
            ) : (
              <XCircle aria-hidden="true" className={styles.icon} size={22} />
            )}
            {toast.statusCode !== undefined && (
              <span className={styles.code}>
                {toast.statusCode === null
                  ? "NETWORK:"
                  : `HTTP ${toast.statusCode}:`}
              </span>
            )}
            <span className={styles.message}>{toast.message}</span>
            <button
              aria-label="Dismiss notification"
              className={styles.close}
              onClick={() => {
                if (timer.current) clearTimeout(timer.current);
                timer.current = null;
                setToast((current) => (current?.id === toast.id ? null : current));
              }}
              type="button"
            >
              <X aria-hidden="true" size={20} />
            </button>
            <span aria-hidden="true" className={styles.progressTrack}>
              <span className={styles.progress} />
            </span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const notify = useContext(ToastContext);
  if (!notify) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return notify;
}

export function useToastStatus(
  error?: string | null,
  success?: string | null,
) {
  const notify = useToast();

  useEffect(() => {
    if (error) {
      notify(error, "error");
    } else if (success) {
      notify(success, "success");
    }
  }, [error, notify, success]);
}
