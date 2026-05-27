import JSZip from 'jszip'
import { TIMETABLE } from './timetable'

const CHK  = '√'
const UCHK = ''

export type AttType = 'ABSENT' | 'LATE' | 'EARLY_LEAVE' | 'OUT'
export type Category = 'RECOGNIZED' | 'ILLNESS' | 'UNEXCUSED' | 'OTHER'
export type ConfirmMethod = 'PHONE' | 'VISIT_IN' | 'HOME_VISIT' | 'OTHER_WAY'

export interface FillData {
  studentName: string
  studentNumber: number
  grade: number
  classnm: string
  attType: AttType
  category: Category
  startYear: number; startMonth: number; startDay: number
  endYear: number;   endMonth: number;   endDay: number
  days: number
  startTime: string
  endTime: string
  startPeriod: number | null
  endPeriod: number | null
  reason: string
  confirmYear: number; confirmMonth: number; confirmDay: number
  teacherName: string
  guardianName: string
  guardianRelation: string
  confirmMethod: ConfirmMethod
  attachIll2: boolean    // {{29}} 2일 이내 병결
  attachIll3: boolean    // {{30}} 3일 이상 병결
  attachRecog1: boolean  // {{31}} 출석인정 ① 천재지변·법정전염병
  attachRecog2: boolean  // {{32}} 출석인정 ② 학교장 허가 출전
  attachRecog3: boolean  // {{33}} 출석인정 ③ 봉사·특별교육이수
  attachRecog4: boolean  // {{34}} 출석인정 ④ 숙려제
  attachRecog5: boolean  // {{35}} 출석인정 ⑤ 경조사
  attachRecog6: boolean  // {{36}} 출석인정 ⑥ 생리결석·지각·조퇴·결과
  attachRecog7: boolean  // {{37}} 출석인정 ⑦ 기타(학교장 허락)
  attachDoc: string      // {{41}} 별도 첨부 서류
}

const DAY_KR = ['일', '월', '화', '수', '목', '금', '토']

function dateWithDay(y: number, m: number, d: number): string {
  const dow = new Date(y, m - 1, d).getDay()
  return `${y}년 ${m}월 ${d}일(${DAY_KR[dow]})`
}

function periodLabel(p: number | null): string {
  if (p === null) return ''
  if (p === 0) return '아침'
  if (p === 5) return '점심'
  if (p > 5) return `${p - 1}교시`  // 6→5교시, 7→6교시, 8→7교시
  return `${p}교시`
}

