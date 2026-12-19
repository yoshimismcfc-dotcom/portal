import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
const code = readFileSync(new URL('./Publishing.gs', import.meta.url), 'utf8');
const context = {};
runInNewContext(code, context);
const validate = context.instagramValidatePost_;
assert.doesNotThrow(() => validate('https://images.example/photo.jpg', '大会報告', 'https://images.example'));
for (const url of ['http://images.example/photo.jpg', 'https://images.example.evil.test/photo.jpg', 'https://images.example@evil.test/photo.jpg', 'https://evil.test/photo.jpg', 'https://images.example/a b']) {
  assert.throws(() => validate(url, '大会報告', 'https://images.example'));
}
assert.throws(() => validate('https://images.example/photo.jpg', '', 'https://images.example'));
assert.throws(() => validate('https://images.example/photo.jpg', 'a'.repeat(2201), 'https://images.example'));
console.log('Instagram validation tests passed');
