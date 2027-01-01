import test from 'node:test'
import assert from 'node:assert/strict'
import { isStatusConflict } from '../src/services/statusConflict.js'

const legacy = { issue: 'Статус змінився в іншій вкладці.' }
test('Числовий 409 визначає конфлікт', () => {
  assert.ok(isStatusConflict({ issueStatus: 409 }))
  assert.equal(isStatusConflict({ issueStatus: '409' }), false)
})
test('Старий формат розпізнається за текстом', () => {
  assert.ok(isStatusConflict(legacy))
  assert.equal(isStatusConflict({ issue: 'Завдання більше недоступне.' }), false)
})
test('404 і намір без відповіді не є конфліктами', () => {
  assert.equal(isStatusConflict({ ...legacy, issueStatus: 404 }), false)
  assert.equal(isStatusConflict({ status: 'done' }), false)
})
test('Кожне рішення зменшує кількість на один', () => {
  const queue = [legacy, { issueStatus: 409 }, { issueStatus: 404 }]
  const count = () => queue.filter(isStatusConflict).length
  assert.equal(count(), 2)
  queue.shift()
  assert.equal(count(), 1)
  queue.shift()
  assert.equal(count(), 0)
})
