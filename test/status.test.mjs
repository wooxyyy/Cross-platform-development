import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

test('Два власники, версії та повтор PATCH', async () => {
  const password = randomUUID()
  async function call(path, token, method = 'GET', data, expected = 200) {
    const response = await fetch('http://127.0.0.1:8792/api' + path, {
      method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(data),
    })
    assert.equal(response.status, expected, path)
    return response.json()
  }
  const register = async () => (await call('/auth/register', '', 'POST',
    { email: randomUUID() + '@example.test', password }, 201)).token
  const a = await register()
  const b = await register()
  const task = await call('/tasks', a, 'POST', { title: 'Мобільна версія' }, 201)
  const path = '/tasks/' + task.id
  const patch = (token, status, version, code) => call(path + '/status', token, 'PATCH', {status, version}, code)
  assert.equal(task.status_version, 0)
  await patch(a, 'in_progress', 0, 200)
  await patch(a, 'in_progress', 0, 200)
  assert.equal((await call(path, a)).status_version, 1)
  await patch(a, 'done', 0, 409)
  await patch(b, 'done', 1, 404)
  await patch(a, 'done', -1, 400)
  await call(path, a, 'PUT', { ...task, status: 'done' })
  assert.equal((await call(path, a)).status_version, 2)
  await call(path, a, 'DELETE')
  await patch(a, 'todo', 2, 404)
})
