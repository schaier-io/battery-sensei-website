import { describe, expect, it } from 'vitest'

import { redactUmamiPayload } from './umami'

describe('redactUmamiPayload', () => {
  it('removes the Sensei code and every parameter from the page', () => {
    expect(
      redactUmamiPayload({
        url: 'https://www.battery-sensei.app/from/1234?card=health&ref=1234',
        referrer: '',
      }),
    ).toEqual({
      url: 'https://www.battery-sensei.app/from/[id]',
      referrer: '',
    })
  })

  it('removes the Sensei code from referrers on either hostname', () => {
    const url = 'https://www.battery-sensei.app/checkout'
    expect(redactUmamiPayload({ url, referrer: '/from/1234' })?.referrer).toBe('')
    expect(
      redactUmamiPayload({
        url,
        referrer: 'https://battery-sensei.app/from/1234?ref=1234',
      })?.referrer,
    ).toBe('https://battery-sensei.app/from/[id]')
  })
})
