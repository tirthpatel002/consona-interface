/**
 * Navigation and media URL checks for the UI kit.
 * The kit renders whatever a host passes; these helpers refuse schemes that
 * execute script or carry a credential in the URL.
 */

const BLOCKED_SCHEME = /^(javascript|vbscript|data|file|blob|about):/i
const NAV_SCHEME = /^(https?:|mailto:|tel:)/i

function compact(value: string): string {
  return value.replace(/[\u0000-\u0020]+/g, '')
}

export function safeNavigationHref(href: string | undefined | null): string | undefined {
  if (href == null) return undefined
  const trimmed = href.trim()
  if (!trimmed) return undefined
  const scheme = compact(trimmed)
  if (BLOCKED_SCHEME.test(scheme)) return undefined
  if (scheme.startsWith('//')) return undefined
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../') || trimmed.startsWith('?')) {
    return trimmed
  }
  if (NAV_SCHEME.test(scheme)) {
    try {
      const url = new URL(trimmed)
      if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:' || url.protocol === 'tel:') {
        return trimmed
      }
    } catch {
      return undefined
    }
    return undefined
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(scheme)) return undefined
  if (!scheme.includes(':')) return trimmed
  return undefined
}

export function safeDownloadHref(href: string | undefined | null): string | undefined {
  const navigation = safeNavigationHref(href)
  if (navigation) return navigation
  if (href && /^blob:/i.test(compact(href))) return href.trim()
  return undefined
}

export function safeMediaUrl(src: string | undefined | null): string | undefined {
  if (src == null) return undefined
  const trimmed = src.trim()
  if (!trimmed) return undefined
  const scheme = compact(trimmed)
  if (/^(javascript|vbscript|file|about):/i.test(scheme)) return undefined
  if (/^data:/i.test(scheme)) {
    return /^data:image\//i.test(scheme) ? trimmed : undefined
  }
  if (/^blob:/i.test(scheme)) return trimmed
  return safeNavigationHref(trimmed)
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,64}$/

export function youtubeEmbedUrl(id: string | undefined | null): string | undefined {
  if (!id || !YOUTUBE_ID.test(id)) return undefined
  return `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`
}

const FONT_FAMILY = /^[A-Za-z0-9][A-Za-z0-9 .+-]{0,80}$/
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com'])

/** Remote font stylesheets stay on unless the host turns them off. There is no switch that adds a new host. */
export function shouldLoadRemoteFonts(flag?: boolean): boolean {
  return flag !== false
}

export function googleFontStylesheetUrl(fontName: string, customUrl?: string): string | null {
  if (customUrl) {
    try {
      const url = new URL(customUrl)
      if (url.protocol !== 'https:' || !FONT_HOSTS.has(url.hostname)) return null
      return url.toString()
    } catch {
      return null
    }
  }
  const family = fontName.trim()
  if (!FONT_FAMILY.test(family)) return null
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@300;400;500;600;700;800&display=swap`
}
