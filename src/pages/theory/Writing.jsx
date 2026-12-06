import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../api'
import Notice from '../../components/Notice'
import { formatClock, timeWarning } from '../../practice/helpers'
import { bySection, sectionInstruction } from '../../theory/helpers'
import { PartPrompt, QuestionHead } from './Questions'

// Paper 2 while the clock runs: the whole paper on the screen, the answers on the student's own sheets. The server owns the clock; this page counts
// down, and hands in when the student says so or when time is up. No answers or marking points are here: the server does not send them yet.
export default function Writing({ theory, onChange }) {
  const [left, setLeft] = useState(theory.secondsLeft)
  const [announce, setAnnounce] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const deadline = useRef(0)
  const lastLeft = useRef(theory.secondsLeft)
  const lastTry = useRef(0)
  const sending = useRef(false)
  const confirmYes = useRef(null)
  const mockId = theory.mockId

  const handIn = useCallback(async () => {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const data = await api.theoryPaper.submit(mockId)
      window.scrollTo(0, 0)
      onChange(data.theory)
    } catch (err) {
      sending.current = false
      setBusy(false)
      setError(err.message)
    }
  }, [mockId, onChange])

  useEffect(() => {
    deadline.current = Date.now() + theory.secondsLeft * 1000
  }, [theory.secondsLeft])

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
      const warning = timeWarning(lastLeft.current, now)
      lastLeft.current = now
      setLeft(now)
      if (warning) setAnnounce(warning)
      if (now === 0 && Date.now() - lastTry.current > 3000) {
        lastTry.current = Date.now()
        handIn()
      }
    }, 500)
    return () => clearInterval(timer)
  }, [handIn])

  // coming back to the page (the phone was locked while writing): ask the server how much time is really left
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      api.theoryPaper
        .get(mockId)
        .then((data) => {
          if (data.theory.state !== 'writing') onChange(data.theory)
          else deadline.current = Date.now() + data.theory.secondsLeft * 1000
        })
        .catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [mockId, onChange])

  // the question opens where the button was, at the foot of the page: bring it clear of the bar along the bottom of a phone
  useEffect(() => {
    if (!confirming || !confirmYes.current) return
    confirmYes.current.focus()
    confirmYes.current.scrollIntoView({ block: 'center' })
  }, [confirming])

  return (
    <>
      <div className="glass sticky top-20 z-10 mb-4 flex items-center justify-between gap-3 p-3 lg:top-3">
        <span className="text-sm font-semibold">Time left</span>
        <span className="text-xl font-extrabold tabular-nums" role="timer">
          {formatClock(left)}
        </span>
      </div>
      <p role="status" className="sr-only">
        {announce}
      </p>

      <Notice kind="info" className="mb-4">
        Write your answers on paper and number them as they are here (A1, B3). Keep the sheets: you will mark them yourself after you hand in.
      </Notice>

      {bySection(theory.questions).map((section) => {
        const rules = theory.paper.sections.find((s) => s.key === section.key)
        return (
          <section key={section.key} aria-labelledby={`section-${section.key}`} className="mb-5">
            <h2 id={`section-${section.key}`} className="mb-1 mt-0 text-lg font-extrabold">
              Section {section.key}
            </h2>
            {rules && <p className="mb-3 mt-0 text-sm font-semibold">{sectionInstruction(rules)}</p>}
            <ol className="m-0 grid list-none gap-4 p-0">
              {section.questions.map((q) => (
                <li key={q.id} className="glass p-5">
                  <QuestionHead question={q} />
                  <ul className="m-0 grid list-none gap-3 p-0">
                    {q.parts.map((p) => (
                      <li key={p.label}>
                        <PartPrompt part={p} />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>
        )
      })}

      {error && (
        <Notice kind="error" className="mb-4">
          {left === 0 ? 'Time is up, but we could not reach the server. Stop writing; keep this page open and we will keep trying.' : error}
        </Notice>
      )}

      {confirming ? (
        <div className="glass p-5" role="group" aria-labelledby="confirm-title">
          <h2 id="confirm-title" className="mb-2 mt-0 text-lg font-extrabold">
            Hand in Paper 2?
          </h2>
          <p className="mt-0 text-sm">The model answers will open. Stop writing before you say yes.</p>
          <div className="flex flex-wrap gap-3">
            <button ref={confirmYes} type="button" className="btn-primary" onClick={handIn} disabled={busy}>
              {busy ? 'Handing in...' : 'Yes, hand in'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setConfirming(false)} disabled={busy}>
              Keep writing
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn-primary" onClick={() => setConfirming(true)} disabled={busy}>
          I have finished writing
        </button>
      )}
    </>
  )
}
