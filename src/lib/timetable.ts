export const TIMETABLE: Record<number, { start: string; end: string }> = {
  0: { start: '08:20', end: '08:30' }, // 아침시간
  1: { start: '08:30', end: '09:15' },
  2: { start: '09:25', end: '10:10' },
  3: { start: '10:20', end: '11:05' },
  4: { start: '11:15', end: '12:00' },
  5: { start: '12:00', end: '13:00' }, // 점심
  6: { start: '13:00', end: '13:45' },
  7: { start: '13:55', end: '14:40' },
  8: { start: '14:50', end: '15:35' },
}

export type AttType = 'ABSENT' | 'LATE' | 'EARLY_LEAVE' | 'OUT'

// periods 해석:
//   LATE      : periods = [0..N-1] (등교 전 빠진 교시들), 등교 교시 = periods.length
//   EARLY_LEAVE: periods = [N..8]  (조퇴 후 빠진 교시들), 조퇴 교시 = periods[0]
//   OUT       : periods = 임의 선택한 빠진 교시들
//   ABSENT    : periods = [] (미사용)
export function calcTimes(type: AttType, periods: number[]): { startTime: string; endTime: string } {
  if (!periods.length && type !== 'ABSENT') return { startTime: '', endTime: '' }
  const sorted = [...periods].sort((a, b) => a - b)
  const first = sorted[0]
  const last  = sorted[sorted.length - 1]

  switch (type) {
    case 'ABSENT':
      return { startTime: '08:20', endTime: '15:35' }

    case 'LATE': {
      // 결석 구간: 08:20 ~ 마지막으로 빠진 교시 종료 시각
      // (다음 교시 시작 전 쉬는 시간 10분 자연스럽게 포함됨)
      const lastMissed = periods.length - 1
      const endTime = TIMETABLE[lastMissed]?.end ?? '15:35'
      return { startTime: '08:20', endTime }
    }

    case 'EARLY_LEAVE':
      // 결석 구간: 조퇴시각 ~ 15:35
      // 조퇴 교시 = first (가장 앞 선택 교시)
      return { startTime: TIMETABLE[first]?.start ?? '', endTime: '15:35' }

    case 'OUT':
      return { startTime: TIMETABLE[first]?.start ?? '', endTime: TIMETABLE[last]?.end ?? '' }
  }
}
