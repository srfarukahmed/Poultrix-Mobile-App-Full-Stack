import { useState } from "react";
import { View, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Button } from "../../../shared/ui";
import { Text } from "../../../app/providers/LocaleProvider";
import { config } from "../../../services/config";
import { request } from "../../../services/api";
import { useGoogleProvider } from "./useGoogleProvider";
export interface GoogleProof {
  idToken: string;
  challengeId: string;
}
export interface GoogleButtonProps {
  disabled?: boolean;
  onProof: (proof: GoogleProof) => Promise<void>;
  onError: (message: string) => void;
}
export function GoogleButton({
  disabled,
  onProof,
  onError,
}: GoogleButtonProps) {
  const [busy, setBusy] = useState(false);
  const { clientId, loading, refresh } = useGoogleProvider();
  const supported =
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
  const enabled = config.mode === "api" && !!clientId && supported;
  return (
    <View style={{ gap: 8, marginTop: 0 }}>
      <Button
        secondary
        icon="logo-google"
        disabled={disabled || busy || loading || !enabled}
        onPress={async () => {
          setBusy(true);
          try {
            const challenge = await request<{
              nonce: string;
              challengeId: string;
            }>("/auth/google/challenge", "POST", {}, false);
            const google = await import("react-native-nitro-google-signin");
            google.GoogleOneTapSignIn.configure({
              webClientId: clientId,
              nonce: challenge.nonce,
              ...(config.googleIosClientId
                ? { iosClientId: config.googleIosClientId }
                : {}),
            });
            if (Platform.OS === "android")
              await google.GoogleOneTapSignIn.checkPlayServices();
            const response =
              await google.GoogleOneTapSignIn.presentExplicitSignIn();
            if (google.isCancelledResponse(response)) return;
            if (!google.isSuccessResponse(response) || !response.data.idToken)
              throw Error("Google sign-in could not be completed.");
            await onProof({
              idToken: response.data.idToken,
              challengeId: challenge.challengeId,
            });
          } catch (error) {
            onError(
              error instanceof Error
                ? error.message
                : "Google sign-in could not be completed.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Signing in…" : "Continue with Google"}
      </Button>
      {!supported && (
        <Text style={{ fontSize: 12, opacity: 0.7 }}>
          Google sign-in requires the installed APK.
        </Text>
      )}
      {supported && config.mode === "api" && !loading && !clientId && (
        <Button secondary small onPress={() => void refresh()}>
          Retry Google sign-in
        </Button>
      )}
    </View>
  );
}
