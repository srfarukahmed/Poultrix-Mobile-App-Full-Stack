import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type {
  Credentials,
  Registration,
  SessionResponse,
  Workspace,
  WorkspaceMutation,
} from "../domain/types";
import { config } from "./config";
import { allowedApiUrl } from "./apiPolicy";
import {createApiReadiness} from "./apiReadiness";
const readiness=createApiReadiness();

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
let accessToken: string | null = null,
  refreshToken: string | null = null;
let refreshInFlight: Promise<void> | null = null;
let sessionEpoch = 0;
let secureWrites:Promise<unknown> = Promise.resolve();
const TOKEN_KEY = "poultrix.api.refresh";
async function remember(token: string | null) {
  refreshToken = token;
  if (Platform.OS !== "web") {
    secureWrites=secureWrites.catch(()=>{}).then(()=>token?SecureStore.setItemAsync(TOKEN_KEY,token):SecureStore.deleteItemAsync(TOKEN_KEY));
    await secureWrites;
  }
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  retry = true,
): Promise<T> {
  if (!config.apiUrl)
    throw new ApiError(
      0,
      "CONFIGURATION",
      "Set the API base URL before using server mode.",
    );
  if (!allowedApiUrl(config.apiUrl,__DEV__,config.allowLocalApi))
    throw new ApiError(
      0,
      "HTTPS_REQUIRED",
      "HTTPS is required for server mode.",
    );
  const controller = new AbortController();
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {
    const epoch=sessionEpoch;
    if(config.coldStartWait)await readiness.ensure(config.apiUrl);
    if(epoch!==sessionEpoch)throw new ApiError(0,"SESSION_CHANGED","The active account changed.");
    timer=setTimeout(()=>controller.abort(),path.startsWith("/market-prices?")?25000:15000);
    const response = await fetch(config.apiUrl + path, {
      method,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if(epoch!==sessionEpoch)throw new ApiError(0,"SESSION_CHANGED","The active account changed.");
    if(response.status<500)readiness.markReady(config.apiUrl);
    if (
      response.status === 401 &&
      retry &&
      refreshToken &&
      path !== "/auth/refresh"
    ) {
      if (!refreshInFlight)
        { const pending = (async () => {
          const session = await request<SessionResponse>(
            "/auth/refresh",
            "POST",
            { refreshToken },
            false,
          );
          if(epoch!==sessionEpoch)throw new ApiError(0,"SESSION_CHANGED","The active account changed.");
          accessToken = session.accessToken;
          await remember(session.refreshToken);
        })().finally(() => {
          if(refreshInFlight===pending)refreshInFlight = null;
        });
        refreshInFlight=pending; }
      await refreshInFlight;
      if(epoch!==sessionEpoch)throw new ApiError(0,"SESSION_CHANGED","The active account changed.");
      return request<T>(path, method, body, false);
    }
    const value =
      response.status === 204
        ? undefined
        : await response.json().catch(() => null);
    if(epoch!==sessionEpoch)throw new ApiError(0,"SESSION_CHANGED","The active account changed.");
    if (!response.ok)
      throw new ApiError(
        response.status,
        value?.error?.code || "REQUEST_FAILED",
        value?.error?.code === "GOOGLE_LINK_REQUIRED" ? "Sign in with your password and connect Google from your profile first."
        : value?.error?.code === "GOOGLE_ROLE_REQUIRED" ? "Create an account and choose Farmer, Seller or Buyer first."
        : value?.error?.code === "GOOGLE_NOT_CONFIGURED" ? "Google sign-in is not configured yet."
        : value?.error?.code === "INVALID_GOOGLE_TOKEN" ? "Google sign-in could not be verified."
        : response.status === 401
          ? path === "/auth/login"
            ? "Incorrect email or password."
            : "Your session has expired. Sign in again."
          : response.status === 403
            ? "You do not have permission for this action."
            : response.status === 409
              ? "This record changed on the server. Refresh and try again."
              : response.status === 400 || response.status === 422
                ? "Check the submitted information."
                : "The server could not complete this request.",
      );
    return value as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the server. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timer);
  }
}
async function accept(session: SessionResponse) {
  if (
    !session?.user?.id ||
    !session.workspace?.users ||
    !session.accessToken ||
    !["Farmer", "Seller", "Buyer", "Admin"].includes(session.user.role)
  )
    throw new ApiError(0, "INVALID_RESPONSE", "Invalid server response.");
  validateWorkspace(session.workspace);
  const epoch=++sessionEpoch;
  refreshInFlight=null;
  accessToken = session.accessToken;
  await remember(session.refreshToken);
  if(epoch!==sessionEpoch)throw new ApiError(0,"SESSION_CHANGED","The active account changed.");
  return session;
}
export const api = {
  google: async (body:{idToken:string;challengeId:string;role?:"Farmer"|"Seller"|"Buyer"}) => accept(await request<SessionResponse>("/auth/google","POST",body,false)),
  linkGoogle: (body:{idToken:string;challengeId:string;currentPassword:string})=>request<void>("/auth/google/link","POST",body),
  login: async (body: Credentials) =>
    accept(await request<SessionResponse>("/auth/login", "POST", body, false)),
  register: async (body: Registration) =>
    accept(
      await request<SessionResponse>("/auth/register", "POST", body, false),
    ),
  recover: (email: string) =>
    request<{ message: string }>("/auth/recover", "POST", { email }, false),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>("/auth/password", "POST", { currentPassword, newPassword }),
  restore: async () => {
    if (Platform.OS !== "web")
      refreshToken = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!refreshToken) return null;
    try {
      return await accept(
        await request<SessionResponse>(
          "/auth/refresh",
          "POST",
          { refreshToken },
          false,
        ),
      );
    } catch {
      await remember(null);
      return null;
    }
  },
  logout: async () => {
    sessionEpoch++;
    refreshInFlight=null;
    const token = refreshToken;
    // Clear the old session before awaiting the server. A delayed logout must
    // never erase credentials established by a subsequent login.
    accessToken = null;
    await remember(null);
    if (token)
      await request("/auth/logout", "POST", { refreshToken: token }, false);
  },
  workspace: async () =>
    validateWorkspace(await request<Workspace>("/workspace")),
  mutate: async (body: WorkspaceMutation) =>
    validateWorkspace(
      await request<Workspace>("/workspace/commands", "POST", body),
    ),
};
function validateWorkspace(value: Workspace) {
  const required = [
    "users",
    "farms",
    "sheds",
    "batches",
    "logs",
    "feed",
    "medicines",
    "treatments",
    "eggs",
    "finance",
    "tasks",
    "products",
    "orders",
    "prices",
    "complaints",
    "reviews",
    "cart",
    "saved",
    "audit",
    "notifications",
    "categories",
    "movements",
    "wastage",
  ];
  if (
    !value ||
    typeof value.revision !== "string" ||
    required.some((key) => !Array.isArray(value[key]))
  )
    throw new ApiError(0, "INVALID_RESPONSE", "Invalid server response.");
  if (value.feedUnitVersion !== 2)
    throw new ApiError(
      0,
      "FEED_UNIT_VERSION",
      "Server feed units must be updated to bags.",
    );
  return value;
}
export { changesBetween } from "./changes";
