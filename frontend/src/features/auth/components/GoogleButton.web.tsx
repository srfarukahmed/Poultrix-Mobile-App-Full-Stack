import { createElement, useEffect, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Button } from "../../../shared/ui";
import { Text, useLocale } from "../../../app/providers/LocaleProvider";
import { config } from "../../../services/config";
import { request } from "../../../services/api";
import type { GoogleButtonProps } from "./GoogleButton";
import { useGoogleProvider } from "./useGoogleProvider";
type Gis = {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        nonce: string;
        auto_select: boolean;
        callback: (response: { credential: string }) => void;
      }) => void;
      renderButton: (
        element: HTMLElement,
        options: Record<string, unknown>,
      ) => void;
      cancel: () => void;
    };
  };
};
let loading: Promise<Gis> | undefined;
function loadGoogle() {
  if (loading) return loading;
  loading = new Promise<Gis>((resolve, reject) => {
    const current = (window as unknown as { google?: Gis }).google;
    if (current) {
      resolve(current);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    const timer = setTimeout(() => {
      script.remove();
      reject(Error("Unable to load Google sign-in."));
    }, 15000);
    script.onload = () => {
      clearTimeout(timer);
      const google = (window as unknown as { google?: Gis }).google;
      google
        ? resolve(google)
        : reject(Error("Unable to load Google sign-in."));
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.remove();
      reject(Error("Unable to load Google sign-in."));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
export function GoogleButton(props: GoogleButtonProps) {
  const target = useRef<HTMLDivElement>(null),
    callbacks = useRef(props);
  callbacks.current = props;
  const { language } = useLocale();
  const { width } = useWindowDimensions();
  const [error, setError] = useState("");
  const { clientId, loading: providerLoading, refresh } = useGoogleProvider();
  const [rendered, setRendered] = useState(false),
    [attempt, setAttempt] = useState(0);
  const enabled = config.mode === "api" && !!clientId;
  useEffect(() => {
    setRendered(false);
    if (!enabled) return;
    let active = true,
      refreshing = false;
    const render = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const [google, proof] = await Promise.all([
          loadGoogle(),
          request<{ nonce: string; challengeId: string }>(
            "/auth/google/challenge",
            "POST",
            {},
            false,
          ),
        ]);
        if (!active || !target.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          nonce: proof.nonce,
          auto_select: false,
          callback: async (result) => {
            if (!active || callbacks.current.disabled) return;
            try {
              await callbacks.current.onProof({
                idToken: result.credential,
                challengeId: proof.challengeId,
              });
            } catch (e) {
              callbacks.current.onError(
                e instanceof Error
                  ? e.message
                  : "Google sign-in could not be completed.",
              );
            } finally {
              if (active) void render();
            }
          },
        });
        target.current.replaceChildren();
        google.accounts.id.renderButton(target.current, {
          theme: "outline",
          size: "large",
          width: Math.max(200, Math.min(280, width - 88)),
          text: "continue_with",
          locale: language === "bn" ? "bn" : "en",
        });
        setRendered(true);
        setError("");
      } catch (e) {
        if (active)
          setError(
            e instanceof Error ? e.message : "Unable to load Google sign-in.",
          );
      } finally {
        refreshing = false;
      }
    };
    void render();
    const interval = setInterval(() => void render(), 240000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [enabled, clientId, language, width, attempt]);
  return (
    <View
      testID="google-sign-in"
      style={{
        width: "100%",
        maxWidth: 280,
        marginTop: 0,
        gap: 8,
        alignItems: "center",
        opacity: props.disabled ? 0.5 : 1,
        pointerEvents: props.disabled ? "none" : "auto",
      }}
    >
      {!rendered && (
        <Button secondary icon="logo-google" disabled>
          Continue with Google
        </Button>
      )}
      {enabled &&
        createElement("div", {
          ref: target,
          "aria-hidden": !rendered || props.disabled ? true : undefined,
          inert: !rendered || props.disabled ? true : undefined,
          style: {
            width: "100%",
            maxHeight: rendered ? undefined : 0,
            overflow: rendered ? undefined : "hidden",
          },
        })}
      {!!error && <Text accessibilityRole="alert">{error}</Text>}
      {config.mode === "api" && !providerLoading && (!!error || !clientId) && (
        <Button
          secondary
          small
          onPress={() => {
            void refresh();
            setAttempt((v) => v + 1);
          }}
        >
          Retry Google sign-in
        </Button>
      )}
    </View>
  );
}
