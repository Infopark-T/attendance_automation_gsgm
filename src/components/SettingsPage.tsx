import { useState, useRef, useEffect } from 'react'
import * as XLSX from 'xlsx'
import type { Student } from '../App'
import type { ClassSettings, DayLastPeriod } from '../lib/storage'
import { saveSettings } from '../lib/storage'
import { PLACEHOLDER_LIST } from '../lib/fillHwpx'

// 교시 인덱스 → 표시 레이블 (점심(5), 아침(0) 제외)
const PERIOD_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: '1교시' },
  { value: 2, label: '2교시' },
  { value: 3, label: '3교시' },
  { value: 4, label: '4교시' },
  { value: 6, label: '5교시' },
  { value: 7, label: '6교시' },
  { value: 8, label: '7교시' },
]
const DAY_NAMES: Record<keyof DayLastPeriod, string> = { 1: '월', 2: '화', 3: '수', 4: '목', 5: '금' }

function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ['번호', '이름', '보호자', '관계'],
    [1, '홍길동', '홍부모', '부'],
    [2, '김철수', '김부모', '모'],
    [3, '이영희', '이부모', '모'],
  ])
  ws['!cols'] = [{ wch: 6 }, { wch: 12 }, { wch: 12 }, { wch: 6 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '학생명단')
  XLSX.writeFile(wb, '학생명단_양식.xlsx')
}

interface Props {
  settings: ClassSettings
  onChange: (s: ClassSettings) => void
  onDirtyChange: (dirty: boolean) => void
}

