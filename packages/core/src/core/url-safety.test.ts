import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  googleFontStylesheetUrl,
  shouldLoadRemoteFonts,
  safeDownloadHref,
  safeMediaUrl,
  safeNavigationHref,
  youtubeEmbedUrl,
} from './url-safety.ts'

test('navigation hrefs reject scriptable schemes', () => {
  assert.equal(safeNavigationHref('javascript:alert(1)'), undefined)
  assert.equal(safeNavigationHref('java\nscript:alert(1)'), undefined)
  assert.equal(safeNavigationHref('data:text/html,<script>alert(1)</script>'), undefined)
  assert.equal(safeNavigationHref('//evil.example/phish'), undefined)
  assert.equal(safeNavigationHref('https://example.com/docs'), 'https://example.com/docs')
  assert.equal(safeNavigationHref('/components/button'), '/components/button')
  assert.equal(safeNavigationHref('mailto:ops@example.com'), 'mailto:ops@example.com')
})

test('media urls allow images and reject html payloads', () => {
  assert.equal(safeMediaUrl('data:text/html,<script>alert(1)</script>'), undefined)
  assert.equal(safeMediaUrl('javascript:alert(1)'), undefined)
  assert.equal(safeMediaUrl('data:image/png;base64,aaaa'), 'data:image/png;base64,aaaa')
  assert.equal(safeMediaUrl('https://cdn.example/a.png'), 'https://cdn.example/a.png')
  assert.equal(safeDownloadHref('blob:https://app.example/11111111-1111-1111-1111-111111111111')?.startsWith('blob:'), true)
})

test('youtube embeds accept only an id', () => {
  assert.equal(youtubeEmbedUrl('dQw4w9WgXcQ'), 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0')
  assert.equal(youtubeEmbedUrl('dQw4w9WgXcQ" onload="alert(1)'), undefined)
  assert.equal(youtubeEmbedUrl('https://evil.example/watch'), undefined)
  assert.equal(youtubeEmbedUrl(''), undefined)
})

test('remote fonts stay on unless the host turns them off', () => {
  assert.equal(shouldLoadRemoteFonts(undefined), true)
  assert.equal(shouldLoadRemoteFonts(true), true)
  assert.equal(shouldLoadRemoteFonts(false), false)
})

test('font stylesheets stay on the Google fonts hosts', () => {
  assert.equal(googleFontStylesheetUrl('Inter')?.startsWith('https://fonts.googleapis.com/'), true)
  assert.equal(googleFontStylesheetUrl('Inter', 'javascript:alert(1)'), null)
  assert.equal(googleFontStylesheetUrl('Inter', 'https://evil.example/font.css'), null)
  assert.equal(googleFontStylesheetUrl('</style><script>'), null)
})

test('call sites use the url guards', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
  assert.match(read('./../theme/tokens.ts'), /googleFontStylesheetUrl/)
  assert.match(read('./../theme/theme-provider.tsx'), /shouldLoadRemoteFonts/)
  assert.match(read('./../modules/core/components/link/link.tsx'), /safeNavigationHref/)
  assert.match(read('./../modules/core/components/nav/nav.tsx'), /safeNavigationHref/)
  assert.match(read('./../modules/core/components/pagination/pagination.tsx'), /safeNavigationHref/)
  assert.match(read('./../../../navigation/src/components/nav-link/nav-link.tsx'), /safeNavigationHref/)
  assert.match(read('./../../../media/src/components/media-image/media-image.tsx'), /youtubeEmbedUrl/)
  assert.match(read('./../../../media/src/components/audio-recorder/audio-recorder.tsx'), /safeDownloadHref/)
  assert.match(read('./../../../../app/src/components/markdown-viewer.tsx'), /safeNavigationHref/)
})
