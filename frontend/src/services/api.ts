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
const TOKEN_KEY = "poultrix.api.refresh";
async function remember(token: string | null) {
  refreshToken = token;
  if (Platform.OS !== "web") {
    if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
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
  if (!/^https:\/\//.test(config.apiUrl) && !__DEV__)
    throw new ApiError(
      0,
      "HTTPS_REQUIRED",
      "HTTPS is required for server mode.",
    );
  const controller = new AbortController(),
    timer = setTimeout(
      () => controller.abort(),
      path.startsWith("/market-prices?") ? 25000 : 15000,
    );
  try {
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
    if (
      response.status === 401 &&
      retry &&
      refreshToken &&
      path !== "/auth/refresh"
    ) {
      if (!refreshInFlight)
        refreshInFlight = (async () => {
          const session = await request<SessionResponse>(
            "/auth/refresh",
            "POST",
            { refreshToken },
            false,
          );
          accessToken = session.accessToken;
          await remember(session.refreshToken);
        })().finally(() => {
          refreshInFlight = null;
        });
      await refreshInFlight;
      return request<T>(path, method, body, false);
    }
    const value =
      response.status === 204
        ? undefined
        : await response.json().catch(() => null);
    if (!response.ok)
      throw new ApiError(
        response.status,
        value?.error?.code || "REQUEST_FAILED",
        response.status === 401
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
  accessToken = session.accessToken;
  await remember(session.refreshToken);
  return session;
}
export const api = {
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
