import { createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Guards the Sparkle EdDSA feed signature on `public/appcast.xml`.
 *
 * Battery Sensei distributes `.pkg` updates via Sparkle with
 * `SURequireSignedFeed = true` (mitigating GHSA-gcjm-h3jh-p2vc).
 * Hand-editing `public/appcast.xml` without re-running `sign_update`
 * breaks cryptographic verification for every installed client, so this
 * test mirrors Sparkle's `SPUExtractAppcastContent` + Ed25519 verify
 * directly against the app's pinned `SUPublicEDKey`.
 */
const SPARKLE_PUBLIC_ED_KEY_BASE64 = 'yxB64f8NudpicTN27SxpsZbf50UPWXpIPbhPC8cW2AA='
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')
const FEED_SIGNING_PREFIX = Buffer.from('<!-- sparkle-signatures:\n', 'utf8')
const FEED_SIGNING_SUFFIX = Buffer.from('-->', 'utf8')

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

function verifySparkleSignedAppcast(
  raw: Buffer,
  publicKeyBase64 = SPARKLE_PUBLIC_ED_KEY_BASE64,
): { ok: boolean; reason?: string } {
  const prefixIndex = raw.lastIndexOf(FEED_SIGNING_PREFIX)
  if (prefixIndex === -1) return { ok: false, reason: 'missing sparkle-signatures block' }

  const content = raw.subarray(0, prefixIndex)
  const blockStart = prefixIndex + FEED_SIGNING_PREFIX.length
  const suffixIndex = raw.indexOf(FEED_SIGNING_SUFFIX, blockStart)
  if (suffixIndex === -1) return { ok: false, reason: 'unterminated sparkle-signatures block' }

  const block = raw.subarray(blockStart, suffixIndex).toString('utf8')
  let edSignatureBase64: string | null = null
  let expectedLength: number | null = null
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('edSignature:')) {
      edSignatureBase64 = line.slice('edSignature:'.length).trim()
    } else if (line.startsWith('length:')) {
      expectedLength = Number(line.slice('length:'.length).trim())
    }
  }

  if (!edSignatureBase64) return { ok: false, reason: 'missing edSignature' }
  if (expectedLength !== content.length) {
    return {
      ok: false,
      reason: `length mismatch: expected ${expectedLength}, got ${content.length}`,
    }
  }

  const sig = Buffer.from(edSignatureBase64, 'base64')
  if (sig.length !== 64) return { ok: false, reason: 'invalid Ed25519 signature length' }

  const rawPublicKey = Buffer.from(publicKeyBase64, 'base64')
  const key = createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, rawPublicKey]),
    format: 'der',
    type: 'spki',
  })

  return verify(null, content, key, sig)
    ? { ok: true }
    : { ok: false, reason: 'Ed25519 signature verification failed' }
}

describe('Sparkle signed appcast feed', () => {
  const appcast = readFileSync(join(repoRoot, 'public/appcast.xml'))

  it('carries a valid EdDSA signature matching Battery Sensei SUPublicEDKey', () => {
    expect(verifySparkleSignedAppcast(appcast)).toEqual({ ok: true })
  })

  it('rejects a tampered version replay (GHSA-gcjm-h3jh-p2vc)', () => {
    const tampered = Buffer.from(
      appcast.toString('utf8').replace('<sparkle:version>38</sparkle:version>', '<sparkle:version>99</sparkle:version>'),
      'utf8',
    )
    expect(verifySparkleSignedAppcast(tampered).ok).toBe(false)
  })

  it('rejects an unsigned appcast', () => {
    const prefixIndex = appcast.lastIndexOf(FEED_SIGNING_PREFIX)
    expect(verifySparkleSignedAppcast(appcast.subarray(0, prefixIndex)).ok).toBe(false)
  })
})
