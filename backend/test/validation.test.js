import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseId, validateCredentials, validateTitle, validateTodoPatch } from '../src/validation.js'

describe('validateCredentials', () => {
  it('kisbetűsít és levágja a szóközöket', () => {
    assert.deepEqual(validateCredentials({ username: '  Miki.T ', password: 'jelszo123' }).value, {
      username: 'miki.t',
      password: 'jelszo123',
    })
  })

  it('elutasítja a túl rövid vagy tiltott karakteres nevet', () => {
    assert.ok(validateCredentials({ username: 'ab', password: 'jelszo123' }).error)
    assert.ok(validateCredentials({ username: 'mi ki', password: 'jelszo123' }).error)
    assert.ok(validateCredentials({ username: 'miki<script>', password: 'jelszo123' }).error)
  })

  it('elutasítja a rövid és a 72 bájtnál hosszabb jelszót', () => {
    assert.ok(validateCredentials({ username: 'miki', password: 'rovid' }).error)
    assert.ok(validateCredentials({ username: 'miki', password: 'á'.repeat(37) }).error)
  })

  it('kezeli a hiányzó body-t', () => {
    assert.ok(validateCredentials(undefined).error)
  })
})

describe('validateTitle', () => {
  it('levágja a szóközöket', () => {
    assert.equal(validateTitle('  Bevásárlás  ').value, 'Bevásárlás')
  })

  it('elutasítja az üres és a túl hosszú szöveget', () => {
    assert.ok(validateTitle('   ').error)
    assert.ok(validateTitle(42).error)
    assert.ok(validateTitle('x'.repeat(201)).error)
  })
})

describe('validateTodoPatch', () => {
  it('csak a megadott mezőket adja vissza', () => {
    assert.deepEqual(validateTodoPatch({ completed: true }).value, { completed: true })
  })

  it('elutasítja a nem boolean completed értéket és az üres patch-et', () => {
    assert.ok(validateTodoPatch({ completed: 'yes' }).error)
    assert.ok(validateTodoPatch({}).error)
  })
})

describe('parseId', () => {
  it('csak pozitív egészt fogad el', () => {
    assert.equal(parseId('12'), 12)
    assert.equal(parseId('0'), null)
    assert.equal(parseId('1.5'), null)
    assert.equal(parseId('abc'), null)
    assert.equal(parseId('99999999999'), null)
  })
})
