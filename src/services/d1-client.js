const base = (import.meta.env.VITE_API_URL ||
  'http://localhost:8787').replace(/\/$/, '');

async function request(path, method = 'GET', data) {
  const options = { method };
  if (data !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  const response = await fetch(`${base}/api${path}`, options);
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || `HTTP ${response.status}`);
  }
  return payload;
}

function resource(name) {
  const path = `/${name}`;
  const item = id => `${path}/${encodeURIComponent(id)}`;
  return {
    list: async () => (await request(path)).data,
    page: (params = {}) => request(`${path}?${new URLSearchParams(Object.entries(params).filter(([, value]) => value !== ''))}`),
    get: async id => (await request(item(id))).data,
    create: async data => (await request(path, 'POST', data)).data,
    update: async (id, data) => (await request(item(id), 'PUT', data)).data,
    remove: id => request(item(id), 'DELETE'),
  };
}

export const projectsApi = resource('projects');
export const tasksApi = resource('tasks');

export const getStatistics = async () => (await request('/statistics')).data;
