import { describe, expect, it } from 'vitest'
import { isHostAllowed, normalizeHostPattern } from './test-mode'

describe('normalizeHostPattern', () => {
  it('keeps a plain hostname', () => {
    expect(normalizeHostPattern('example.com')).toBe('example.com')
  })

  it('lowercases and trims', () => {
    expect(normalizeHostPattern('  Example.COM  ')).toBe('example.com')
  })

  it('accepts a wildcard subdomain pattern', () => {
    expect(normalizeHostPattern('*.Example.com')).toBe('*.example.com')
  })

  it('accepts an explicit port', () => {
    expect(normalizeHostPattern('localhost:8080')).toBe('localhost:8080')
  })

  it('rejects a pasted URL with path', () => {
    expect(normalizeHostPattern('https://example.com/path')).toBeNull()
    expect(normalizeHostPattern('example.com/path')).toBeNull()
  })

  it('rejects malformed wildcards', () => {
    expect(normalizeHostPattern('*example.com')).toBeNull()
    expect(normalizeHostPattern('*.localhost')).toBeNull()
  })

  it('rejects invalid hosts and ports', () => {
    expect(normalizeHostPattern('')).toBeNull()
    expect(normalizeHostPattern('a..b')).toBeNull()
    expect(normalizeHostPattern('-example.com')).toBeNull()
    expect(normalizeHostPattern('example.com:abc')).toBeNull()
    expect(normalizeHostPattern('example.com:99999')).toBeNull()
  })
})

describe('isHostAllowed', () => {
  it('matches an exact host', () => {
    expect(isHostAllowed('https://example.com/some/path', ['example.com'])).toBe(true)
    expect(isHostAllowed('https://www.example.com/', ['example.com'])).toBe(false)
  })

  it('matches subdomains and the base host for wildcard patterns', () => {
    expect(isHostAllowed('https://example.com', ['*.example.com'])).toBe(true)
    expect(isHostAllowed('https://a.b.example.com', ['*.example.com'])).toBe(true)
    expect(isHostAllowed('https://notexample.com', ['*.example.com'])).toBe(false)
  })

  it('honours ports', () => {
    expect(isHostAllowed('http://localhost:8080/x', ['localhost:8080'])).toBe(true)
    expect(isHostAllowed('http://localhost:3000/x', ['localhost:8080'])).toBe(false)
    // 未写端口时匹配任意端口
    expect(isHostAllowed('http://localhost:3000/x', ['localhost'])).toBe(true)
  })

  it('ignores a trailing dot and case in the URL host', () => {
    expect(isHostAllowed('https://Example.com./', ['example.com'])).toBe(true)
  })

  it('rejects non-http(s) and unparsable URLs', () => {
    expect(isHostAllowed('ftp://example.com', ['example.com'])).toBe(false)
    expect(isHostAllowed('chrome://settings', ['settings'])).toBe(false)
    expect(isHostAllowed('not a url', ['example.com'])).toBe(false)
    expect(isHostAllowed(undefined, ['example.com'])).toBe(false)
  })

  it('returns false for an empty allowlist', () => {
    expect(isHostAllowed('https://example.com', [])).toBe(false)
  })
})
