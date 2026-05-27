import { useState, useEffect } from 'react'
import { loadSettings, type ClassSettings } from './lib/storage'
import AttendanceForm from './components/AttendanceForm'
import StudentTable from './components/StudentTable'
import SettingsPage from './components/SettingsPage'

type Tab = 'form' | 'settings'

export interface Student {
  id: number
  name: string
  guardian: string
  guardianRelation: string  // 예: 부, 모, 조부, 조모, 기타
}

export default function App() {
  const [tab, setTab] = useState<Tab>('form')
  const [settings, setSettings] = useState<ClassSettings>(loadSettings)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [isSettingsDirty, setIsSettingsDirty] = useState(false)

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isSettingsDirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isSettingsDirty])

  const handleTabChange = (next: Tab) => {
    if (next !== 'settings' && isSettingsDirty) {
      if (!confirm('설정에 저장되지 않은 변경사항이 있습니다.\n저장하지 않고 이동하시겠습니까?')) return
    }
    setTab(next)
  }

  const students = settings.students

  const handleSettingsChange = (s: ClassSettings) => {
    setSettings(s)
    setSelected(prev => new Set([...prev].filter(id => s.students.some(st => st.id === id))))
  }

  const toggleStudent = (id: number) =>
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const toggleAll = () =>
    setSelected(prev =>
      prev.size === students.length ? new Set() : new Set(students.map(s => s.id)),
    )

  const selectedStudents = students.filter(s => selected.has(s.id))
  const needsSetup = !students.length || !settings.grade || !settings.classnm || !settings.teacherName

  return (
    <div className="flex flex-col h-screen bg-zinc-100">
      <header className="bg-white border-b border-zinc-200 px-5 flex items-center gap-0 shrink-0">
        <span className="text-base font-bold text-zinc-800 mr-6 py-3">경산여중 출결문서뚝딱</span>

        {(['form', 'settings'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => handleTabChange(t)}
            className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
              tab === t
                ? 'border-zinc-800 text-zinc-800 bg-zinc-50'
                : 'border-transparent text-zinc-400 hover:text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            {t === 'form' ? '서류 작성' : '설정'}
            {t === 'settings' && needsSetup && (
              <span className="ml-1.5 inline-flex items-center justify-center w-1.5 h-1.5 rounded-full bg-red-400" />
            )}
          </button>
        ))}

        {tab === 'form' && !needsSetup && (
          <span className="ml-auto text-xs text-zinc-800 font-medium">
            {settings.grade}학년 {settings.classnm}반 · {settings.teacherName} 선생님
          </span>
        )}
      </header>

      {tab === 'settings' ? (
        <div className="flex-1 overflow-y-auto">
          <SettingsPage settings={settings} onChange={handleSettingsChange} onDirtyChange={setIsSettingsDirty} />
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          <div className="flex flex-col w-64 shrink-0 bg-white border-r border-zinc-200 overflow-hidden">
            {students.length > 0 ? (
              <StudentTable
                students={students}
                selected={selected}
                onToggle={toggleStudent}
                onToggleAll={toggleAll}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-3">
                <p className="text-zinc-400 text-sm">학생 명단이 없습니다</p>
                <button
                  onClick={() => setTab('settings')}
                  className="text-xs px-3 py-1.5 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600"
                >
                  설정에서 등록하기
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {needsSetup ? (
              <div className="h-full flex flex-col items-center justify-center gap-4">
                <div className="text-5xl">⚙️</div>
                <p className="text-base font-medium text-zinc-500">설정이 필요합니다</p>
                <p className="text-sm text-zinc-400">학년·반·담임 이름과 학생 명단을 먼저 등록해주세요.</p>
                <button
                  onClick={() => setTab('settings')}
                  className="px-4 py-2 bg-indigo-500 text-white text-sm rounded-lg hover:bg-indigo-600"
                >
                  설정 페이지로 이동
                </button>

                <div className="mt-2 max-w-sm w-full bg-amber-50 border-2 border-amber-400 rounded-xl p-4 space-y-2">
                  <p className="text-sm font-bold text-amber-800">⚠️ 한컴오피스 보안 설정 필수!</p>
                  <p className="text-xs text-amber-700 leading-relaxed">
                    서류 파일이 자동으로 열리려면 한컴오피스에서 아래와 같이 설정해야 합니다.
                  </p>
                  <ol className="text-xs text-amber-800 font-medium space-y-1 list-decimal list-inside">
                    <li>한글 프로그램 실행</li>
                    <li>상단 <strong>보안</strong> 탭 클릭</li>
                    <li><strong>문서 보안 설정</strong> 클릭</li>
                    <li>보안 수준을 <strong>낮음</strong>으로 변경</li>
                  </ol>
                </div>
              </div>
            ) : selectedStudents.length > 0 ? (
              <AttendanceForm students={selectedStudents} classInfo={settings} />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-zinc-400">
                <div className="text-5xl mb-3">📋</div>
                <p className="text-base font-medium text-zinc-500">왼쪽에서 학생을 선택하세요</p>
                <p className="text-center text-xs text-zinc-700 mt-8">
                  만든이: 박효상T · v1.0.0 &nbsp;|&nbsp; 문의: GBeeTalk 박효상 · hsprk22@gmail.com
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
