import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quantity, shortName } from './format.ts'

test('quantity', () => {
  assert.equal(quantity(2, 'Soupe'), '2 × Soupe')
})

test('shortName drops the trailing suffix, never the whole name', () => {
  assert.equal(shortName("Soupe à l'oignon « retour d'expérience »"), "Soupe à l'oignon")
  assert.equal(shortName('Pad thaï'), 'Pad thaï')
  assert.equal(shortName('« MVP »'), '« MVP »')
})
