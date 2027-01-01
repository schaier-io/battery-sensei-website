const SITE_URL = 'https://www.battery-sensei.app'

/** Keep referral ids, checkout ids, and campaign parameters out of Vercel
 * Analytics, Speed Insights and Umami. Aggregate route-level measurements are
 * enough. */
export function redactObservabilityUrl<T extends { url: string }>(event: T): T {
  try {
    const url = new URL(event.url, SITE_URL)
    url.pathname = url.pathname.replace(/^\/from\/[^/]+/, '/from/[id]')
    url.search = ''
    url.hash = ''
    return { ...event, url: url.toString() }
  } catch {
    return event
  }
}
