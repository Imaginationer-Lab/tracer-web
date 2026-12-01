import type { ProviderStatus } from '../api/contract'
import { formatKstTime } from './time'

/** 공급자 상태를 불러오는 상태 */
export type ProviderStatusLoad =
  | { phase: 'loading' }
  | { phase: 'loaded'; status: ProviderStatus }
  /** notSupported: 공식 상태도 확인할 주소도 없음 (404 STATUS_NOT_SUPPORTED, 다시 불러도 같다) */
  | { phase: 'error'; notSupported?: boolean }

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral'

export interface ProviderStatusView {
  label: string
  tone: StatusTone
  /** solid: 꽉 찬 점 · hollow: 빈 점(정상처럼 보이지 않게) · spinner: 조회 중 */
  marker: 'solid' | 'hollow' | 'spinner'
  /** filled: 공식 상태(배경 있는 배지) · outline: 직접 확인(1px 선 배지). 출처가 달라서 모양을 나눈다 */
  variant: 'filled' | 'outline'
  /** 배지 옆 보조 문구 */
  meta: string
  /** 조회 실패: "다시 조회"를 붙인다 */
  retryable: boolean
}

/** 색은 state로 정한다. 문구는 서버가 주는 label을 그대로 쓴다 */
const STATE_TONE: Record<ProviderStatus['state'], Pick<ProviderStatusView, 'tone' | 'marker'>> = {
  operational: { tone: 'success', marker: 'solid' },
  degraded: { tone: 'warning', marker: 'solid' },
  outage: { tone: 'error', marker: 'solid' },
  maintenance: { tone: 'info', marker: 'solid' },
  unknown: { tone: 'neutral', marker: 'hollow' },
}

/** 공급자 행의 상태 배지와 보조 문구. 문구는 figdora "공급자 상태 배지" 시트를 따른다. */
export function describeProviderStatus(load: ProviderStatusLoad | undefined): ProviderStatusView {
  if (!load || load.phase === 'loading') {
    return { label: '조회 중', tone: 'neutral', marker: 'spinner', variant: 'filled', meta: '상태 조회 중', retryable: false }
  }
  if (load.phase === 'error') {
    return {
      label: '상태 확인 불가',
      tone: 'neutral',
      marker: 'hollow',
      variant: 'filled',
      meta: load.notSupported ? '확인할 주소 없음' : '조회 실패',
      retryable: !load.notSupported,
    }
  }
  const { status } = load
  const time = formatKstTime(status.fetchedAt)
  return {
    ...STATE_TONE[status.state],
    label: status.label,
    variant: status.source === 'probe' ? 'outline' : 'filled',
    meta: status.source === 'probe' ? `직접 확인 · ${time}` : `공식 상태 · ${time} 조회`,
    retryable: false,
  }
}
