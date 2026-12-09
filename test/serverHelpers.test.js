import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, normalizeCourierName, decodeProfilePicture } from '../server/utils/helpers.js';

test('escapeHtml neutralizes HTML special characters to prevent XSS in emails', () => {
  assert.equal(
    escapeHtml('<script>alert("x" & \'y\')</script>'),
    '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
  );
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
});

test('normalizeCourierName strips parenthetical suffixes and normalizes whitespace/case', () => {
  assert.equal(normalizeCourierName('  Kofi Mensah (Rider) '), 'kofi mensah');
  assert.equal(normalizeCourierName('Ama   Serwaa'), 'ama serwaa');
  assert.equal(normalizeCourierName(''), '');
});

test('decodeProfilePicture accepts valid PNG magic bytes', () => {
  const pngBytes = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const dataUrl = `data:image/png;base64,${pngBytes.toString('base64')}`;
  const decoded = decodeProfilePicture(dataUrl);
  assert.equal(decoded.mimeType, 'image/png');
  assert.ok(decoded.image.equals(pngBytes));
});

test('decodeProfilePicture rejects spoofed MIME types with invalid magic bytes', () => {
  const fakePng = Buffer.from('not-a-real-png').toString('base64');
  assert.throws(
    () => decodeProfilePicture(`data:image/png;base64,${fakePng}`),
    err => err.statusCode === 400
  );
});

test('decodeProfilePicture rejects unsupported formats like SVG', () => {
  const svg = Buffer.from('<svg></svg>').toString('base64');
  assert.throws(
    () => decodeProfilePicture(`data:image/svg+xml;base64,${svg}`),
    err => err.statusCode === 400
  );
});

test('decodeProfilePicture returns null for empty values', () => {
  assert.equal(decodeProfilePicture(null), null);
  assert.equal(decodeProfilePicture(''), null);
});
