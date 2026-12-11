interface BaseResponse {
  statusCode: number;
  message: string;
  timestamp: string;
  path: string;
  method: string;
}

export interface ApiSuccess<T> extends BaseResponse {
  success: true;
  data: T;
  error: null;
}

export interface ApiFailure extends BaseResponse {
  success: false;
  data: null;
  error: {
    code: string;
    message: string;
    details?: Readonly<Record<string, string | number>>;
  };
}

export type ApiResponse<T = null> = ApiSuccess<T> | ApiFailure;