function subTime(timeStr: string, minutes: number): string {
  const [h, m] = timeStr.split(':').map(Number)
  const total = h * 60 + m - minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function buildPlaceholders(data: FillData): Record<string, string> {
  const chk = (at: AttType, cat: Category) =>
    data.attType === at && data.category === cat ? CHK : UCHK

  // 제출일 (종료일 다음 평일)
  const submitD = new Date(data.endYear, data.endMonth - 1, data.endDay + 1)
  const dow = submitD.getDay()
  if (dow === 6) submitD.setDate(submitD.getDate() + 2)
  else if (dow === 0) submitD.setDate(submitD.getDate() + 1)

  // 확인시각: 결석·지각 → 아침시간 시작 10분 전 / 조퇴·결과 → 조퇴시작 10분 전
  const callTime = (() => {
    if (data.attType === 'ABSENT' || data.attType === 'LATE') {
      return subTime(TIMETABLE[0].start, 10)
    }
    if (!data.startTime) return ''
    return subTime(data.startTime, 10)
  })()

  const startPLabel = periodLabel(data.startPeriod)
  const endPLabel   = periodLabel(data.endPeriod)

  return {
    '1':  ({ ABSENT: '결석', LATE: '지각', EARLY_LEAVE: '조퇴', OUT: '결과' } as const)[data.attType],
    '2':  `제 ${data.grade}학년 ${data.classnm}반 ${data.studentNumber}번`,
    '3':  data.studentName,
    '4':  `${dateWithDay(data.startYear, data.startMonth, data.startDay)} ~ ${dateWithDay(data.endYear, data.endMonth, data.endDay)} (${data.days}일간)`,
    '5':  startPLabel && endPLabel ? `${startPLabel} ~ ${endPLabel}` : '',
    '6':  data.reason,
    // 출결유형 × 사유구분 체크 ({{7}}~{{22}})
    '7':  chk('ABSENT',      'RECOGNIZED'),
    '8':  chk('ABSENT',      'ILLNESS'),
    '9':  chk('ABSENT',      'UNEXCUSED'),
    '10': chk('ABSENT',      'OTHER'),
    '11': chk('LATE',        'RECOGNIZED'),
    '12': chk('LATE',        'ILLNESS'),
    '13': chk('LATE',        'UNEXCUSED'),
    '14': chk('LATE',        'OTHER'),
    '15': chk('EARLY_LEAVE', 'RECOGNIZED'),
    '16': chk('EARLY_LEAVE', 'ILLNESS'),
    '17': chk('EARLY_LEAVE', 'UNEXCUSED'),
    '18': chk('EARLY_LEAVE', 'OTHER'),
    '19': chk('OUT',         'RECOGNIZED'),
    '20': chk('OUT',         'ILLNESS'),
    '21': chk('OUT',         'UNEXCUSED'),
    '22': chk('OUT',         'OTHER'),
    // 확인
    '23': `${data.confirmYear}년 ${data.confirmMonth}월 ${data.confirmDay}일`,
    '24': callTime,
    // 확인방법 체크
    '25': data.confirmMethod === 'PHONE'      ? CHK : UCHK,
    '26': data.confirmMethod === 'VISIT_IN'   ? CHK : UCHK,
    '27': data.confirmMethod === 'HOME_VISIT' ? CHK : UCHK,
    '28': data.confirmMethod === 'OTHER_WAY'  ? CHK : UCHK,
    // 첨부자료 — 병결
    '29': data.attachIll2   ? CHK : UCHK,
    '30': data.attachIll3   ? CHK : UCHK,
    // 첨부자료 — 출석인정 ①~⑦
    '31': data.attachRecog1 ? CHK : UCHK,
    '32': data.attachRecog2 ? CHK : UCHK,
    '33': data.attachRecog3 ? CHK : UCHK,
    '34': data.attachRecog4 ? CHK : UCHK,
    '35': data.attachRecog5 ? CHK : UCHK,
    '36': data.attachRecog6 ? CHK : UCHK,
    '37': data.attachRecog7 ? CHK : UCHK,
    // 기타
    '38': `${submitD.getFullYear()}년 ${submitD.getMonth() + 1}월 ${submitD.getDate()}일`,
    '39': data.guardianRelation,
    '40': data.guardianName,
    '41': data.attachDoc,
    '42': data.teacherName,
  }
}

// 설정 페이지 안내용 목록
export const PLACEHOLDER_LIST = [
  { key: '1',  desc: '출결유형 (결석/지각/조퇴/결과)' },
  { key: '2',  desc: '학생정보 (제 2학년 3반 15번)' },
  { key: '3',  desc: '학생이름' },
  { key: '4',  desc: '기간 (2026년 5월 22일(금) ~ 5월 23일(토) (1일간))' },
  { key: '5',  desc: '교시범위 (결석: 1교시~요일별마지막교시 / 지각·조퇴·결과: 해당 교시)' },
  { key: '6',  desc: '사유' },
  { key: '7',  desc: '체크: 결석 × 인정' },
  { key: '8',  desc: '체크: 결석 × 질병' },
  { key: '9',  desc: '체크: 결석 × 미인정' },
  { key: '10', desc: '체크: 결석 × 기타' },
  { key: '11', desc: '체크: 지각 × 인정' },
  { key: '12', desc: '체크: 지각 × 질병' },
  { key: '13', desc: '체크: 지각 × 미인정' },
  { key: '14', desc: '체크: 지각 × 기타' },
  { key: '15', desc: '체크: 조퇴 × 인정' },
  { key: '16', desc: '체크: 조퇴 × 질병' },
  { key: '17', desc: '체크: 조퇴 × 미인정' },
  { key: '18', desc: '체크: 조퇴 × 기타' },
  { key: '19', desc: '체크: 결과 × 인정' },
  { key: '20', desc: '체크: 결과 × 질병' },
  { key: '21', desc: '체크: 결과 × 미인정' },
  { key: '22', desc: '체크: 결과 × 기타' },
  { key: '23', desc: '확인일자 (기본값: 시작일, 직접 변경 가능)' },
  { key: '24', desc: '확인시각 (결석·지각: 아침시간 시작 10분 전 / 조퇴·결과: 조퇴시각 10분 전)' },
  { key: '25', desc: '체크: 확인방법 — 전화연락' },
  { key: '26', desc: '체크: 확인방법 — 보호자 내교' },
  { key: '27', desc: '체크: 확인방법 — 가정방문' },
  { key: '28', desc: '체크: 확인방법 — 기타' },
  { key: '29', desc: '체크: 2일 이내 병결' },
  { key: '30', desc: '체크: 3일 이상 병결' },
  { key: '31', desc: '체크: 출석인정 ① 천재지변·법정전염병 등' },
  { key: '32', desc: '체크: 출석인정 ② 학교장 허가 출전 등' },
  { key: '33', desc: '체크: 출석인정 ③ 봉사·특별교육이수' },
  { key: '34', desc: '체크: 출석인정 ④ 숙려제 참여기간' },
  { key: '35', desc: '체크: 출석인정 ⑤ 경조사' },
  { key: '36', desc: '체크: 출석인정 ⑥ 생리결석·지각·조퇴·결과' },
  { key: '37', desc: '체크: 출석인정 ⑦ 기타(학교장 허락)' },
  { key: '38', desc: '제출일자 (종료일 다음 평일)' },
  { key: '39', desc: '보호자관계 (부/모/조부/조모 등)' },
  { key: '40', desc: '보호자성명' },
  { key: '41', desc: '별도 첨부 서류 (예: 진단서·소견서 각 1부)' },
  { key: '42', desc: '담임교사 이름' },
] as const

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

async function fillHwpx(
  templateBytes: ArrayBuffer,
  placeholders: Record<string, string>,
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(templateBytes)

  for (const [name, file] of Object.entries(zip.files)) {
    if (!/^Contents\/section\d+\.xml$/.test(name)) continue
    let xml = await file.async('string')
    for (const [key, value] of Object.entries(placeholders)) {
      xml = xml.replaceAll(`{{${key}}}`, escXml(value))
    }
    zip.file(name, xml)
  }

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

async function loadTemplate(path: string): Promise<ArrayBuffer> {
  // @ts-ignore
  const bytes: number[] | null = await window.api?.readResource(path)
  if (!bytes) throw new Error(`HWPX 템플릿 없음: ${path}`)
  return new Uint8Array(bytes).buffer
}

export async function fillReportHwpx(data: FillData): Promise<Uint8Array> {
  const bytes = await loadTemplate('forms/신고서.hwpx')
  return fillHwpx(bytes, buildPlaceholders(data))
}

export async function fillMenstrualReportHwpx(data: FillData): Promise<Uint8Array> {
  const bytes = await loadTemplate('forms/신고서(생리).hwpx')
  return fillHwpx(bytes, buildPlaceholders(data))
}
