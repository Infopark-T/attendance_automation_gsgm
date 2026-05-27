import { useState, useEffect, useRef } from 'react'
import type { Student } from '../App'
import type { ClassSettings } from '../lib/storage'
import { fillReportHwpx, fillMenstrualReportHwpx, type AttType, type Category, type ConfirmMethod, type FillData } from '../lib/fillHwpx'
import { TIMETABLE, calcTimes } from '../lib/timetable'

interface Props {
  students: Student[]
  classInfo: ClassSettings
}

interface Attachments {
  ill2: boolean     // 2일 이내 병결
  ill3: boolean     // 3일 이상 병결
  recog1: boolean   // ① 천재지변·법정전염병
  recog2: boolean   // ② 학교장 허가 출전
  recog3: boolean   // ③ 봉사·특별교육이수
  recog4: boolean   // ④ 숙려제
  recog5: boolean   // ⑤ 경조사
  recog6: boolean   // ⑥ 생리결석·지각·조퇴·결과
  recog7: boolean   // ⑦ 기타(학교장 허락)
}

interface FormState {
  attType: AttType
  category: Category
  startDate: string
  endDate: string
  periods: number[]
  reason: string
  confirmDate: string
  confirmMethod: ConfirmMethod
  attachments: Attachments
  attachDocPresets: string[]
  attachDoc: string
}

const CAT_LABELS: Record<Category, string> = {
  RECOGNIZED: '출석인정',
  ILLNESS: '질병',
  UNEXCUSED: '미인정',
  OTHER: '기타',
}

const ATT_LABELS: Record<AttType, string> = {
  ABSENT: '결석',
  LATE: '지각',
  EARLY_LEAVE: '조퇴',
  OUT: '결과',
}

const CONFIRM_LABELS: Record<ConfirmMethod, string> = {
  PHONE:      '전화연락',
  VISIT_IN:   '보호자 내교',
  HOME_VISIT: '가정방문',
  OTHER_WAY:  '기타',
}

const PERIOD_LABELS: Record<number, string> = {
  0: '아침',
  1: '1교시',
  2: '2교시',
  3: '3교시',
  4: '4교시',
  5: '점심',
  6: '5교시',
  7: '6교시',
  8: '7교시',
}

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']

function getDayInfo(dateStr: string): { label: string; cls: string } {
  if (!dateStr) return { label: '', cls: '' }
  const [y, m, d] = dateStr.split('-').map(Number)
  const day = new Date(y, m - 1, d).getDay()
  return {
    label: DAY_LABELS[day],
    cls: day === 0 ? 'text-red-500' : day === 6 ? 'text-blue-500' : 'text-zinc-400',
  }
}

function countWeekdays(start: Date, end: Date): number {
  let count = 0
  const cur = new Date(start)
  while (cur <= end) {
    const d = cur.getDay()
    if (d !== 0 && d !== 6) count++
    cur.setDate(cur.getDate() + 1)
  }
  return count
}

function shiftDate(dateStr: string, delta: number): string {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + delta)
  return d.toISOString().slice(0, 10)
}

function selectPeriods(attType: AttType, clicked: number, current: number[]): number[] {
  if (attType === 'LATE') return Array.from({ length: clicked }, (_, i) => i)
  if (attType === 'EARLY_LEAVE') return Array.from({ length: 9 - clicked }, (_, i) => clicked + i)
  return current.includes(clicked)
    ? current.filter(p => p !== clicked)
    : [...current, clicked]
}

const ATT_ACTION: Record<AttType, string> = {
  ABSENT: '결석', LATE: '지각', EARLY_LEAVE: '조퇴', OUT: '외출',
}

function generateReason(category: Category, attType: AttType, attachments: Attachments): string {
  const act = ATT_ACTION[attType]
  if (category === 'ILLNESS') return `질병(병명)으로 인한 ${act}`
  if (category === 'RECOGNIZED') {
    if (attachments.recog6) return `생리통으로 인한 출석인정 ${act}`
    if (attachments.recog5) return `(관계)상으로 인한 출석인정 ${act}`
    if (attachments.recog4) return `학업숙려제로 인한 출석인정 ${act}`
    if (attachments.recog2) return `학교장 허가 대회 출전으로 인한 출석인정 ${act}`
    return `로 인한 출석인정 ${act}`
  }
  return ''
}

