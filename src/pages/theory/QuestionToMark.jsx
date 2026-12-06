import { marksLabel } from '../../theory/helpers'
import { PartPrompt, QuestionHead } from './Questions'

// One question beside its model answer. While marking, each marking point has a row of marks to pick from (onMark). Afterwards (no onMark) it shows
// what the student gave.
export default function QuestionToMark({ question, score, markOf, onMark, onNone, notCounted = false }) {
  return (
    <article className="glass p-5">
      <QuestionHead question={question} />
      <ul className="m-0 grid list-none gap-5 p-0">
        {question.parts.map((part) => (
          <li key={part.label} className="grid gap-3">
            <div>
              <PartPrompt part={part} />
            </div>
            <div className="rounded-2xl border border-[var(--input-border)] p-3">
              <p className="m-0 mb-1 text-xs font-bold uppercase tracking-wide text-muted">Model answer</p>
              <p className="m-0 whitespace-pre-line leading-relaxed">{part.modelAnswer}</p>
              {part.finalAnswer && (
                <p className="mb-0 mt-2 text-sm font-semibold">
                  Final answer: {part.finalAnswer.value} {part.finalAnswer.unit}
                </p>
              )}
            </div>
            {part.markingPoints.map((point) => {
              const given = markOf(part.label, point.code)
              if (!onMark) {
                return (
                  <p key={point.code} className="m-0 flex gap-3 text-sm">
                    <strong className="w-20 shrink-0">{notCounted ? marksLabel(point.marks) : `${given ?? 0} of ${point.marks}`}</strong>
                    <span className="whitespace-pre-line">{point.description}</span>
                  </p>
                )
              }
              const name = `${question.id}-${part.label}-${point.code}`
              return (
                <fieldset key={point.code} className="m-0 min-w-0 border-0 p-0">
                  <legend className="mb-2 whitespace-pre-line text-sm">
                    <strong>
                      {point.code} ({marksLabel(point.marks)}):
                    </strong>{' '}
                    {point.description}
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: point.marks + 1 }, (_, n) => (
                      <label key={n} className="choice !w-auto min-w-14">
                        <input type="radio" className="choice-input" name={name} checked={given === n} onChange={() => onMark(part.label, point.code, n)} />
                        <span className="text-sm font-bold">
                          {n}
                          <span className="sr-only"> of {point.marks} marks</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )
            })}
          </li>
        ))}
      </ul>
      {onMark && (
        <p className="mb-0 mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <strong>
            {score.score} of {question.totalMarks}
            {score.left > 0 ? ` · ${score.left} to mark` : ''}
          </strong>
          <button type="button" className="link inline-flex min-h-11 items-center border-0 bg-transparent p-0 font-semibold" onClick={onNone}>
            I did not answer this one (all 0)
          </button>
        </p>
      )}
    </article>
  )
}
