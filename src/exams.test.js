// Run with:  npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { JAMB, SSCE, classPhrase, examsOf, listLabel, pickTrack, setupForm, setupGroups, setupPayload, setupProblems, subjectLabel, subjectsOf, trackLabel, tracksOf } from './exams.js'
import { createApi } from './api.js'
import { examCountsText } from './admin/format.js'
import { examLabel } from './auth/rules.js'

const FOUR = ['English Language', 'General Mathematics', 'Physics', 'Chemistry']
const both = { exams: ['WAEC', 'NECO', 'JAMB'], subjects: ['Biology'], jambSubjects: FOUR }

test('exams are listed in plain words', () => {
  assert.equal(listLabel([]), '')
  assert.equal(listLabel(['WAEC']), 'WAEC')
  assert.equal(listLabel(['WAEC', 'JAMB']), 'WAEC and JAMB')
  assert.equal(listLabel(['WAEC', 'NECO', 'JAMB']), 'WAEC, NECO and JAMB')
  assert.equal(examLabel(['WAEC', 'JAMB']), 'WAEC and JAMB')
  assert.deepEqual(examsOf({ exam: 'BOTH' }), ['WAEC', 'NECO'], 'a server from before JAMB sends only exam')
  assert.deepEqual(examsOf({ exam: null }), [])
})

test('WAEC and NECO are one track; JAMB is another', () => {
  assert.deepEqual(tracksOf(both), [SSCE, JAMB])
  assert.deepEqual(tracksOf({ exams: ['WAEC', 'NECO'] }), [SSCE])
  assert.deepEqual(tracksOf({ exams: ['JAMB'] }), [JAMB])
  assert.equal(trackLabel(SSCE, both), 'WAEC and NECO')
  assert.equal(trackLabel(JAMB, both), 'JAMB')
  assert.equal(pickTrack(both, JAMB), JAMB)
  assert.equal(pickTrack(both, null), SSCE)
  assert.equal(pickTrack({ exams: ['JAMB'] }, SSCE), JAMB, 'a remembered choice the student no longer has is ignored')
  assert.deepEqual(subjectsOf(both, JAMB), FOUR)
  assert.deepEqual(subjectsOf(both, SSCE), ['Biology'])
})

test('JAMB names two subjects differently', () => {
  assert.equal(subjectLabel('English Language', JAMB), 'Use of English')
  assert.equal(subjectLabel('General Mathematics', JAMB), 'Mathematics')
  assert.equal(subjectLabel('Physics', JAMB), 'Physics')
  assert.equal(subjectLabel('English Language', SSCE), 'English Language')
  assert.equal(subjectLabel('English Language', undefined), 'English Language')
})

test('"in SS3", and nothing for a student who has left school', () => {
  assert.equal(classPhrase('SS3'), ' in SS3')
  assert.equal(classPhrase('Finished secondary school'), '')
  assert.equal(classPhrase(null), '')
})

test('the setup form is filled from the student, with Use of English kept apart', () => {
  const form = setupForm({ ...both, classLevel: 'SS3', examYear: 2027 })
  assert.deepEqual(form.jambOthers, FOUR.slice(1))
  assert.deepEqual(setupProblems(form), {})
  assert.deepEqual(setupPayload(form), { exams: ['WAEC', 'NECO', 'JAMB'], classLevel: 'SS3', examYear: 2027, subjects: ['Biology'], jambSubjects: FOUR })
})

test('a new student is asked for everything, in the order of the screen', () => {
  const empty = setupForm({})
  assert.deepEqual(Object.keys(setupProblems(empty)), ['exams', 'classLevel', 'examYear', 'subjects'])
  assert.deepEqual(setupGroups(empty), ['exams', 'classLevel', 'examYear', 'subjects'])
})

test('JAMB alone needs three subjects besides English, and sends no WAEC/NECO ones', () => {
  const form = { exams: ['JAMB'], classLevel: 'SS3', examYear: 2027, subjects: ['Biology'], jambOthers: ['Physics', 'Chemistry'] }
  assert.deepEqual(setupGroups(form), ['exams', 'classLevel', 'examYear', 'jambSubjects'])
  assert.match(setupProblems(form).jambSubjects, /3 subjects besides Use of English/)
  const ready = { ...form, jambOthers: ['Physics', 'Chemistry', 'Biology'] }
  assert.deepEqual(setupProblems(ready), {})
  assert.deepEqual(setupPayload(ready), { exams: ['JAMB'], classLevel: 'SS3', examYear: 2027, subjects: [], jambSubjects: ['English Language', 'Physics', 'Chemistry', 'Biology'] })
})

test('dropping JAMB sends no JAMB subjects, and the exams go in one order', () => {
  const payload = setupPayload({ exams: ['NECO', 'WAEC'], classLevel: 'SS2', examYear: 2028, subjects: ['Biology'], jambOthers: ['Physics'] })
  assert.deepEqual([payload.exams, payload.jambSubjects], [['WAEC', 'NECO'], []])
})

test('the exam is named in the API address and body only when given', async () => {
  const calls = []
  const api = createApi({ baseUrl: 'https://x.test', fetchImpl: async (url, options) => { calls.push({ url, options }); return { ok: true, status: 200, json: async () => ({}) } } })
  await api.practice.subjects()
  await api.practice.subjects(JAMB)
  await api.practice.mistakes({ exam: JAMB, subject: 'English Language' })
  await api.mocks.list(JAMB)
  await api.practice.start({ subject: 'Physics', exam: JAMB })
  await api.mocks.start({ subject: 'Physics', exam: JAMB, questions: 10 })
  assert.deepEqual(calls.slice(0, 4).map((c) => c.url.replace('https://x.test/api/prep', '')), ['/practice/subjects', '/practice/subjects?exam=JAMB', '/practice/mistakes?exam=JAMB&subject=English%20Language', '/mocks?exam=JAMB'])
  assert.deepEqual(calls.slice(4).map((c) => JSON.parse(c.options.body)), [{ subject: 'Physics', exam: 'JAMB' }, { subject: 'Physics', exam: 'JAMB', questions: 10 }])
})

test('the admin page counts students by exam', () => {
  assert.equal(examCountsText({ studentsByExam: { WAEC: 12, NECO: 3, JAMB: 5 } }), 'WAEC 12 · NECO 3 · JAMB 5')
  assert.equal(examCountsText({}), '')
})