function defaultAttachments(category: Category, attType: AttType, days: number): Partial<Attachments> {
  if (category === 'ILLNESS' && attType === 'ABSENT') {
    return days <= 2 ? { ill2: true } : { ill3: true }
  }
  if (category === 'RECOGNIZED') {
    return { recog6: true }
  }
  return {}
}

const DOC_PRESET_GROUPS = {
  ill2:      ['병원 자료(처방전, 진료확인서, 약제비 영수증)', '학부모 의견서', '담임교사 확인서'],
  ill3:      ['의사소견서', '진료확인서', '진단서'],
  recognized:['학부모 확인서', '보건교사 확인서', '사망진단서', '청첩장', '가족관계증명서', '내부결재문서', '관련공문서'],
  default:   ['병원 자료(처방전, 진료확인서, 약제비 영수증)', '학부모 의견서', '담임교사 확인서',
               '의사소견서', '진료확인서', '진단서', '학부모 확인서', '보건교사 확인서', '내부결재자료'],
}

function getDefaultDocPresets(category: Category, attachments: Attachments): string[] {
  if (category === 'ILLNESS') {
    if (attachments.ill3) return ['진료확인서']
    if (attachments.ill2) return ['병원 자료(처방전, 진료확인서, 약제비 영수증)']
  }
  if (category === 'RECOGNIZED') {
    if (attachments.recog6) return ['학부모 확인서']
    if (attachments.recog5) return ['사망진단서']
    if (attachments.recog2 || attachments.recog4 || attachments.recog7) return ['내부결재문서']
  }
  return []
}

function formatDocText(docs: string[]): string {
  if (docs.length === 0) return ''
  if (docs.length === 1) return `${docs[0]} 1부`
  return `${docs.join('·')} 각 1부`
}

const EMPTY_ATTACH: Attachments = {
  ill2: false, ill3: false,
  recog1: false, recog2: false, recog3: false, recog4: false,
  recog5: false, recog6: false, recog7: false,
}

