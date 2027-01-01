import { useEffect } from 'react'

import { startUmami, trackDownloadLink } from '#/lib/umami'

/** Loads Umami and counts clicks on download links. Renders nothing. */
export function UmamiAnalytics() {
  useEffect(() => {
    startUmami()
    document.addEventListener('click', trackDownloadLink)
    return () => document.removeEventListener('click', trackDownloadLink)
  }, [])

  return null
}
