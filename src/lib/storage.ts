import type { Student } from '../App'

// 1=월 ~ 5=금, 값은 교시 인덱스 (1=1교시, 2=2교시, ... 4=4교시, 6=5교시, 7=6교시, 8=7교시)
export type DayLastPeriod = { 1: number; 2: number; 3: number; 4: number; 5: number }

export const DEFAULT_DAY_LAST_PERIOD: DayLastPeriod = { 1: 8, 2: 8, 3: 8, 4: 8, 5: 8 }

export interface ClassSettings {
  grade: string
  classnm: string
  teacherName: string
  students: Student[]
  dayLastPeriod: DayLastPeriod
}

const KEY = 'chulgyul_settings'

export function loadSettings(): ClassSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (!parsed.dayLastPeriod) parsed.dayLastPeriod = { ...DEFAULT_DAY_LAST_PERIOD }
      return parsed
    }
  } catch {}
  return { grade: '', classnm: '', teacherName: '', students: [], dayLastPeriod: { ...DEFAULT_DAY_LAST_PERIOD } }
}

export function saveSettings(s: ClassSettings): void {
  localStorage.setItem(KEY, JSON.stringify(s))
}