function parseXlsx(buf: ArrayBuffer): Student[] {
  const wb = XLSX.read(buf, { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const rows: Record<string, string>[] = XLSX.utils.sheet_to_json(ws, { defval: '' })
  if (!rows.length) return []

  const keys = Object.keys(rows[0])
  const find = (...candidates: string[]) =>
    keys.find(k => candidates.some(c => k.toLowerCase().includes(c.toLowerCase()))) ?? ''

  const idKey       = find('번호', '학번', 'no', 'num', 'id')
  const nameKey     = find('이름', '학생', 'name')
  const guardKey    = find('보호자', '학부모', '부모', 'guardian', 'parent')
  const relationKey = find('관계', '부모관계', 'relation')

  return rows
    .map((row, i) => ({
      id:               Number(row[idKey]) || i + 1,
      name:             String(row[nameKey] ?? '').trim(),
      guardian:         String(row[guardKey] ?? '').trim(),
      guardianRelation: String(row[relationKey] ?? '').trim(),
    }))
    .filter(s => s.name)
}

function HwpxGuide() {
  const [open, setOpen] = useState(false)
  const allText = PLACEHOLDER_LIST.map(p => `{{${p.key}}}`).join('\n')

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
      >
        <span>HWPX 서식 템플릿 작성 안내</span>
        <span className="text-zinc-400 text-xs">{open ? '▲ 접기' : '▼ 펼치기'}</span>
      </button>

      {open && (
        <div className="border-t border-zinc-100 p-5 space-y-4">
          <div className="text-xs text-zinc-500 space-y-1 leading-relaxed">
            <p>1. 한컴 오피스에서 신고서 양식을 열고, 각 필드 위치에 아래 플레이스홀더를 입력합니다.</p>
            <p>2. 체크 항목(<span className="font-mono bg-zinc-100 px-1 rounded">{'{{체크_결석_질병}}'}</span> 등)은 선택된 경우 <strong>√</strong> 로 치환됩니다.</p>
            <p>3. 저장 시 <strong>파일 → 다른 이름으로 저장 → HWPX</strong> 형식 선택.</p>
            <p>4. 파일명을 <span className="font-mono bg-zinc-100 px-1 rounded">신고서.hwpx</span>로 저장 후 <span className="font-mono bg-zinc-100 px-1 rounded">resources/forms/</span> 폴더에 넣으세요.</p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-semibold text-zinc-600">전체 플레이스홀더 목록</p>
              <button
                onClick={() => navigator.clipboard.writeText(allText)}
                className="text-[11px] px-2 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-600 rounded transition-colors"
              >
                전체 복사
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-zinc-200 divide-y divide-zinc-100">
              {PLACEHOLDER_LIST.map(p => (
                <div key={p.key} className="flex items-center gap-3 px-3 py-1.5 hover:bg-zinc-50">
                  <span className="font-mono text-xs text-indigo-500 w-44 shrink-0">{`{{${p.key}}}`}</span>
                  <span className="text-xs text-zinc-500">{p.desc}</span>
                  <button
                    onClick={() => navigator.clipboard.writeText(`{{${p.key}}}`)}
                    className="ml-auto text-[10px] text-zinc-400 hover:text-zinc-600 shrink-0"
                  >
                    복사
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-700 leading-relaxed">
            <strong>주의:</strong> 플레이스홀더가 같은 서식(폰트·크기·색)으로 한 번에 입력되어야 합니다.
            중간에 스타일이 바뀌면 HWP가 XML을 분리해서 치환이 안 될 수 있습니다.
          </div>
        </div>
      )}
    </div>
  )
}

export default function SettingsPage({ settings, onChange, onDirtyChange }: Props) {
  const [local, setLocal] = useState<ClassSettings>(settings)
  const [saved, setSaved] = useState(false)
  const [editIdx, setEditIdx] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    onDirtyChange(JSON.stringify(local) !== JSON.stringify(settings))
  }, [local, settings])

  const update = <K extends keyof ClassSettings>(key: K, val: ClassSettings[K]) =>
    setLocal(prev => ({ ...prev, [key]: val }))

  const handleSave = () => {
    saveSettings(local)
    onChange(local)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleFile = (buf: ArrayBuffer) => {
    const students = parseXlsx(buf)
    if (!students.length) {
      alert('학생 정보를 찾을 수 없습니다.\n컬럼명(번호, 이름, 보호자)을 확인해주세요.')
      return
    }
    setLocal(prev => ({ ...prev, students }))
    setSaved(false)
  }

  const handleElectronOpen = async () => {
    // @ts-ignore
    const result: number[] | null = await window.api?.openXlsx()
    if (!result) return
    handleFile(new Uint8Array(result).buffer)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => handleFile(ev.target?.result as ArrayBuffer)
    reader.readAsArrayBuffer(file)
  }

  const updateStudent = (idx: number, field: keyof Student, val: string) => {
    const next = local.students.map((s, i) =>
      i === idx ? { ...s, [field]: field === 'id' ? Number(val) : val } : s,
    )
    setLocal(prev => ({ ...prev, students: next }))
    setSaved(false)
  }

  const removeStudent = (idx: number) => {
    setLocal(prev => ({ ...prev, students: prev.students.filter((_, i) => i !== idx) }))
    setSaved(false)
  }

  const addStudent = () => {
    const maxId = local.students.reduce((m, s) => Math.max(m, s.id), 0)
    setLocal(prev => ({
      ...prev,
      students: [...prev.students, { id: maxId + 1, name: '', guardian: '', guardianRelation: '' }],
    }))
    setEditIdx(local.students.length)
    setSaved(false)
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-5">
      {/* 학급 기본 정보 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
        <p className="text-sm font-semibold text-zinc-700">학급 기본 정보</p>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-zinc-500 mb-1 block">학년</label>
            <input
              type="text"
              value={local.grade}
              onChange={e => { update('grade', e.target.value); setSaved(false) }}
              placeholder="2"
              className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-500 mb-1 block">반</label>
            <input
              type="text"
              value={local.classnm}
              onChange={e => { update('classnm', e.target.value); setSaved(false) }}
              placeholder="3"
              className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-500 mb-1 block">담임교사 이름</label>
            <input
              type="text"
              value={local.teacherName}
              onChange={e => { update('teacherName', e.target.value); setSaved(false) }}
              placeholder="홍담임"
              className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {/* 요일별 마지막 교시 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3">
        <div>
          <p className="text-sm font-semibold text-zinc-700">요일별 마지막 교시</p>
          <p className="text-xs text-zinc-400 mt-0.5">결석 시 교시범위가 <strong>1교시 ~ 설정값</strong>으로 자동 입력됩니다</p>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {([1, 2, 3, 4, 5] as (keyof DayLastPeriod)[]).map(day => (
            <div key={day} className="space-y-1">
              <label className="text-xs font-semibold text-zinc-500 block text-center">
                {DAY_NAMES[day]}
              </label>
              <select
                value={local.dayLastPeriod?.[day] ?? 8}
                onChange={e => {
                  const next: DayLastPeriod = { ...local.dayLastPeriod, [day]: Number(e.target.value) }
                  setLocal(prev => ({ ...prev, dayLastPeriod: next }))
                  setSaved(false)
                }}
                className="w-full border border-zinc-300 rounded-lg px-2 py-2 text-sm text-center"
              >
                {PERIOD_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* xlsx 업로드 */}
      <div className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-zinc-700">학생 명단 xlsx 불러오기</p>
          <button
            onClick={downloadTemplate}
            className="text-xs px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors flex items-center gap-1 font-semibold"
          >
            ⬇ 양식 다운로드
          </button>
        </div>
        <p className="text-xs text-zinc-400">
          필수 컬럼: <span className="font-mono bg-zinc-100 px-1 rounded">번호</span>{' '}
          <span className="font-mono bg-zinc-100 px-1 rounded">이름</span>{' '}
          <span className="font-mono bg-zinc-100 px-1 rounded">보호자</span>
        </p>
        <div
          className="border-2 border-dashed border-zinc-300 rounded-lg p-5 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors"
          onDragOver={e => e.preventDefault()}
          onDrop={handleDrop}
          onClick={handleElectronOpen}
        >
          <p className="text-sm font-medium text-zinc-600">📂 xlsx 파일을 클릭하거나 드래그해서 업로드</p>
          {local.students.length > 0 && (
            <p className="text-xs text-indigo-500 mt-1">현재 {local.students.length}명 등록됨 — 다시 업로드하면 덮어씁니다</p>
          )}
        </div>
        <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden"
          onChange={e => {
            const file = e.target.files?.[0]; if (!file) return
            const reader = new FileReader()
            reader.onload = ev => handleFile(ev.target?.result as ArrayBuffer)
            reader.readAsArrayBuffer(file)
            e.target.value = ''
          }}
        />
      </div>

      {/* 학생 명단 편집 */}
      {local.students.length > 0 && (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
            <p className="text-sm font-semibold text-zinc-700">학생 명단 ({local.students.length}명)</p>
            <button
              onClick={addStudent}
              className="text-xs px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-600 rounded-lg transition-colors"
            >
              + 추가
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto">
            <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-zinc-50 border-b border-zinc-100 text-xs text-zinc-400 font-medium sticky top-0">
              <span className="col-span-1">번호</span>
              <span className="col-span-3">이름</span>
              <span className="col-span-4">보호자</span>
              <span className="col-span-3">관계</span>
              <span className="col-span-1" />
            </div>

            {local.students.map((s, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 px-4 py-1.5 border-b border-zinc-50 items-center hover:bg-zinc-50"
                onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setEditIdx(null) }}
              >
                {editIdx === idx ? (
                  <>
                    <input
                      type="number"
                      value={s.id}
                      onChange={e => updateStudent(idx, 'id', e.target.value)}
                      className="col-span-1 border border-zinc-300 rounded px-1 py-0.5 text-xs w-full"
                    />
                    <input
                      autoFocus
                      value={s.name}
                      onChange={e => updateStudent(idx, 'name', e.target.value)}
                      className="col-span-3 border border-zinc-300 rounded px-1 py-0.5 text-xs w-full"
                    />
                    <input
                      value={s.guardian}
                      onChange={e => updateStudent(idx, 'guardian', e.target.value)}
                      className="col-span-4 border border-zinc-300 rounded px-1 py-0.5 text-xs w-full"
                    />
                    <div className="col-span-3 flex gap-1 flex-wrap">
                      {['부', '모', '조부', '조모', '기타'].map(rel => (
                        <button
                          key={rel}
                          type="button"
                          onClick={() => updateStudent(idx, 'guardianRelation', rel)}
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                            s.guardianRelation === rel
                              ? 'bg-indigo-500 text-white'
                              : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                          }`}
                        >
                          {rel}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <span className="col-span-1 text-xs text-zinc-400">{s.id}</span>
                    <span
                      className="col-span-3 text-sm text-zinc-800 cursor-text"
                      onClick={() => setEditIdx(idx)}
                    >
                      {s.name || <span className="text-zinc-300 italic">이름 없음</span>}
                    </span>
                    <span
                      className="col-span-4 text-xs text-zinc-500 cursor-text"
                      onClick={() => setEditIdx(idx)}
                    >
                      {s.guardian || <span className="text-zinc-300">—</span>}
                    </span>
                    <span className="col-span-3" onClick={() => setEditIdx(idx)}>
                      {s.guardianRelation ? (
                        <span className="text-[11px] font-medium px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded cursor-text">
                          {s.guardianRelation}
                        </span>
                      ) : (
                        <span className="text-[11px] text-zinc-300 cursor-text">—</span>
                      )}
                    </span>
                  </>
                )}
                <button
                  onClick={() => removeStudent(idx)}
                  className="col-span-1 text-zinc-300 hover:text-red-400 text-xs text-right transition-colors"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HWPX 템플릿 안내 */}
      <HwpxGuide />

      {/* 저장 버튼 */}
      <button
        onClick={handleSave}
        className={`w-full py-3 rounded-xl text-white font-semibold text-sm transition-colors ${
          saved ? 'bg-green-500' : 'bg-indigo-500 hover:bg-indigo-600'
        }`}
      >
        {saved ? '✅ 저장됨' : '설정 저장'}
      </button>

      <p className="text-center text-xs text-zinc-700 pb-1">
        만든이: 박효상T · v1.2.0 &nbsp;|&nbsp; 문의: GBeeTalk 박효상 · hsprk22@gmail.com
      </p>

      <p className="text-center text-[11px] text-zinc-300 pb-2">
        Icons made by{' '}
        <a
          href="https://www.flaticon.com/authors/fzyn"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-zinc-400"
        >
          fzyn
        </a>
        {' '}from{' '}
        <a
          href="https://www.flaticon.com"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-zinc-400"
        >
          www.flaticon.com
        </a>
      </p>
    </div>
  )
}
