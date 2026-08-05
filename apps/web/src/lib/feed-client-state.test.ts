import { describe, expect, it } from 'vitest'
import {
  buildActionFailureState,
  buildActionSuccessState,
  buildFeedLoadState,
} from './feed-client-state'

describe('feed client state helpers', () => {
  it('POST failure keeps index and exposes retry state', () => {
    const next = buildActionFailureState(3, 'like', new Error('api_failed'))

    expect(next.nextIndex).toBe(3)
    expect(next.errorMessage).toContain('acao')
    expect(next.retryAction).toBe('like')
  })

  it('retry success advances index and clears retry state', () => {
    const failed = buildActionFailureState(1, 'pass', new TypeError('network'))
    expect(failed.nextIndex).toBe(1)
    expect(failed.retryAction).toBe('pass')

    const recovered = buildActionSuccessState(failed.nextIndex)
    expect(recovered.nextIndex).toBe(2)
    expect(recovered.errorMessage).toBeNull()
    expect(recovered.retryAction).toBeNull()
  })

  it('loadFeed differentiates network error from empty list', () => {
    const networkError = buildFeedLoadState([], new TypeError('Failed to fetch'))
    expect(networkError.errorKind).toBe('network')
    expect(networkError.errorMessage).toContain('rede')

    const emptyList = buildFeedLoadState([], null)
    expect(emptyList.errorKind).toBeNull()
    expect(emptyList.errorMessage).toBeNull()
    expect(emptyList.candidates).toEqual([])
  })
})
