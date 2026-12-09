// Окремий HTTP-клієнт. Відповіді не змінюють Pinia та IndexedDB.
const API_BASE_URL = (import.meta.env.VITE_TASKFLOW_API_URL || 'http://localhost:8787').replace(/\/+$/, '')
const DEFAULT_TIMEOUT = 10000

async function apiRequest(path, { timeoutMs = DEFAULT_TIMEOUT, ...options } = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('Час очікування має бути додатним числом.')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
    const data = await response.json().catch(error => {
      if (controller.signal.aborted) throw error
      return null
    })
    if (!response.ok) {
      const error = new Error(data?.message || data?.error || 'Помилка API')
      error.status = response.status
      error.details = data
      throw error
    }
    return data
  } catch (error) {
    if (controller.signal.aborted) {
      const timeout = new Error('Перевищено час очікування відповіді API.')
      timeout.name = 'TimeoutError'
      throw timeout
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export function getHealth(options) {
  return apiRequest('/api/health', options)
}

export function getTasks({ status = '', search = '', priority = '', limit, offset } = {}, options) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (search) params.set('q', search)
  if (priority) params.set('priority', priority)
  if (limit !== undefined) params.set('limit', limit)
  if (offset !== undefined) params.set('offset', offset)
  const query = params.toString()
  return apiRequest(`/api/tasks${query ? `?${query}` : ''}`, options)
}

export function getTask(id, options) {
  return apiRequest(`/api/tasks/${encodeURIComponent(id)}`, options)
}

export function getStats(options) {
  return apiRequest('/api/stats', options)
}

export function validateTask(task, options) {
  return apiRequest('/api/tasks/validate', {
    ...options,
    method: 'POST',
    body: JSON.stringify(task),
  })
}
