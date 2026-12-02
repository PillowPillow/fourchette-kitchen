import { test } from 'node:test'
import assert from 'node:assert/strict'
import { call, errorMessage } from './api.ts'

test('errorMessage reads { error }', () => {
  assert.equal(errorMessage(409, { error: 'Aucune ligne à envoyer' }), 'Aucune ligne à envoyer')
})

test('errorMessage without a sentence: the status', () => {
  assert.equal(errorMessage(500, null), 'Erreur 500')
  assert.equal(errorMessage(502, 'Bad gateway'), 'Erreur 502')
  assert.equal(errorMessage(409, { error: 12 }), 'Erreur 409')
  assert.equal(errorMessage(409, { error: '' }), 'Erreur 409')
})

test('an API that never answers: the call fails', async (t) => {
  t.mock.method(globalThis, 'fetch', (_url: string, init: RequestInit) =>
    new Promise((_, refuse) => {
      const keepAlive = setTimeout(() => {}, 1000)
      init.signal?.addEventListener('abort', () => {
        clearTimeout(keepAlive)
        refuse(init.signal?.reason)
      })
    }))
  await assert.rejects(call('GET', '/api/kitchen/tickets', undefined, 10), { message: "L'API ne répond pas" })
})

test('a body cut short is a failure, not empty data', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('[{', { status: 200 }))
  await assert.rejects(call('GET', '/api/kitchen/tickets'), { message: "L'API ne répond pas" })
})
