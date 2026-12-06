// Run with:  npm test   (no browser, no server)
import test from 'node:test'
import assert from 'node:assert/strict'
import { bySection, isCounted, markOf, noMarks, paper2Line, paperScore, questionScore, scoreTone, sectionInstruction, withMark } from './helpers.js'
import { createApi } from '../api.js'

const layout = { sections: [{ key: 'A', set: 5, choose: 5 }, { key: 'B', set: 8, choose: 5 }] }
const q = (id, section) => ({ id, section, parts: [{ label: 'a', markingPoints: [{ code: 'M1', marks: 3 }, { code: 'A1', marks: 1 }] }] })

test('questions are named by section and place, as the student numbers their answers', () => {
  const sections = bySection([q('x', 'A'), q('y', 'A'), q('z', 'B')])
  assert.deepEqual(sections.map((s) => [s.key, s.questions.map((x) => x.name)]), [['A', ['A1', 'A2']], ['B', ['B1']]])
  assert.deepEqual(bySection(undefined), [])
})

test('the instruction says whether there is a choice', () => {
  assert.equal(sectionInstruction({ set: 5, choose: 5 }), 'Answer all 5 questions.')
  assert.equal(sectionInstruction({ set: 8, choose: 5 }), 'Answer any 5 of the 8 questions.')
})

test('Section A always counts; Section B only when chosen', () => {
  assert.ok(isCounted(layout, q('x', 'A'), []))
  assert.ok(!isCounted(layout, q('z', 'B'), []))
  assert.ok(isCounted(layout, q('z', 'B'), ['z']))
})

test('marks: one per point, a new one replaces the old, and nothing is not the same as zero', () => {
  let list = withMark([], 'a', 'M1', 2)
  list = withMark(list, 'a', 'M1', 3)
  assert.deepEqual(list, [{ partLabel: 'a', code: 'M1', awarded: 3 }])
  assert.equal(markOf(list, 'a', 'A1'), null)
  assert.equal(markOf(withMark(list, 'a', 'A1', 0), 'a', 'A1'), 0)
  assert.deepEqual(questionScore(q('x', 'A'), list), { score: 3, left: 1 })
  assert.deepEqual(questionScore(q('x', 'A'), noMarks(q('x', 'A'))), { score: 0, left: 0 })
})

test('the running total takes only the questions that count', () => {
  const marks = { x: [{ partLabel: 'a', code: 'M1', awarded: 3 }], z: [{ partLabel: 'a', code: 'M1', awarded: 2 }] }
  const questions = [q('x', 'A'), q('z', 'B')]
  assert.deepEqual(paperScore(layout, questions, [], marks), { score: 3, left: 1 })
  assert.deepEqual(paperScore(layout, questions, ['z'], marks), { score: 5, left: 2 })
})

test('wording for past mocks and the badge colour', () => {
  assert.equal(paper2Line(null), '')
  assert.equal(paper2Line({ status: 'writing' }), 'Paper 2: started')
  assert.equal(paper2Line({ status: 'marking' }), 'Paper 2: waiting for your marks')
  assert.equal(paper2Line({ status: 'done', p2: 62, p2Max: 100, grade: null }), 'Paper 2: 62 of 100')
  assert.equal(paper2Line({ status: 'done', p2: 62, p2Max: 100, grade: 'B3' }), 'Paper 2: 62 of 100 · estimated grade B3 (self-marked)')
  assert.deepEqual([scoreTone(80), scoreTone(50), scoreTone(10)], ['is-good', 'is-fair', 'is-low'])
})

test('the Paper 2 calls go to the mock\'s own theory addresses', async () => {
  const calls = []
  const api = createApi({ baseUrl: 'http://localhost:5000', fetchImpl: async (url, options) => { calls.push([options.method || 'GET', url.replace('http://localhost:5000/api/prep', ''), options.body]); return { ok: true, status: 200, json: async () => ({}) } } })
  await api.theoryPaper.get('m 1')
  await api.theoryPaper.start('m1')
  await api.theoryPaper.submit('m1')
  await api.theoryPaper.choose('m1', ['q1'])
  await api.theoryPaper.saveMarks('m1', 'q1', [])
  await api.theoryPaper.finish('m1')
  assert.deepEqual(calls.map(([method, path]) => `${method} ${path}`), [
    'GET /mocks/m%201/theory',
    'POST /mocks/m1/theory',
    'POST /mocks/m1/theory/submit',
    'PUT /mocks/m1/theory/choices',
    'PUT /mocks/m1/theory/marks',
    'POST /mocks/m1/theory/finish',
  ])
  assert.deepEqual(JSON.parse(calls[4][2]), { questionId: 'q1', marks: [] })
})
