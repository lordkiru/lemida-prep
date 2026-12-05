import { trackLabel } from '../exams'

// "Which exam?" for a student preparing for JAMB as well as WAEC/NECO. A student with only one sees nothing.
export default function ExamSwitch({ user, track, tracks, onChoose, className = 'mb-5' }) {
  if (tracks.length < 2) return null
  return (
    <div role="group" aria-label="Which exam" className={`flex flex-wrap gap-2 ${className}`}>
      {tracks.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={track === t}
          onClick={() => onChoose(t)}
          className={`min-h-10 rounded-full border-[1.5px] px-5 text-sm font-bold ${track === t ? 'border-accent bg-[var(--choice-on)] text-accent' : 'border-[var(--input-border)]'}`}
        >
          {trackLabel(t, user)}
        </button>
      ))}
    </div>
  )
}
