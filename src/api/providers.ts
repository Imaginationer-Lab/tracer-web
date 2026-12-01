import { request } from './client'
import type { ProviderId, ProviderStatus } from './contract'

interface StatusOptions {
  /** 붙이면 공식 상태가 없는 서비스를 그 분석의 hosts와 같은 주소로 직접 확인한다 */
  analysisId?: string
  signal?: AbortSignal
}

/**
 * 공급자 상태. source로 출처를 구분한다 (official: 공급자 발표 · probe: Tracer 서버가 직접 확인).
 * 공식 상태도 확인할 주소도 없으면 404 STATUS_NOT_SUPPORTED.
 */
export function getProviderStatus(providerId: ProviderId, { analysisId, signal }: StatusOptions = {}): Promise<ProviderStatus> {
  const query = analysisId ? `?analysisId=${encodeURIComponent(analysisId)}` : ''
  return request<ProviderStatus>(`/providers/${encodeURIComponent(providerId)}/status${query}`, { signal })
}
