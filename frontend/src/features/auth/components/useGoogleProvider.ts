import { useCallback, useEffect, useRef, useState } from "react";
import { config } from "../../../services/config";
import { request } from "../../../services/api";
export function useGoogleProvider() {
  const [clientId, setClientId] = useState(config.googleWebClientId);
  const [loading, setLoading] = useState(
    config.mode === "api" && !config.googleWebClientId,
  );
  const mounted = useRef(true);
  const refresh = useCallback(async () => {
    if (config.mode !== "api" || config.googleWebClientId) return;
    if (mounted.current) setLoading(true);
    try {
      const providers = await request<{
        google?: { enabled?: boolean; clientId?: string };
      }>("/auth/providers", "GET", undefined, false);
      const value = providers.google?.clientId;
      if (mounted.current)
        setClientId(
          providers.google?.enabled &&
            typeof value === "string" &&
            /^[A-Za-z0-9-]+\.apps\.googleusercontent\.com$/.test(value)
            ? value
            : "",
        );
    } catch {
      /* Keep the visible Google control; a retry does not depend on form fields. */
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = setInterval(() => void refresh(), 60000);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [refresh]);
  return { clientId, loading, refresh };
}
