import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../api'
import Notice from '../../components/Notice'
import { bySection, isCounted, markOf, marksLabel, noMarks, paperScore, pickedSections, questionScore, withMark } from '../../theory/helpers'
import QuestionToMark from './QuestionToMark'

// Paper 2 after hand-in: the student says which Section B questions they answered, then gives themselves marks for each marking point beside the
// model answer. Every mark is saved as it is given. "Finish marking" asks the server for the score, after which nothing can be changed.
export default function Marking({ theory, onChange }) {
  const mockId = theory.mockId
  const layout = theory.paper
  const [chosen, setChosen] = useState(theory.chosen)
  const [marks, setMarks] = useState(theory.marks)
  const [unsaved, setUnsaved] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(new Map()) // what the server has not confirmed yet: key -> the latest save
  const chain = useRef(Promise.resolve()) // saves go one after another, so a change of mind cannot arrive out of order
  const confirmYes = useRef(null)

  // keeps trying nothing by itself: a failed save stays pending, shown on screen with "Try again"
  const flush = useCallback(() => {
    chain.current = chain.current.then(async () => {
      for (const [key, save] of [...pending.current]) {
        try {
          await save()
          if (pending.current.get(key) === save) pending.current.delete(key)
        } catch (err) {
          if (err.code === 'THEORY_DONE') {
            pending.current.clear()
            const data = await api.theoryPaper.get(mockId).catch(() => null)
            if (data) onChange(data.theory)
          } else if (err.status >= 400 && err.status < 500 && err.status !== 429) {
            pending.current.delete(key) // refused: sending it again would be refused again
            setError(err.message)
          }
        }
      }
      setUnsaved(pending.current.size)
    })
    return chain.current
  }, [mockId, onChange])

  function queue(key, save) {
    pending.current.delete(key) // the newest goes to the back of the line
    pending.current.set(key, save)
    setUnsaved(pending.current.size)
    setError('')
    flush()
  }

  function give(questionId, list) {
    setMarks((all) => ({ ...all, [questionId]: list }))
    queue(questionId, () => api.theoryPaper.saveMarks(mockId, questionId, list))
  }

  function toggle(questionId) {
    const next = chosen.includes(questionId) ? chosen.filter((x) => x !== questionId) : [...chosen, questionId]
    setChosen(next)
    queue('choices', () => api.theoryPaper.choose(mockId, next))
  }

  // the question opens where the button was, at the foot of the page: bring it clear of the bar along the bottom of a phone
  useEffect(() => {
    if (!confirming || !confirmYes.current) return
    confirmYes.current.focus()
    confirmYes.current.scrollIntoView({ block: 'center' })
  }, [confirming])

  const total = paperScore(layout, theory.questions, chosen, marks)
  const sections = bySection(theory.questions)

  async function finish() {
    setBusy(true)
    setError('')
    await flush()
    if (pending.current.size > 0) {
      setBusy(false)
      setConfirming(false)
      return setError('Some of your marks could not be saved. Check your connection and try again.')
    }
    try {
      const data = await api.theoryPaper.finish(mockId)
      window.scrollTo(0, 0)
      onChange(data.theory)
    } catch (err) {
      setBusy(false)
      setConfirming(false)
      setError(err.message)
    }
  }

  return (
    <>
      <Notice kind="info" className="mb-4">
        {theory.timedOut ? 'Time ran out, so your paper was handed in. ' : ''}
        Now mark your own sheets. Compare each answer with the model answer and give yourself only the marks your working shows. Give 0 where you earned nothing.
      </Notice>

      {sections.map((section) => {
        const picking = pickedSections(layout).find((s) => s.key === section.key)
        const full = picking && section.questions.filter((q) => chosen.includes(q.id)).length >= picking.choose
        return (
          <section key={section.key} aria-labelledby={`section-${section.key}`} className="mb-5">
            <h2 id={`section-${section.key}`} className="mb-3 mt-0 text-lg font-extrabold">
              Section {section.key}
            </h2>
            {picking && (
              <fieldset className="glass m-0 mb-4 min-w-0 border-0 p-5">
                <legend className="sr-only">Which Section {section.key} questions did you answer?</legend>
                <p className="m-0 mb-3 text-sm font-bold" aria-hidden="true">
                  Which questions did you answer? Tick up to {picking.choose}.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {section.questions.map((q) => (
                    <label key={q.id} className="choice">
                      <input type="checkbox" className="choice-input" checked={chosen.includes(q.id)} disabled={!chosen.includes(q.id) && full} onChange={() => toggle(q.id)} />
                      <span className="flex-1 text-sm font-semibold">
                        {q.name}: {q.topic}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <ol className="m-0 grid list-none gap-4 p-0">
              {section.questions
                .filter((q) => isCounted(layout, q, chosen))
                .map((q) => (
                  <li key={q.id}>
                    <QuestionToMark
                      question={q}
                      score={questionScore(q, marks[q.id])}
                      markOf={(partLabel, code) => markOf(marks[q.id], partLabel, code)}
                      onMark={(partLabel, code, awarded) => give(q.id, withMark(marks[q.id], partLabel, code, awarded))}
                      onNone={() => give(q.id, noMarks(q))}
                    />
                  </li>
                ))}
            </ol>
          </section>
        )
      })}

      <div className="glass p-5">
        <p className="m-0 text-lg font-extrabold">
          {total.score} of {layout.marks} marks so far
        </p>
        <p className="mb-3 mt-1 text-sm" role="status">
          {total.left === 0 ? 'Every marking point has a mark.' : `${total.left} marking point${total.left === 1 ? '' : 's'} still to mark.`}
        </p>
        {pickedSections(layout).map((s) => {
          const n = sections.find((x) => x.key === s.key)?.questions.filter((q) => chosen.includes(q.id)).length || 0
          return n < s.choose ? (
            <p key={s.key} className="mb-3 mt-0 text-sm text-muted">
              You have ticked {n} of {s.choose} in Section {s.key}. Questions you did not answer earn nothing.
            </p>
          ) : null
        })}
        {unsaved > 0 && (
          <p className="mb-3 mt-0 text-sm">
            Saving...{' '}
            <button type="button" className="link inline-flex min-h-11 items-center border-0 bg-transparent p-0 font-semibold" onClick={flush}>
              Try again
            </button>
          </p>
        )}
        {error && (
          <Notice kind="error" className="mb-3">
            {error}
          </Notice>
        )}
        {confirming ? (
          <div role="group" aria-label="Finish marking?">
            <p className="mt-0 text-sm">
              Your score will be {total.score} of {marksLabel(layout.marks)}. After this you cannot change your marks.
            </p>
            <div className="flex flex-wrap gap-3">
              <button ref={confirmYes} type="button" className="btn-primary" onClick={finish} disabled={busy}>
                {busy ? 'Finishing...' : 'Yes, finish'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setConfirming(false)} disabled={busy}>
                Keep marking
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-primary" onClick={() => setConfirming(true)} disabled={total.left > 0}>
            Finish marking
          </button>
        )}
      </div>
    </>
  )
}
