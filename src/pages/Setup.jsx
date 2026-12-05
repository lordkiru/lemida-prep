import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/authContext'
import { EXAM_ORDER, JAMB, JAMB_ENGLISH, JAMB_OTHERS, examsOf, listLabel, setupForm, setupGroups, setupPayload, setupProblems, subjectLabel, wantsJamb, wantsSsce } from '../exams'
import Notice from '../components/Notice'

const EXAM_HELP = { WAEC: 'West African Examinations Council', NECO: 'National Examinations Council', JAMB: 'University entrance (UTME)' }

// A group of radio buttons drawn as large tappable cards. The real <input> stays (keyboard, screen readers); the card also shows a
// tick when chosen, so the choice is never shown by colour alone.
function Choice({ name, value, checked, onChange, label, help }) {
  return (
    <label className="choice">
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="choice-input" />
      <span className="flex-1">
        <span className="block font-semibold">{label}</span>
        {help && <span className="block text-xs text-muted">{help}</span>}
      </span>
    </label>
  )
}

// A subject to tick, with a line saying whether it has questions yet
function SubjectChoice({ label, ready, count, checked, disabled, onChange, help }) {
  return (
    <label className="choice">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} className="choice-input" />
      <span className="flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="block text-xs text-muted">
          {help ? `${help} · ` : ''}
          {ready ? `${count} questions ready` : 'Questions coming soon'}
        </span>
      </span>
    </label>
  )
}

// subjects that already have questions come first; the rest are still choosable (they start working when their questions are added)
const readyFirst = (subjects) => [...subjects].sort((a, b) => Number(b.ready) - Number(a.ready))

