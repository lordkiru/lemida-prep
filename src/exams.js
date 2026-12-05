// Which exams a student is preparing for, and how the app words them. No React and no server, so it can be tested with plain Node.
//
// A student has up to two TRACKS, and practice, mocks and mistakes are shown one track at a time:
//   'SSCE'  WAEC and/or NECO (the student's `subjects`)
//   'JAMB'  Use of English and three other subjects (`jambSubjects`)
// WAEC and NECO are one track. These are the server's rules (server/modules/prep/exams.js), which have the last word.

export const SSCE = 'SSCE'
export const JAMB = 'JAMB'
export const EXAM_ORDER = ['WAEC', 'NECO', JAMB]
export const JAMB_ENGLISH = 'English Language'
export const JAMB_OTHERS = 3 // the subjects chosen beside Use of English

// ['WAEC', 'JAMB']. A server from before JAMB sends only `exam`.
export function examsOf(user) {
  if (user && Array.isArray(user.exams)) return user.exams
  if (user && user.exam === 'BOTH') return ['WAEC', 'NECO']
  return user && user.exam ? [user.exam] : []
}

// "WAEC", "WAEC and NECO", "WAEC, NECO and JAMB"
export const listLabel = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)

const ssceOf = (exams) => exams.filter((x) => x !== JAMB)

export function tracksOf(user) {
  const exams = examsOf(user)
  return [...(ssceOf(exams).length ? [SSCE] : []), ...(exams.includes(JAMB) ? [JAMB] : [])]
}

// the track to show: the one asked for, if the student has it, otherwise their first
export function pickTrack(user, wanted) {
  const mine = tracksOf(user)
  return mine.includes(wanted) ? wanted : mine[0] || SSCE
}

export const trackLabel = (track, user) => (track === JAMB ? JAMB : listLabel(ssceOf(examsOf(user))) || 'WAEC and NECO')

export const subjectsOf = (user, track) => (track === JAMB ? user.jambSubjects : user.subjects) || []

// JAMB has its own names for two subjects; the server and the question bank use one name for both exams
const JAMB_NAMES = { 'English Language': 'Use of English', 'General Mathematics': 'Mathematics' }
export const subjectLabel = (name, track) => (track === JAMB ? JAMB_NAMES[name] || name : name)

// "in SS3", or nothing for a student who has left school
export const classPhrase = (classLevel) => (/^SS\d$/.test(classLevel || '') ? ` in ${classLevel}` : '')

// ---- the setup form ----
// { exams, classLevel, examYear, subjects (WAEC/NECO), jambOthers (the three beside Use of English) }
export const setupForm = (user) => ({
  exams: examsOf(user),
  classLevel: user.classLevel || '',
  examYear: user.examYear || 0,
  subjects: user.subjects || [],
  jambOthers: (user.jambSubjects || []).filter((s) => s !== JAMB_ENGLISH),
})

export const wantsSsce = (form) => ssceOf(form.exams).length > 0
export const wantsJamb = (form) => form.exams.includes(JAMB)

// The groups of the form, in the order they appear on screen (only the ones that are shown)
export const setupGroups = (form) => ['exams', 'classLevel', 'examYear', ...(wantsSsce(form) || !wantsJamb(form) ? ['subjects'] : []), ...(wantsJamb(form) ? ['jambSubjects'] : [])]

// What is missing, as { group: message }
export function setupProblems(form) {
  const found = {}
  if (form.exams.length === 0) found.exams = 'Choose the exam you are preparing for.'
  if (!form.classLevel) found.classLevel = 'Choose your class.'
  if (!form.examYear) found.examYear = 'Choose the year you will sit the exam.'
  if ((wantsSsce(form) || !wantsJamb(form)) && form.subjects.length === 0) found.subjects = 'Choose at least one subject.'
  if (wantsJamb(form) && form.jambOthers.length !== JAMB_OTHERS) found.jambSubjects = `Choose ${JAMB_OTHERS} subjects besides Use of English.`
  return found
}

// What is sent to the server
export const setupPayload = (form) => ({
  exams: EXAM_ORDER.filter((x) => form.exams.includes(x)),
  classLevel: form.classLevel,
  examYear: form.examYear,
  subjects: wantsSsce(form) ? form.subjects : [],
  jambSubjects: wantsJamb(form) ? [JAMB_ENGLISH, ...form.jambOthers] : [],
})
