import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/authContext'
import ExamSwitch from '../components/ExamSwitch'
import { classPhrase, examsOf, listLabel, subjectLabel, subjectsOf } from '../exams'
import { ofLabel, seenPercent } from '../practice/helpers'
import { useTrack } from '../useTrack'

// Home: a greeting, where to carry on, how far each subject has got, and the mistakes waiting to be looked at.
// If the overview cannot be loaded the page still works: the greeting and a link to Practice are always there.
export default function Home() {
  const { user } = useAuth()
  const first = (user.name || '').split(' ')[0]
  const [track, tracks, chooseTrack] = useTrack(user)
  const [loaded, setLoaded] = useState({ track: '', subjects: null })
  const subjects = loaded.track === track ? loaded.subjects : null // null while loading or if it failed
  const count = subjectsOf(user, track).length

  useEffect(() => {
    let cancelled = false
    api.practice
      .subjects(track)
      .then((data) => !cancelled && setLoaded({ track, subjects: data.subjects }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [track])

  const carryOn = (subjects || []).find((s) => s.active)
  const mistakes = (subjects || []).reduce((sum, s) => sum + (s.mistakes || 0), 0)
  const ready = (subjects || []).filter((s) => s.available > 0)

  return (
    <section aria-labelledby="page-title" className="grid gap-5">
      <div className="glass p-6 sm:p-8">
        <h1 id="page-title" className="mb-2 text-2xl font-extrabold">
          {first ? `Hi, ${first}` : 'Hi'}
        </h1>
        <p className="mb-5 text-muted">
          You are preparing for {listLabel(examsOf(user))} {user.examYear}
          {classPhrase(user.classLevel)}
          {tracks.length < 2 ? `, with ${count} subject${count === 1 ? '' : 's'}` : ''}.
        </p>
        <ExamSwitch user={user} track={track} tracks={tracks} onChoose={chooseTrack} />
        {carryOn ? (
          <Link to={`/practice/session/${carryOn.active.id}`} className="btn-primary">
            Continue {subjectLabel(carryOn.name, track)} ({ofLabel(carryOn.active.answered, carryOn.active.total)} answered)
          </Link>
        ) : (
          <Link to="/practice" className="btn-primary">
            Start practising
          </Link>
        )}
      </div>

      {mistakes > 0 && (
        <div className="glass flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="m-0 font-semibold">
            You have {mistakes} mistake{mistakes === 1 ? '' : 's'} to learn from.
          </p>
          <Link to="/mistakes" className="btn-secondary">
            Review my mistakes
          </Link>
        </div>
      )}

      {ready.length > 0 && (
        <div className="glass p-5 sm:p-6">
          <h2 className="mb-3 text-lg font-extrabold">Your progress</h2>
          <ul className="m-0 grid list-none gap-4 p-0">
            {ready.map((s) => {
              const percent = seenPercent(s.seen, s.available)
              return (
                <li key={s.name}>
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="font-semibold">{subjectLabel(s.name, track)}</span>
                    <span className="text-muted">
                      Seen {ofLabel(s.seen, s.available)}
                      {s.mistakes > 0 ? ` · ${s.mistakes} to review` : ''}
                    </span>
                  </div>
                  <div className="meter" role="progressbar" aria-label={`${subjectLabel(s.name, track)}: questions seen`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                    <div className="meter-fill" style={{ width: `${percent}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {ready.length > 0 && (
        <div className="glass flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="m-0 font-semibold">Ready to test yourself? Sit a timed mock exam.</p>
          <Link to="/mocks" className="btn-secondary">
            Mock exams
          </Link>
        </div>
      )}
    </section>
  )
}
