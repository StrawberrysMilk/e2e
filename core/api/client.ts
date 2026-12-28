import type { APIRequestContext, APIResponse } from '@playwright/test';

export interface ApiClientOptions {
  /** Playwright APIRequestContext（可复用当前浏览器 context.request 自动携带登录态 Cookie） */
  request: APIRequestContext;
  /** 目标系统根地址（如 env 或 config/apps.ts 中的 baseUrl） */
  baseURL: string;
  /** 默认请求头（如自定义 Token Header，严禁硬编码凭证） */
  defaultHeaders?: Record<string, string>;
  /** 单次请求超时时间（毫秒） */
  timeoutMs?: number;
}

export interface ApiRequestOptions {
  params?: Record<string, string | number | boolean>;
  headers?: Record<string, string>;
  data?: unknown;
  timeoutMs?: number;
}

export interface ApiResult<T = unknown> {
  status: number;
  ok: boolean;
  url: string;
  durationMs: number;
  data: T;
  response: APIResponse;
}

export interface ApiClient {
  get: <T = unknown>(path: string, options?: ApiRequestOptions) => Promise<ApiResult<T>>;
  post: <T = unknown>(path: string, options?: ApiRequestOptions) => Promise<ApiResult<T>>;
  put: <T = unknown>(path: string, options?: ApiRequestOptions) => Promise<ApiResult<T>>;
  delete: <T = unknown>(path: string, options?: ApiRequestOptions) => Promise<ApiResult<T>>;
}

function joinUrl(baseURL: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedBase = baseURL.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

async function parseResponseBody<T>(response: APIResponse): Promise<T> {
  const contentType = (response.headers()['content-type'] || '').toLowerCase();
  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  const text = await response.text();
  return text as unknown as T;
}

/**
 * 创建轻量级通用 HTTP API 客户端（纯工厂函数，无 class）
 *
 * 设计原则：
 * - 只提供通用发包、超时、JSON 解析与诊断错误信息；
 * - 严禁把后端成百上千个业务接口全量搬进 E2E；
 * - 仅在“前置造数太慢 / UI 无删除清理入口 / 夹具只读预检”场景按需调用单个接口。
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const timeoutDefault = options.timeoutMs ?? 15_000;

  const send = async <T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    reqOptions: ApiRequestOptions = {}
  ): Promise<ApiResult<T>> => {
    const url = joinUrl(options.baseURL, path);
    const headers = {
      ...options.defaultHeaders,
      ...reqOptions.headers,
    };
    const startedAt = Date.now();
    const timeout = reqOptions.timeoutMs ?? timeoutDefault;

    const response = await options.request.fetch(url, {
      method,
      headers,
      params: reqOptions.params,
      data: reqOptions.data,
      timeout,
      failOnStatusCode: false,
    });

    const durationMs = Date.now() - startedAt;
    const data = await parseResponseBody<T>(response);

    return {
      status: response.status(),
      ok: response.ok(),
      url,
      durationMs,
      data,
      response,
    };
  };

  return {
    get: <T = unknown>(path: string, reqOptions?: ApiRequestOptions) =>
      send<T>('GET', path, reqOptions),
    post: <T = unknown>(path: string, reqOptions?: ApiRequestOptions) =>
      send<T>('POST', path, reqOptions),
    put: <T = unknown>(path: string, reqOptions?: ApiRequestOptions) =>
      send<T>('PUT', path, reqOptions),
    delete: <T = unknown>(path: string, reqOptions?: ApiRequestOptions) =>
      send<T>('DELETE', path, reqOptions),
  };
}
