// Wording and arithmetic for Paper 2, the theory paper a student marks themselves. Pure functions, so they can be tested alone.
// The server does its own checking and adds up the real score; these only keep the screen in step while the student marks.

// the questions of a paper by section, in the paper's order, each with the name the student writes beside their answer ("A1", "B3")
export function bySection(questions) {
  const sections = []
  for (const q of questions || []) {
    let section = sections.find((s) => s.key === q.section)
    if (!section) sections.push((section = { key: q.section, questions: [] }))
    section.questions.push({ ...q, name: `${q.section}${section.questions.length + 1}` })
  }
  return sections
}

// "Answer all 5 questions." or "Answer any 5 of the 8 questions."
export function sectionInstruction({ set, choose }) {
  return choose < set ? `Answer any ${choose} of the ${set} questions.` : `Answer all ${set} questions.`
}

export const pickedSections = (layout) => ((layout && layout.sections) || []).filter((s) => s.choose < s.set)

// whether a question's marks count: all of a compulsory section, and the chosen ones of the others
export const isCounted = (layout, question, chosen) => !pickedSections(layout).some((s) => s.key === question.section) || (chosen || []).includes(question.id)

export const markOf = (list, partLabel, code) => {
  const found = (list || []).find((m) => m.partLabel === partLabel && m.code === code)
  return found ? found.awarded : null
}

// a question's marks with one of them set (the list the server keeps for that question)
export function withMark(list, partLabel, code, awarded) {
  return [...(list || []).filter((m) => !(m.partLabel === partLabel && m.code === code)), { partLabel, code, awarded }]
}

// every point of a question at nothing: "I did not answer this question"
export const noMarks = (question) => question.parts.flatMap((p) => p.markingPoints.map((m) => ({ partLabel: p.label, code: m.code, awarded: 0 })))

export function questionScore(question, list) {
  let score = 0
  let left = 0
  for (const p of question.parts) {
    for (const m of p.markingPoints) {
      const awarded = markOf(list, p.label, m.code)
      if (awarded === null) left += 1
      else score += awarded
    }
  }
  return { score, left }
}

// the running total over the questions that count
export function paperScore(layout, questions, chosen, marks) {
  return (questions || [])
    .filter((q) => isCounted(layout, q, chosen))
    .reduce((sum, q) => {
      const s = questionScore(q, marks[q.id])
      return { score: sum.score + s.score, left: sum.left + s.left }
    }, { score: 0, left: 0 })
}

export const marksLabel = (n) => `${n} mark${n === 1 ? '' : 's'}`

export function scoreTone(percent) {
  if (percent >= 60) return 'is-good'
  if (percent >= 45) return 'is-fair'
  return 'is-low'
}

// Paper 2 in a line, for the list of past mocks
export function paper2Line(theory) {
  if (!theory) return ''
  if (theory.status === 'writing') return 'Paper 2: started'
  if (theory.status === 'marking') return 'Paper 2: waiting for your marks'
  return `Paper 2: ${theory.p2} of ${theory.p2Max}${theory.grade ? ` · estimated grade ${theory.grade} (self-marked)` : ''}`
}
