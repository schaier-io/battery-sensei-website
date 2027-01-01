import { redactObservabilityUrl } from '#/lib/observability-url'

/**
 * Self-hosted Umami, next to Vercel Web Analytics. It sets no cookies and is
 * off until VITE_UMAMI_HOST is set at build time, for example
 * https://41bit-stats.vercel.app. That host must also be in the Content-Security-Policy
 * in vercel.json. The website id is public; scripts/umami-setup.mjs in
 * the 41bit-website repo creates the website under the same id.
 */
const HOST = import.meta.env.VITE_UMAMI_HOST as string | undefined
const WEBSITE_ID = '8d5a2e17-94cf-4f36-b1a8-2c7e5b30d202'
/** Previews and local builds use other hostnames, so they are not counted. */
const DOMAINS = ['www.battery-sensei.app', 'battery-sensei.app']
/** The redirect to the latest installer, see vercel.json. */
const DOWNLOAD_PATH = '/download/latest'

type EventData = Record<string, string>
type Payload = { url: string; referrer?: string }
type UmamiWindow = Window & {
  umami?: { track: (name: string, data?: EventData) => unknown }
  umamiConfig?: Record<string, unknown>
}

/** Events raised before the script has loaded. Null once it loaded or failed. */
let queue: Array<[string, EventData | undefined]> | null = []
let started = false

/**
 * The same redaction as Vercel Analytics, for the page and the referrer.
 * Umami sends a referrer from this site as a path. Route changes already show
 * that step, so only referrers from other sites are kept.
 */
export function redactUmamiPayload<T extends Payload>(payload: T): T | null {
  const page = redactObservabilityUrl({ url: payload.url })
  if (!page) return null
  const external = /^https?:/.test(payload.referrer ?? '')
  const referrer = external ? redactObservabilityUrl({ url: payload.referrer! })?.url : ''
  return { ...payload, url: page.url, referrer: referrer ?? '' }
}

/** Load the tracker once. It counts the first page and later route changes. */
export function startUmami() {
  if (started || !HOST) return
  started = true

  const target = window as UmamiWindow
  target.umamiConfig = {
    websiteId: WEBSITE_ID,
    hostUrl: HOST,
    domains: DOMAINS,
    excludeSearch: true,
    excludeHash: true,
    beforeSend: (_type: string, payload: Payload) => redactUmamiPayload(payload),
  }

  const script = document.createElement('script')
  script.src = `${HOST}/script.js`
  script.async = true
  script.fetchPriority = 'low'
  script.onload = () => {
    const waiting = queue ?? []
    queue = null
    for (const [name, data] of waiting) target.umami?.track(name, data)
  }
  // A content blocker stopped the script. Forget the events.
  script.onerror = () => {
    queue = null
  }
  document.head.append(script)
}

/** Record an event. Never pass an email address, an id or free text. */
export function trackUmami(name: string, data?: EventData) {
  if (!HOST) return
  if (queue) queue.push([name, data])
  else (window as UmamiWindow).umami?.track(name, data)
}

/**
 * Count a click on a link to the installer. MacOnlyConfirm cancels the click
 * when it has to ask first; that download goes through `startDownload`.
 */
export function trackDownloadLink(event: MouseEvent) {
  if (event.defaultPrevented || !(event.target instanceof Element)) return
  const link = event.target.closest<HTMLAnchorElement>('a[href]')
  if (link?.pathname === DOWNLOAD_PATH && link.host === window.location.host) {
    trackUmami('download_start')
  }
}

/** Start the installer download from code instead of from a link. */
export function startDownload(url = DOWNLOAD_PATH) {
  trackUmami('download_start')
  window.location.assign(url)
}
