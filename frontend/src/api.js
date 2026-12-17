const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (response.status === 204) return null
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = payload.detail
    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg).join(' · ')
      : detail || `Request failed (${response.status})`
    throw new Error(message)
  }
  return payload
}

const json = (method, body) => ({ method, body: JSON.stringify(body) })

export const api = {
  dashboard: () => request('/dashboard'),
  projects: () => request('/projects'),
  project: (id) => request(`/projects/${id}`),
  createProject: (body) => request('/projects', json('POST', body)),
  updateProject: (id, body) => request(`/projects/${id}`, json('PATCH', body)),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
  createStory: (projectId, body) => request(`/projects/${projectId}/stories`, json('POST', body)),
  updateStory: (id, body) => request(`/stories/${id}`, json('PATCH', body)),
  deleteStory: (id) => request(`/stories/${id}`, { method: 'DELETE' }),
  createTask: (storyId, body) => request(`/stories/${storyId}/tasks`, json('POST', body)),
  updateTask: (id, body) => request(`/tasks/${id}`, json('PATCH', body)),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  remindTask: (id) => request(`/tasks/${id}/remind`, json('POST', {})),
  members: (includeInactive = false) => request(`/members?include_inactive=${includeInactive}`),
  createMember: (body) => request('/members', json('POST', body)),
  updateMember: (id, body) => request(`/members/${id}`, json('PATCH', body)),
  notifications: (unreadOnly = false) => request(`/notifications?limit=100&unread_only=${unreadOnly}`),
  markRead: (id) => request(`/notifications/${id}/read`, json('PATCH', {})),
  markAllRead: () => request('/notifications/read-all', json('POST', {})),
  jobs: () => request('/jobs?limit=30'),
}

export function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '–'
}

export function formatDate(value, options = { day: 'numeric', month: 'short' }) {
  if (!value) return 'No date'
  return new Intl.DateTimeFormat('en-IN', options).format(new Date(`${value}T00:00:00`))
}

export function isOverdue(task) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return task.due_date && new Date(`${task.due_date}T00:00:00`) < today && task.status !== 'done'
}
