export interface ApiErrorPayload { message?: string; errors?: Record<string, string[]> }
export interface ApiRequestOptions extends Omit<RequestInit, "body"> { body?: unknown }
