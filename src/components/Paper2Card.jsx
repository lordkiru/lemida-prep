import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { formatClock } from '../practice/helpers'
import { scoreTone } from '../theory/helpers'

// Under a mock's results: where Paper 2 (theory, answered on paper and marked by the student) stands for that mock. Shows nothing when this mock has
// no Paper 2, or when it cannot be asked about: the Paper 1 results above are complete without it.
export default function Paper2Card({ mockId }) {
  const [theory, setTheory] = useState(null)

  useEffect(() => {
    let cancelled = false
    api.theoryPaper
      .get(mockId)
      .then((data) => !cancelled && setTheory(data.theory))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [mockId])

  if (!theory || theory.state === 'unavailable') return null
  const to = `/mocks/${mockId}/theory`
  const short = theory.paper1 && theory.paper1.total !== theory.paper1.needed
  const result = theory.result

  return (
    <div className="glass mb-5 p-5 sm:p-6" role="region" aria-labelledby="paper2-title">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="paper2-title" className="m-0 text-lg font-extrabold">
          Paper 2: theory
        </h2>
        {theory.state === 'coming_soon' && <span className="chip-amber">Coming soon</span>}
      </div>

      {theory.state === 'coming_soon' && <p className="m-0 text-sm text-muted">We are still adding theory questions for this subject.</p>}

      {theory.state === 'ready' && (
        <>
          <p className="mb-2 mt-0 text-sm">
            Written questions, {theory.paper.marks} marks, {theory.paper.minutes} minutes. Answer on paper, then mark your own work against the model answers.
          </p>
          {short && (
            <p className="mb-3 mt-0 text-sm text-muted">
              Your Paper 1 had {theory.paper1.total} questions, so you will get a Paper 2 score but no estimated grade. For a grade, take a {theory.paper1.needed}-question mock.
            </p>
          )}
          <Link to={to} className="btn-primary">
            Go to Paper 2
          </Link>
        </>
      )}

      {theory.state === 'writing' && (
        <Link to={to} className="btn-primary">
          Carry on with Paper 2 ({formatClock(theory.secondsLeft)} left)
        </Link>
      )}

      {theory.state === 'marking' && (
        <>
          <p className="mb-3 mt-0 text-sm">You have handed in Paper 2. Mark it to get your score.</p>
          <Link to={to} className="btn-primary">
            Mark my Paper 2
          </Link>
        </>
      )}

      {theory.state === 'done' && result && (
        <>
          <p className="mb-3 mt-0">
            <span className={`score-badge ${scoreTone(result.percent)}`}>
              {result.grade ? `${result.percent}% overall · estimated grade ${result.grade}` : `Paper 2: ${result.p2} of ${result.p2Max}`}
            </span>{' '}
            <span className="text-sm text-muted">self-marked</span>
          </p>
          <Link to={to} className="btn-secondary">
            See Paper 2
          </Link>
        </>
      )}
    </div>
  )
}
