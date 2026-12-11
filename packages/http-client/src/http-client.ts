import axios, { type InternalAxiosRequestConfig } from "axios";
import { ApiError, toApiError } from "./api-error";
import type { ApiSuccess } from "./types/api.types";
import type { HttpRequestConfig } from "./types/http.types";

interface ClientOptions {
  baseURL: string;
  /** Return true after renewing the session to replay the original request once. */
  onUnauthorized?: (url: string) => Promise<boolean>;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type AuthRequestConfig = InternalAxiosRequestConfig &
  Pick<HttpRequestConfig, "skipAuthHandling">;

/** Creates a cookie-authenticated Orbit client with typed responses and normalized failures. */
export function createHttpClient({ baseURL, onUnauthorized }: ClientOptions) {
  if (!baseURL?.trim()) throw new Error("The API base URL is required.");

  const client = axios.create({
    baseURL,
    allowAbsoluteUrls: false,
    withCredentials: true,
    timeout: 30_000,
    transitional: { clarifyTimeoutError: true },
  });

  if (onUnauthorized) {
    client.interceptors.response.use(undefined, async (cause: unknown) => {
      if (!axios.isAxiosError(cause) || cause.response?.status !== 401)
        throw cause;
      const config: AuthRequestConfig | undefined = cause.config;
      if (
        !config?.url ||
        config.skipAuthHandling ||
        !(await onUnauthorized(config.url))
      )
        throw cause;

      const replay = { ...config, skipAuthHandling: true };
      return client.request(replay);
    });
  }

  async function send<T>(
    method: Method,
    url: string,
    data?: unknown,
    config?: HttpRequestConfig,
  ) {
    try {
      return await client.request<T>({ ...config, method, url, data });
    } catch (cause) {
      throw toApiError(cause);
    }
  }

  async function request<T>(
    method: Method,
    url: string,
    data?: unknown,
    config?: HttpRequestConfig,
  ) {
    const response = await send<ApiSuccess<T>>(method, url, data, config);
    if (response.data?.success !== true) {
      throw new ApiError(
        "UNKNOWN",
        "The server returned an unexpected response.",
        { statusCode: response.status },
      );
    }
    return response.data;
  }

  return {
    get<T>(url: string, config?: HttpRequestConfig) {
      return request<T>("GET", url, undefined, config);
    },
    post<T>(url: string, data?: unknown, config?: HttpRequestConfig) {
      return request<T>("POST", url, data, config);
    },
    put<T>(url: string, data: unknown, config?: HttpRequestConfig) {
      return request<T>("PUT", url, data, config);
    },
    patch<T>(url: string, data: unknown, config?: HttpRequestConfig) {
      return request<T>("PATCH", url, data, config);
    },
    delete<T>(url: string, data?: unknown, config?: HttpRequestConfig) {
      return request<T>("DELETE", url, data, config);
    },
    /** Sends a request to an endpoint that succeeds without a response body. */
    async noContent(
      method: Method,
      url: string,
      data?: unknown,
      config?: HttpRequestConfig,
    ): Promise<void> {
      await send<void>(method, url, data, config);
    },
  };
}
