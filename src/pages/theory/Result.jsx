import { Link } from 'react-router-dom'
import Notice from '../../components/Notice'
import { bySection, isCounted, markOf, questionScore, scoreTone } from '../../theory/helpers'
import QuestionToMark from './QuestionToMark'

// The finished mock: both papers' scores side by side, the estimate when there is one, and every Paper 2 question with its model answer and the
// marks the student gave themselves.
export default function Result({ theory }) {
  const result = theory.result
  return (
    <>
      <div className="glass mb-5 p-6 text-center">
        <dl className="m-0 mb-3 flex flex-wrap justify-center gap-8">
          <div>
            <dt className="text-sm font-semibold text-muted">Paper 1</dt>
            <dd className="m-0 text-3xl font-extrabold">
              {result.p1} <span className="text-muted">/ {result.p1Max}</span>
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Paper 2 (self-marked)</dt>
            <dd className="m-0 text-3xl font-extrabold">
              {result.p2} <span className="text-muted">/ {result.p2Max}</span>
            </dd>
          </div>
        </dl>
        {result.grade ? (
          <>
            <p className="m-0 mb-2 text-lg font-bold">{result.percent}% overall</p>
            <p className="m-0">
              <span className={`score-badge !text-lg ${scoreTone(result.percent)}`}>Grade {result.grade}</span>
            </p>
            <p className="mb-0 mt-2 text-sm font-semibold">{result.label}</p>
          </>
        ) : (
          result.note && <p className="m-0 text-sm">{result.note}</p>
        )}
        <Notice kind="info" className="mt-4 text-left">
          You marked Paper 2 yourself, so this is only as accurate as your marking. It is not a WAEC grade and does not predict one.
        </Notice>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link to="/mocks" className="btn-primary">
            All mock exams
          </Link>
        </div>
      </div>

      {bySection(theory.questions).map((section) => (
        <section key={section.key} aria-labelledby={`section-${section.key}`} className="mb-5">
          <h2 id={`section-${section.key}`} className="mb-3 mt-0 text-lg font-extrabold">
            Section {section.key}: {result.sections[section.key]} marks
          </h2>
          <ol className="m-0 grid list-none gap-4 p-0">
            {section.questions.map((q) => {
              const counts = isCounted(theory.paper, q, theory.chosen)
              return (
                <li key={q.id}>
                  <p className="m-0 mb-1 text-sm font-semibold">{counts ? `You gave yourself ${questionScore(q, theory.marks[q.id]).score} of ${q.totalMarks}` : 'Not one you answered: not counted'}</p>
                  <QuestionToMark question={q} notCounted={!counts} markOf={(partLabel, code) => markOf(theory.marks[q.id], partLabel, code)} />
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </>
  )
}
