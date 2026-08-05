export type FeedLoadErrorKind = 'network' | 'server'

export type FeedLoadState<TCandidate> = {
  candidates: TCandidate[]
  errorKind: FeedLoadErrorKind | null
  errorMessage: string | null
}

export type FeedActionState = {
  nextIndex: number
  errorMessage: string | null
  retryAction: 'like' | 'pass' | null
}

function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError
}

export function buildFeedLoadState<TCandidate>(
  candidates: TCandidate[] | null | undefined,
  error: unknown,
): FeedLoadState<TCandidate> {
  if (!error) {
    return {
      candidates: Array.isArray(candidates) ? candidates : [],
      errorKind: null,
      errorMessage: null,
    }
  }

  if (isNetworkError(error)) {
    return {
      candidates: [],
      errorKind: 'network',
      errorMessage: 'Falha de rede ao carregar o feed. Verifica a ligacao e tenta novamente.',
    }
  }

  return {
    candidates: [],
    errorKind: 'server',
    errorMessage: 'Nao foi possivel carregar o feed neste momento. Tenta novamente.',
  }
}

export function buildActionFailureState(
  currentIndex: number,
  action: 'like' | 'pass',
  error: unknown,
): FeedActionState {
  const message = error instanceof TypeError
    ? 'Falha de rede ao guardar a acao. Tenta novamente.'
    : 'Nao foi possivel guardar a acao. Tenta novamente.'

  return {
    nextIndex: currentIndex,
    errorMessage: message,
    retryAction: action,
  }
}

export function buildActionSuccessState(currentIndex: number): FeedActionState {
  return {
    nextIndex: currentIndex + 1,
    errorMessage: null,
    retryAction: null,
  }
}