// First-time setup (and "Change my setup" from Profile): which exams, which class, which year, which subjects.
export default function Setup() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const editing = Boolean(user.profileComplete)

  const [options, setOptions] = useState({ status: 'loading', data: null, error: '' })
  const [attempt, setAttempt] = useState(0)
  const [form, setForm] = useState(() => setupForm(user))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.me
      .setupOptions()
      .then((data) => !cancelled && setOptions({ status: 'ready', data, error: '' }))
      .catch((err) => !cancelled && setOptions({ status: 'error', data: null, error: err.message }))
    return () => {
      cancelled = true
    }
  }, [attempt])

  // choosing something clears that group's error straight away
  const clearError = (field) => setErrors((e) => ({ ...e, [field]: undefined }))
  const pick = (field) => (value) => {
    clearError(field)
    setForm((f) => ({ ...f, [field]: value }))
  }
  // ticks or unticks one entry of a list in the form
  const toggle = (field, group) => (value) => {
    clearError(group)
    setForm((f) => ({ ...f, [field]: f[field].includes(value) ? f[field].filter((s) => s !== value) : [...f[field], value] }))
  }
  const toggleExam = toggle('exams', 'exams')
  const toggleSubject = toggle('subjects', 'subjects')
  const toggleJambSubject = toggle('jambOthers', 'jambSubjects')

  async function submit(e) {
    e.preventDefault()
    setFormError('')
    const found = setupProblems(form)
    setErrors(found)
    const first = setupGroups(form).find((f) => found[f])
    if (first) return document.getElementById(`group-${first}`)?.querySelector('input:not(:disabled)')?.focus()

    setBusy(true)
    try {
      const data = await api.me.saveProfile(setupPayload(form))
      setUser(data.user)
      navigate(editing ? '/profile' : '/', { replace: true })
    } catch (err) {
      setFormError(err.message)
      setBusy(false)
    }
  }

  if (options.status === 'loading') {
    return (
      <section className="glass p-6" aria-labelledby="setup-title">
        <h1 id="setup-title" className="mb-2 text-2xl font-extrabold">
          Set up your practice
        </h1>
        <p role="status" className="text-muted">
          Loading...
        </p>
      </section>
    )
  }
  if (options.status === 'error') {
    return (
      <section className="glass p-6" aria-labelledby="setup-title">
        <h1 id="setup-title" className="mb-3 text-2xl font-extrabold">
          Set up your practice
        </h1>
        <Notice kind="error">{options.error}</Notice>
        <button type="button" className="btn-primary mt-4" onClick={() => { setOptions({ status: 'loading', data: null, error: '' }); setAttempt((n) => n + 1) }}>
          Try again
        </button>
      </section>
    )
  }

  const { classLevels, examYears, subjects, maxSubjects, jamb } = options.data
  // JAMB is offered by the server once it has questions (and always to a student who already chose it)
  const examChoices = EXAM_ORDER.filter((x) => (options.data.examChoices || ['WAEC', 'NECO']).includes(x) || examsOf(user).includes(x))
  const showSsce = wantsSsce(form) || !wantsJamb(form)
  const showJamb = wantsJamb(form) && Boolean(jamb)
  const atMax = form.subjects.length >= maxSubjects
  const jambFull = form.jambOthers.length >= JAMB_OTHERS
  const orderedSubjects = readyFirst(subjects)
  const jambEnglish = jamb && jamb.subjects.find((s) => s.name === JAMB_ENGLISH)
  const jambOthers = jamb ? readyFirst(jamb.subjects.filter((s) => s.name !== JAMB_ENGLISH)) : []
  const readyNames = new Set(subjects.filter((s) => s.ready).map((s) => s.name))
  const someNotReady = subjects.some((s) => !s.ready)
  const nothingReadyChosen = form.subjects.length > 0 && !form.subjects.some((name) => readyNames.has(name))
  const number = (group) => setupGroups(form).indexOf(group) + 1
  const chosenCount = (wantsSsce(form) ? form.subjects.length : 0) + (wantsJamb(form) ? form.jambOthers.length + 1 : 0)

  return (
    <section className="glass p-6 sm:p-8" aria-labelledby="setup-title">
      <h1 id="setup-title" className="mb-1 text-2xl font-extrabold">
        {editing ? 'Change your setup' : `Welcome${user.name ? `, ${user.name.split(' ')[0]}` : ''}!`}
      </h1>
      <p className="mb-6 text-muted">{editing ? 'Update what you are preparing for.' : 'A few quick questions so we can set up your practice.'}</p>

      <form onSubmit={submit} noValidate className="grid gap-7">
        {formError && <Notice kind="error">{formError}</Notice>}

        <fieldset id="group-exams" className="m-0 min-w-0 border-0 p-0" aria-describedby={errors.exams ? 'exams-error' : undefined}>
          <legend className="mb-1 text-base font-bold">{number('exams')}. Which exams are you preparing for?</legend>
          <p className="mb-3 text-sm text-muted">Choose all that apply.</p>
          <div className={`grid gap-2 ${examChoices.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {examChoices.map((x) => (
              <label key={x} className="choice">
                <input type="checkbox" value={x} checked={form.exams.includes(x)} onChange={() => toggleExam(x)} className="choice-input" />
                <span className="flex-1">
                  <span className="block font-semibold">{x}</span>
                  <span className="block text-xs text-muted">{EXAM_HELP[x]}</span>
                </span>
              </label>
            ))}
          </div>
          {errors.exams && <p id="exams-error" className="mt-2 text-sm font-semibold text-danger">{errors.exams}</p>}
        </fieldset>

        <fieldset id="group-classLevel" className="m-0 min-w-0 border-0 p-0" aria-describedby={errors.classLevel ? 'class-error' : undefined}>
          <legend className="mb-2 text-base font-bold">{number('classLevel')}. Which class are you in?</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {classLevels.map((c) => (
              // a longer choice takes the whole row on a phone, so its words stay on one line
              <div key={c} className={`grid ${c.length > 4 ? 'col-span-2 sm:col-span-1' : ''}`}>
                <Choice name="classLevel" value={c} checked={form.classLevel === c} onChange={pick('classLevel')} label={c} />
              </div>
            ))}
          </div>
          {errors.classLevel && <p id="class-error" className="mt-2 text-sm font-semibold text-danger">{errors.classLevel}</p>}
        </fieldset>

        <fieldset id="group-examYear" className="m-0 min-w-0 border-0 p-0" aria-describedby={errors.examYear ? 'year-error' : undefined}>
          <legend className="mb-2 text-base font-bold">{number('examYear')}. Which year will you sit for the exam?</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {examYears.map((y) => (
              <Choice key={y} name="examYear" value={y} checked={form.examYear === y} onChange={pick('examYear')} label={String(y)} />
            ))}
          </div>
          {errors.examYear && <p id="year-error" className="mt-2 text-sm font-semibold text-danger">{errors.examYear}</p>}
        </fieldset>

        {showSsce && (
        <fieldset id="group-subjects" className="m-0 min-w-0 border-0 p-0" aria-describedby={errors.subjects ? 'subjects-error' : undefined}>
          <legend className="mb-1 text-base font-bold">
            {number('subjects')}. {wantsJamb(form) ? 'Which WAEC/NECO subjects do you want to practise?' : 'Which subjects do you want to practise?'}
          </legend>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            {form.subjects.length === 0 ? 'Choose all that apply. You can change this later.' : `${form.subjects.length} chosen. You can change this later.`}
          </p>
          {someNotReady && (
            <Notice kind="info" className="mb-3">
              Subjects that say &ldquo;questions ready&rdquo; can be practised today. The others are coming soon: you can still choose them, and they start working when their questions are added.
            </Notice>
          )}
          {nothingReadyChosen && (
            <Notice kind="info" className="mb-3">
              None of the subjects you chose have questions yet, so there is nothing to practise today. You can carry on and come back later, or also choose a subject that is ready.
            </Notice>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {orderedSubjects.map((s) => {
              const checked = form.subjects.includes(s.name)
              return <SubjectChoice key={s.name} label={s.name} ready={s.ready} count={s.questionsReady} checked={checked} disabled={!checked && atMax} onChange={() => toggleSubject(s.name)} />
            })}
          </div>
          {errors.subjects && <p id="subjects-error" className="mt-2 text-sm font-semibold text-danger">{errors.subjects}</p>}
        </fieldset>
        )}

        {showJamb && (
          <fieldset id="group-jambSubjects" className="m-0 min-w-0 border-0 p-0" aria-describedby={errors.jambSubjects ? 'jamb-error' : undefined}>
            <legend className="mb-1 text-base font-bold">{number('jambSubjects')}. Your JAMB subjects</legend>
            <p className="mb-3 text-sm text-muted" aria-live="polite">
              JAMB is four subjects: Use of English and {JAMB_OTHERS} others. Pick the ones your course asks for. {form.jambOthers.length} of {JAMB_OTHERS} chosen.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <SubjectChoice label={subjectLabel(JAMB_ENGLISH, JAMB)} help="Compulsory" ready={jambEnglish?.ready} count={jambEnglish?.questionsReady} checked disabled onChange={() => {}} />
              {jambOthers.map((s) => {
                const checked = form.jambOthers.includes(s.name)
                return <SubjectChoice key={s.name} label={subjectLabel(s.name, JAMB)} ready={s.ready} count={s.questionsReady} checked={checked} disabled={!checked && jambFull} onChange={() => toggleJambSubject(s.name)} />
              })}
            </div>
            {errors.jambSubjects && <p id="jamb-error" className="mt-2 text-sm font-semibold text-danger">{errors.jambSubjects}</p>}
          </fieldset>
        )}

        {form.exams.length > 0 && (
          <p className="text-sm text-muted">
            You will practise {chosenCount || 'no'} subject{chosenCount === 1 ? '' : 's'} for {listLabel(EXAM_ORDER.filter((x) => form.exams.includes(x)))}
            {form.examYear ? ` ${form.examYear}` : ''}.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? 'Saving...' : editing ? 'Save changes' : 'Save and continue'}
          </button>
          {editing && (
            <Link to="/profile" className="link text-sm font-semibold">
              Cancel
            </Link>
          )}
        </div>
      </form>
    </section>
  )
}
