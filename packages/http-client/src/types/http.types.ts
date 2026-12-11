type QueryValue = string | number | boolean | null | undefined | Date;

export interface HttpRequestConfig {
  params?: Record<string, QueryValue | QueryValue[]>;
  headers?: Record<string, string>;
  timeout?: number;
  signal?: AbortSignal;
  withCredentials?: boolean;
  /** Skip session renewal for public endpoints and the renewal request itself. */
  skipAuthHandling?: boolean;
}
