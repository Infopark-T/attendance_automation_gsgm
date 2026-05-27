import type { Student } from '../App'

interface Props {
  students: Student[]
  selected: Set<number>
  onToggle: (id: number) => void
  onToggleAll: () => void
}

export default function StudentTable({ students, selected, onToggle, onToggleAll }: Props) {
  const allChecked = selected.size === students.length

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <div className="px-3 py-2 border-b border-zinc-100 flex items-center justify-between shrink-0">
        <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-600 font-medium select-none">
          <input
            type="checkbox"
            checked={allChecked}
            onChange={onToggleAll}
            className="accent-indigo-500"
          />
          전체 선택 ({selected.size}/{students.length})
        </label>
      </div>

      <div className="flex-1 overflow-y-auto">
        {students.map(s => (
          <label
            key={s.id}
            className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer border-b border-zinc-50 select-none hover:bg-zinc-50 transition-colors ${
              selected.has(s.id) ? 'bg-indigo-50' : ''
            }`}
          >
            <input
              type="checkbox"
              checked={selected.has(s.id)}
              onChange={() => onToggle(s.id)}
              className="accent-indigo-500 shrink-0"
            />
            <span className="text-xs text-zinc-400 w-6 shrink-0">{s.id}</span>
            <span className="text-sm font-medium text-zinc-800 flex-1">{s.name}</span>
            <span className="text-xs text-zinc-400 flex items-center gap-1 min-w-0">
              <span className="truncate">{s.guardian}</span>
              <span
                className={`shrink-0 text-[10px] font-medium px-1 py-0.5 rounded ${
                  s.guardianRelation
                    ? 'bg-indigo-100 text-indigo-500'
                    : 'bg-zinc-100 text-zinc-300'
                }`}
              >
                {s.guardianRelation || '—'}
              </span>
            </span>
          </label>
        ))}
      </div>
    </div>
  )
}
