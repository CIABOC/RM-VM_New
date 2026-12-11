import axios, { AxiosError } from 'axios'

/**
 * Single Axios instance for the backend API. The session lives in an HttpOnly cookie; Axios
 * copies the XSRF-TOKEN cookie into the X-XSRF-TOKEN header on every state-changing request.
 */
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  timeout: 20000,
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
})

let onUnauthorized: (() => void) | null = null

/** Registered by the auth provider: called when the session has expired mid-use. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? ''
    const isAuthProbe = url.startsWith('/auth/login') || url.startsWith('/auth/me')
    if (error.response?.status === 401 && !isAuthProbe && onUnauthorized) {
      onUnauthorized()
    }
    return Promise.reject(error)
  },
)

export interface ApiErrorInfo {
  status: number | null
  code: string | null
  message: string
  fieldErrors: Record<string, string>
  details: unknown
}

interface ApiErrorBody {
  code?: string
  message?: string
  fieldErrors?: Record<string, string>
  details?: unknown
}

/** Normalises any thrown value into a message a receptionist can act on. */
export function toApiError(error: unknown): ApiErrorInfo {
  if (axios.isAxiosError(error)) {
    const body = (error.response?.data ?? {}) as ApiErrorBody
    if (!error.response) {
      return {
        status: null,
        code: 'NETWORK',
        message: 'Cannot reach the server. Check the network connection and try again.',
        fieldErrors: {},
        details: null,
      }
    }
    return {
      status: error.response.status,
      code: body.code ?? null,
      message: body.message ?? 'The request failed. Please try again.',
      fieldErrors: body.fieldErrors ?? {},
      details: body.details ?? null,
    }
  }
  return { status: null, code: null, message: 'An unexpected error occurred.', fieldErrors: {}, details: null }
}
