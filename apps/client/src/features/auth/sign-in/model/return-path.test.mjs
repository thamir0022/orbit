import assert from 'node:assert/strict'
import test from 'node:test'
import { getReturnPath } from './return-path.ts'

test('keeps internal deep links and rejects external or ambiguous destinations', () => {
  assert.equal(
    getReturnPath('/acme/projects?view=all#work'),
    '/acme/projects?view=all#work'
  )
  for (const path of [
    null,
    'https://example.com',
    '//example.com',
    '/\\example.com',
    '/..//example.com',
    'javascript:alert(1)',
  ]) {
    assert.equal(getReturnPath(path), null)
  }
})
