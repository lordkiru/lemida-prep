import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import Notice from '../components/Notice'
import { sectionInstruction } from '../theory/helpers'
import Marking from './theory/Marking'
import Result from './theory/Result'
import Writing from './theory/Writing'

// Paper 2 of one mock, whatever stage it is at: the rules before starting, the paper while the clock runs, the student's own marking, the result.
export default function TheoryPaper() {
  const { mockId } = useParams()
  return <Paper key={mockId} mockId={mockId} />
}

function Paper({ mockId }) {
  const [state, setState] = useState({ status: 'loading', theory: null, error: '' })
  const [attempt, setAttempt] = useState(0)
  const onChange = useCallback((theory) => setState({ status: 'ready', theory, error: '' }), [])

  useEffect(() => {
    let cancelled = false
    api.theoryPaper
      .get(mockId)
      .then((data) => !cancelled && onChange(data.theory))
      .catch((err) => !cancelled && setState({ status: 'error', theory: null, error: err.message }))
    return () => {
      cancelled = true
    }
  }, [mockId, attempt, onChange])

  const theory = state.theory

  return (
    <section aria-labelledby="page-title">
      <p className="m-0 mb-2 text-sm">
        <Link to={`/mocks/${mockId}/result`} className="link inline-flex min-h-11 items-center font-semibold">
          Back to Paper 1 results
        </Link>
      </p>
      <h1 id="page-title" className="mb-4 mt-0 text-2xl font-extrabold">
        {theory ? `${theory.subject}: Paper 2` : 'Paper 2'}
      </h1>

      {state.status === 'loading' && (
        <p role="status" className="text-muted">
          Loading...
        </p>
      )}
      {state.status === 'error' && (
        <div className="glass p-5">
          <Notice kind="error">{state.error}</Notice>
          <button type="button" className="btn-primary mt-4" onClick={() => { setState({ status: 'loading', theory: null, error: '' }); setAttempt((n) => n + 1) }}>
            Try again
          </button>
        </div>
      )}

      {theory && theory.state === 'unavailable' && <p>There is no Paper 2 for this mock exam.</p>}
      {theory && theory.state === 'coming_soon' && <p>We are still adding theory questions for this subject. Check back soon.</p>}
      {theory && theory.state === 'ready' && <Start theory={theory} onChange={onChange} />}
      {theory && theory.state === 'writing' && <Writing theory={theory} onChange={onChange} />}
      {theory && theory.state === 'marking' && <Marking theory={theory} onChange={onChange} />}
      {theory && theory.state === 'done' && <Result theory={theory} />}
    </section>
  )
}

// before the clock starts: what the paper is, and what to have ready
function Start({ theory, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { paper, paper1 } = theory

  async function start() {
    setBusy(true)
    setError('')
    try {
      const data = await api.theoryPaper.start(theory.mockId)
      window.scrollTo(0, 0)
      onChange(data.theory)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="glass p-5">
      <p className="mt-0 font-semibold">
        {paper.marks} marks · {paper.minutes} minutes
      </p>
      <ul className="mb-3 mt-0 grid list-disc gap-1 pl-5">
        {paper.sections.map((s) => (
          <li key={s.key}>
            Section {s.key}: {sectionInstruction(s)} {s.marks} marks.
          </li>
        ))}
      </ul>
      <p className="mb-4 mt-0 text-sm">
        Have paper and a pen ready. You write your answers on paper. After you hand in, the model answers open and you mark your own work. You get one Paper 2 for each mock, and the clock keeps
        running if you leave the page.
      </p>
      {paper1.total !== paper1.needed && (
        <Notice kind="info" className="mb-3">
          Your Paper 1 had {paper1.total} questions, so you will get a Paper 2 score but no estimated grade. For a grade, take a {paper1.needed}-question mock first.
        </Notice>
      )}
      {error && (
        <Notice kind="error" className="mb-3">
          {error}
        </Notice>
      )}
      <button type="button" className="btn-primary" onClick={start} disabled={busy}>
        {busy ? 'Starting...' : `Start Paper 2 (${paper.minutes} minutes)`}
      </button>
    </div>
  )
}