export default function AttendanceForm({ students, classInfo }: Props) {
  const _t = new Date()
  const todayStr = `${_t.getFullYear()}-${String(_t.getMonth() + 1).padStart(2, '0')}-${String(_t.getDate()).padStart(2, '0')}`

  const [form, setForm] = useState<FormState>({
    attType: 'ABSENT',
    category: 'ILLNESS',
    startDate: todayStr,
    endDate: todayStr,
    periods: [],
    reason: '',
    confirmDate: todayStr,
    confirmMethod: 'PHONE',
    attachments: { ...EMPTY_ATTACH, ill2: true },
    attachDocPresets: [],
    attachDoc: '',
  })

  // 확인일자를 시작일에 자동 동기화
  const prevStartDate = useRef(todayStr)
  useEffect(() => {
    if (form.startDate !== prevStartDate.current) {
      prevStartDate.current = form.startDate
      setForm(prev => ({ ...prev, confirmDate: form.startDate }))
    }
  }, [form.startDate])

  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const set = <K extends keyof FormState>(key: K, val: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: val }))

  const setAttach = (key: keyof Attachments, val: boolean) =>
    setForm(prev => ({ ...prev, attachments: { ...prev.attachments, [key]: val } }))

  const toggleDocPreset = (doc: string) => {
    setForm(prev => {
      const presets = prev.attachDocPresets.includes(doc)
        ? prev.attachDocPresets.filter(d => d !== doc)
        : [...prev.attachDocPresets, doc]
      return { ...prev, attachDocPresets: presets, attachDoc: formatDocText(presets) }
    })
  }

  const { startTime, endTime } = calcTimes(form.attType, form.periods)
  const showPeriods = form.attType !== 'ABSENT'

  const days = (() => {
    if (!form.startDate || !form.endDate) return 1
    const s = new Date(form.startDate)
    const e = new Date(form.endDate)
    if (e < s) return 1
    return Math.max(1, countWeekdays(s, e))
  })()

  // 사유 자동 생성 (직접 수정 시 덮어쓰지 않음)
  const lastAutoReason = useRef('')
  useEffect(() => {
    const next = generateReason(form.category, form.attType, form.attachments)
    if (form.reason === '' || form.reason === lastAutoReason.current) {
      setForm(prev => ({ ...prev, reason: next }))
      lastAutoReason.current = next
    }
  }, [form.category, form.attType,
      form.attachments.recog2, form.attachments.recog4,
      form.attachments.recog5, form.attachments.recog6])

  // 첨부자료 자동 추천 (카테고리·일수 변경 시)
  const lastAutoAttach = useRef('')
  useEffect(() => {
    const key = `${form.category}-${form.attType}-${days}`
    if (key === lastAutoAttach.current) return
    lastAutoAttach.current = key
    const suggested = defaultAttachments(form.category, form.attType, days)
    setForm(prev => ({
      ...prev,
      attachments: { ...EMPTY_ATTACH, ...suggested },
    }))
  }, [form.category, form.attType, days])

  const getPeriodStyle = (p: number): 'missed' | 'anchor' | 'none' => {
    if (form.attType === 'LATE') {
      if (form.periods.includes(p)) return 'missed'
      if (p === form.periods.length && form.periods.length > 0) return 'anchor'
      return 'none'
    }
    if (form.attType === 'EARLY_LEAVE') {
      return form.periods.includes(p) ? 'missed' : 'none'
    }
    return form.periods.includes(p) ? 'missed' : 'none'
  }

  const getStartEndPeriod = (): { startPeriod: number | null; endPeriod: number | null } => {
    if (form.attType === 'ABSENT') {
      // 결석: 종료일의 요일로 마지막 교시 결정 (1=월 ~ 5=금)
      const dow = new Date(form.endDate).getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6
      const lastPeriod = (dow >= 1 && dow <= 5)
        ? (classInfo.dayLastPeriod?.[dow as 1 | 2 | 3 | 4 | 5] ?? 8)
        : 8
      return { startPeriod: 1, endPeriod: lastPeriod }
    }
    if (!form.periods.length) return { startPeriod: null, endPeriod: null }
    const sorted = [...form.periods].sort((a, b) => a - b)
    if (form.attType === 'LATE') return { startPeriod: 0, endPeriod: sorted[sorted.length - 1] }
    return { startPeriod: sorted[0], endPeriod: sorted[sorted.length - 1] }
  }

  const buildData = (student: Student): FillData => {
    const s = new Date(form.startDate)
    const e = new Date(form.endDate)
    const cd = new Date(form.confirmDate)
    const { startPeriod, endPeriod } = getStartEndPeriod()
    const a = form.attachments
    return {
      studentName: student.name,
      studentNumber: student.id,
      grade: Number(classInfo.grade) || 1,
      classnm: classInfo.classnm,
      attType: form.attType,
      category: form.category,
      startYear: s.getFullYear(), startMonth: s.getMonth() + 1, startDay: s.getDate(),
      endYear: e.getFullYear(),   endMonth: e.getMonth() + 1,   endDay: e.getDate(),
      days,
      startTime,
      endTime,
      startPeriod,
      endPeriod,
      reason: form.reason,
      confirmYear: cd.getFullYear(), confirmMonth: cd.getMonth() + 1, confirmDay: cd.getDate(),
      teacherName: classInfo.teacherName,
      guardianName: student.guardian,
      guardianRelation: student.guardianRelation ?? '',
      confirmMethod: form.confirmMethod,
      attachIll2:   a.ill2,
      attachIll3:   a.ill3,
      attachRecog1: a.recog1,
      attachRecog2: a.recog2,
      attachRecog3: a.recog3,
      attachRecog4: a.recog4,
      attachRecog5: a.recog5,
      attachRecog6: a.recog6,
      attachRecog7: a.recog7,
      attachDoc: form.attachDoc,
    }
  }

  const handleGenerate = async () => {
    if (!classInfo.grade || !classInfo.classnm) {
      alert('설정에서 학년과 반을 입력하세요.')
      return
    }
    const noRelation = students.filter(s => !s.guardianRelation)
    if (noRelation.length > 0) {
      const names = noRelation.map(s => s.name).join(', ')
      const ok = confirm(`보호자 관계가 입력되지 않은 학생이 있습니다:\n${names}\n\n그대로 생성하시겠습니까?`)
      if (!ok) return
    }
    setLoading(true)
    setStatus(null)
    try {
      const files: { name: string; data: number[] }[] = []
      for (const student of students) {
        const data = buildData(student)
        if (form.attachments.recog6) {
          const menstrualBytes = await fillMenstrualReportHwpx(data)
          files.push({ name: `신고서(생리)_${student.name}.hwpx`, data: Array.from(menstrualBytes) })
        } else {
          const bytes = await fillReportHwpx(data)
          files.push({ name: `신고서_${student.name}.hwpx`, data: Array.from(bytes) })
        }
      }
      // @ts-ignore
      await window.api?.openTemp(files)
      setStatus(`✅ ${files.length}개 파일 열림`)
    } catch (err) {
      setStatus(`❌ 오류: ${String(err)}`)
    } finally {
      setLoading(false)
    }
  }

  const RECOG_ITEMS: { key: keyof Attachments; label: string }[] = [
    { key: 'recog1', label: '① 천재지변·법정전염병' },
    { key: 'recog2', label: '② 학교장 허가 출전' },
    { key: 'recog3', label: '③ 봉사·특별교육이수' },
    { key: 'recog4', label: '④ 숙려제 참여' },
    { key: 'recog5', label: '⑤ 경조사' },
    { key: 'recog6', label: '⑥ 생리결석·지각·조퇴·결과' },
    { key: 'recog7', label: '⑦ 기타(학교장 허락)' },
  ]

  const isIllAbsent = form.category === 'ILLNESS' && form.attType === 'ABSENT'

  const activeDocPresets = (() => {
    if (form.category === 'RECOGNIZED') return DOC_PRESET_GROUPS.recognized
    if (isIllAbsent && form.attachments.ill3) return DOC_PRESET_GROUPS.ill3
    if (isIllAbsent && form.attachments.ill2) return DOC_PRESET_GROUPS.ill2
    return DOC_PRESET_GROUPS.default
  })()

  // 첨부 항목 바뀌면 별도 첨부 서류 기본값 재설정
  const lastDocContext = useRef('')
  useEffect(() => {
    const a = form.attachments
    const ctx = `${form.category}-${a.ill2}-${a.ill3}-${a.recog2}-${a.recog4}-${a.recog5}-${a.recog6}-${a.recog7}`
    if (ctx === lastDocContext.current) return
    lastDocContext.current = ctx
    const presets = getDefaultDocPresets(form.category, form.attachments)
    setForm(prev => ({ ...prev, attachDocPresets: presets, attachDoc: formatDocText(presets) }))
  }, [form.category, form.attachments.ill2, form.attachments.ill3,
      form.attachments.recog2, form.attachments.recog4, form.attachments.recog5,
      form.attachments.recog6, form.attachments.recog7])

  // ill2 / ill3 상호 배타 토글
  const toggleIllType = (key: 'ill2' | 'ill3') => {
    const isOn = !form.attachments[key]
    setForm(prev => ({
      ...prev,
      attachments: {
        ...prev.attachments,
        ill2: key === 'ill2' ? isOn : false,
        ill3: key === 'ill3' ? isOn : false,
      },
    }))
  }

  // recog ①~⑦ 상호 배타 토글
  type RecogKey = 'recog1' | 'recog2' | 'recog3' | 'recog4' | 'recog5' | 'recog6' | 'recog7'
  const toggleRecogType = (key: RecogKey) => {
    const isOn = !form.attachments[key]
    setForm(prev => ({
      ...prev,
      attachments: {
        ...prev.attachments,
        recog1: false, recog2: false, recog3: false, recog4: false,
        recog5: false, recog6: false, recog7: false,
        [key]: isOn,
      },
    }))
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* 출결 유형 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-2.5">
        <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">출결 유형</p>
        <div className="flex gap-2">
          {(Object.keys(CAT_LABELS) as Category[]).map(c => (
            <button key={c} onClick={() => set('category', c)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                form.category === c ? 'bg-amber-500 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {CAT_LABELS[c]}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {(Object.keys(ATT_LABELS) as AttType[]).map(t => (
            <button key={t} onClick={() => { set('attType', t); set('periods', []) }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                form.attType === t ? 'bg-indigo-500 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {ATT_LABELS[t]}
            </button>
          ))}
        </div>
        <p className="text-xs text-zinc-400">
          선택: <span className="font-semibold text-zinc-700">{CAT_LABELS[form.category]} {ATT_LABELS[form.attType]}</span>
        </p>
      </div>

      {/* 기간 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">기간</p>
          <div className="flex items-center gap-3">
            {form.attType === 'ABSENT' && (() => {
              const { startPeriod, endPeriod } = getStartEndPeriod()
              const sLabel = startPeriod !== null ? (PERIOD_LABELS[startPeriod] ?? '') : ''
              const eLabel = endPeriod   !== null ? (PERIOD_LABELS[endPeriod]   ?? '') : ''
              return sLabel && eLabel ? (
                <span className="text-[11px] text-indigo-500 font-medium bg-indigo-50 px-2 py-0.5 rounded-full">
                  교시범위: {sLabel} ~ {eLabel}
                </span>
              ) : null
            })()}
            <p className="text-xs text-zinc-500">수업일수: <span className="font-semibold text-zinc-700">{days}일</span></p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(['startDate', 'endDate'] as const).map(field => {
            const { label: dayLabel, cls: dayColor } = getDayInfo(form[field])
            const setDate = (val: string) => {
              setForm(prev => {
                if (field === 'startDate') return { ...prev, startDate: val, endDate: prev.endDate < val ? val : prev.endDate }
                return { ...prev, endDate: val, startDate: prev.startDate > val ? val : prev.startDate }
              })
            }
            return (
              <div key={field}>
                <label className="text-xs text-zinc-500 mb-1 block">{field === 'startDate' ? '시작일' : '종료일'}</label>
                <div className="flex items-center gap-1">
                  <button onClick={() => setDate(shiftDate(form[field], -1))}
                    className="px-2 py-2 text-sm bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors font-medium text-zinc-600 leading-none">−</button>
                  <input type="date" value={form[field]} onChange={e => setDate(e.target.value)}
                    className="flex-1 border border-zinc-300 rounded-lg px-2 py-2 text-sm min-w-0" />
                  <button onClick={() => setDate(shiftDate(form[field], 1))}
                    className="px-2 py-2 text-sm bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors font-medium text-zinc-600 leading-none">+</button>
                  <span className={`text-sm font-semibold w-5 text-center shrink-0 ${dayColor}`}>{dayLabel}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 교시 선택 */}
      {showPeriods && (
        <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">교시 선택</p>
            {form.attType === 'LATE' && (
              <span className="text-xs font-semibold text-indigo-500 bg-indigo-50 border border-indigo-200 rounded-md px-2 py-0.5">
                👆 등교한 교시를 클릭하세요
              </span>
            )}
            {form.attType === 'EARLY_LEAVE' && (
              <span className="text-xs font-semibold text-indigo-500 bg-indigo-50 border border-indigo-200 rounded-md px-2 py-0.5">
                👆 조퇴한 교시를 클릭하세요
              </span>
            )}
            {form.attType === 'OUT' && (
              <span className="text-[11px] text-zinc-400">빠진 교시를 직접 선택</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(PERIOD_LABELS).map(([p, label]) => {
              const num = Number(p)
              const style = getPeriodStyle(num)
              return (
                <button key={p}
                  onClick={() => set('periods', selectPeriods(form.attType, num, form.periods))}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    style === 'missed' ? 'bg-indigo-500 text-white'
                    : style === 'anchor' ? 'bg-green-500 text-white ring-2 ring-green-300'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                >
                  <div>{label}</div>
                  <div className="text-[10px] opacity-75">{TIMETABLE[num].start}</div>
                </button>
              )
            })}
          </div>
          {form.periods.length > 0 && (
            <div className="text-xs text-zinc-500 flex items-center gap-2 flex-wrap">
              <span>빠진 시간: <span className="font-semibold text-zinc-700">{startTime} ~ {endTime}</span></span>
              {form.attType === 'LATE' && (
                <span className="text-green-600 font-medium">(등교: {PERIOD_LABELS[form.periods.length]})</span>
              )}
              {form.attType === 'EARLY_LEAVE' && (
                <span className="text-green-600 font-medium">(조퇴: {PERIOD_LABELS[form.periods[0]]})</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* 사유 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-2">
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">사유</p>
          <span className="text-[11px] text-red-500 bg-red-50 border border-red-100 rounded-md px-2 py-0.5">
            ✏️ <strong>병명, 사유</strong>를 수정하세요!
          </span>
        </div>
        <textarea
          value={form.reason}
          onChange={e => set('reason', e.target.value)}
          rows={2}
          placeholder="예) 감기로 인한 발열 및 복통으로 의사 진단 후 가정 요양"
          className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-200"
        />
      </div>

      {/* 확인일자 + 확인 방법 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide shrink-0">확인일자</p>
          <div className="flex items-center gap-1 flex-1">
            <button onClick={() => set('confirmDate', shiftDate(form.confirmDate, -1))}
              className="px-2 py-1.5 text-sm bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors font-medium text-zinc-600 leading-none">−</button>
            <input type="date" value={form.confirmDate} onChange={e => set('confirmDate', e.target.value)}
              className="flex-1 border border-zinc-300 rounded-lg px-2 py-1.5 text-sm min-w-0" />
            <button onClick={() => set('confirmDate', shiftDate(form.confirmDate, 1))}
              className="px-2 py-1.5 text-sm bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors font-medium text-zinc-600 leading-none">+</button>
            <button onClick={() => set('confirmDate', form.startDate)}
              className="px-2 py-1.5 text-xs bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors text-zinc-500 shrink-0">시작일</button>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">확인 방법</p>
          <div className="flex gap-2">
            {(Object.keys(CONFIRM_LABELS) as ConfirmMethod[]).map(m => (
              <button key={m} onClick={() => set('confirmMethod', m)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                  form.confirmMethod === m ? 'bg-teal-500 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                {CONFIRM_LABELS[m]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 서류 설정 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-4 space-y-3">
        <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">서류 설정</p>

        {/* 질병 결석: 2일 이내 / 3일 이상 (상호 배타) */}
        {isIllAbsent && (
          <div className="flex gap-2">
            {([
              { key: 'ill2' as const, label: '2일 이내 병결' },
              { key: 'ill3' as const, label: '3일 이상 병결' },
            ]).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => toggleIllType(key)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                  form.attachments[key]
                    ? 'bg-indigo-500 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                {form.attachments[key] ? '☑ ' : '☐ '}{label}
              </button>
            ))}
          </div>
        )}

        {/* 출석인정 ①~⑦ (상호 배타) */}
        {form.category === 'RECOGNIZED' && (
          <div className="flex flex-wrap gap-2">
            {RECOG_ITEMS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => toggleRecogType(key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  form.attachments[key]
                    ? 'bg-indigo-500 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                {form.attachments[key] ? '☑ ' : '☐ '}{label}
              </button>
            ))}
          </div>
        )}

        {/* 별도 첨부 서류 */}
        <div className="space-y-2">
          <p className="text-xs text-zinc-400 font-medium">별도 첨부 서류</p>
          <div className="flex flex-wrap gap-1.5">
            {activeDocPresets.map(doc => (
              <button
                key={doc}
                onClick={() => toggleDocPreset(doc)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  form.attachDocPresets.includes(doc)
                    ? 'bg-teal-500 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                {doc}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={form.attachDoc}
            onChange={e => set('attachDoc', e.target.value)}
            placeholder="예) 진단서·소견서 각 1부"
            className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>
      </div>

      {/* 생성 버튼 */}
      <button
        onClick={handleGenerate}
        disabled={loading}
        className={`w-full py-3.5 rounded-xl text-white font-semibold text-sm transition-colors ${
          loading ? 'bg-zinc-400 cursor-not-allowed' : 'bg-indigo-500 hover:bg-indigo-600 active:bg-indigo-700'
        }`}
      >
        {loading ? `⏳ 생성 중... (${students.length}명)` : `🖨 신고서 생성 및 열기 (${students.length}명)`}
      </button>

      {status && (
        <div className={`text-center text-sm py-2 px-4 rounded-lg ${
          status.startsWith('✅') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
        }`}>
          {status}
        </div>
      )}

      <p className="text-center text-xs text-zinc-700 pb-2">
        만든이: 박효상T · v1.2.0 &nbsp;|&nbsp; 문의: GBeeTalk 박효상 · hsprk22@gmail.com
      </p>
    </div>
  )
}
