import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiRequestError } from '../api/client'
import type { ProviderId, ProviderSummary } from '../api/contract'
import { getProviderStatus } from '../api/providers'
import type { ProviderStatusLoad } from '../lib/providerStatus'

interface StatusesOptions {
  /** 탐지된 공급자: 붙이면 공식 상태가 없는 서비스도 그 분석의 주소로 직접 확인한 결과를 받는다 */
  analysisId?: string
  /**
   * 공식 상태(statusSupport: live)가 있는 곳만 부른다. 대체 서비스 후보용:
   * 분석에 없는 서비스라 직접 확인하려면 서버가 대표 주소를 AI로 찾아야 해서(최대 40초) 부르지 않는다.
   */
  officialOnly?: boolean
}

/**
 * 공급자 상태를 조회한다. 실패는 그 공급자에만 표시하고, 목록·파일 트리는 그대로 쓴다.
 */
export function useProviderStatuses(
  providers: Pick<ProviderSummary, 'id' | 'statusSupport'>[],
  { analysisId, officialOnly = false }: StatusesOptions = {},
) {
  const [statuses, setStatuses] = useState<Partial<Record<ProviderId, ProviderStatusLoad>>>({})
  const controllersRef = useRef(new Map<ProviderId, AbortController>())

  // 결과가 아직 없는 공급자는 "조회 중"으로 보이므로, 첫 조회에서는 loading을 따로 넣지 않는다
  const fetchStatus = useCallback(
    async (providerId: ProviderId) => {
      controllersRef.current.get(providerId)?.abort()
      const controller = new AbortController()
      controllersRef.current.set(providerId, controller)

      try {
        const status = await getProviderStatus(providerId, { analysisId, signal: controller.signal })
        setStatuses((prev) => ({ ...prev, [providerId]: { phase: 'loaded', status } }))
      } catch (cause) {
        if (controller.signal.aborted) return
        const notSupported = cause instanceof ApiRequestError && cause.error.code === 'STATUS_NOT_SUPPORTED'
        setStatuses((prev) => ({ ...prev, [providerId]: { phase: 'error', notSupported } }))
      }
    },
    [analysisId],
  )

  const ids = providers
    .filter((p) => !officialOnly || p.statusSupport === 'live')
    .map((p) => p.id)
    .join(',')

  useEffect(() => {
    const controllers = controllersRef.current
    const list = ids ? (ids.split(',') as ProviderId[]) : []
    // fetchStatus는 응답을 받은 뒤(await 이후)에만 setState 하므로 동기 setState가 아니다
    // oxlint-disable-next-line react/set-state-in-effect
    for (const id of list) void fetchStatus(id)
    return () => {
      for (const controller of controllers.values()) controller.abort()
      controllers.clear()
    }
  }, [ids, fetchStatus])

  /** "다시 조회": 조회 중으로 바꾸고 다시 부른다 */
  const refetch = useCallback(
    (providerId: ProviderId) => {
      setStatuses((prev) => ({ ...prev, [providerId]: { phase: 'loading' } }))
      void fetchStatus(providerId)
    },
    [fetchStatus],
  )

  return { statuses, refetch }
}
