// Run with:  npm test   (no browser, no server)
import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError, createApi, normaliseBaseUrl } from './api.js'

// a pretend fetch that records what it was asked and answers as told
function fakeFetch(answer) {
  const calls = []
  const impl = async (url, options) => {
    calls.push({ url, options })
    if (answer instanceof Error) throw answer
    return answer
  }
  return { impl, calls }
}
const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

test('the base address is trimmed and loses trailing slashes', () => {
  assert.equal(normaliseBaseUrl('https://api.example.com/'), 'https://api.example.com')
  assert.equal(normaliseBaseUrl('  https://api.example.com//  '), 'https://api.example.com')
  assert.equal(normaliseBaseUrl('http://localhost:5000'), 'http://localhost:5000')
  assert.equal(normaliseBaseUrl(undefined), '')
  assert.equal(normaliseBaseUrl(42), '')
})

test('health calls <VITE_API_URL>/api/prep/health and says true for { ok: true }', async () => {
  const f = fakeFetch(json(200, { ok: true }))
  const api = createApi({ baseUrl: 'https://api.example.com/', fetchImpl: f.impl })
  assert.equal(await api.health(), true)
  assert.equal(f.calls.length, 1)
  assert.equal(f.calls[0].url, 'https://api.example.com/api/prep/health')
})

test('every request asks for no-store, so questions and answers are never kept by the browser', async () => {
  const f = fakeFetch(json(200, { ok: true }))
  await createApi({ baseUrl: 'http://localhost:5000', fetchImpl: f.impl }).request('/api/prep/anything')
  assert.equal(f.calls[0].options.cache, 'no-store')
  assert.equal(f.calls[0].options.headers.Accept, 'application/json')
})

test('a server that answers something other than { ok: true } is not "connected"', async () => {
  const api = createApi({ baseUrl: 'http://x', fetchImpl: fakeFetch(json(200, { ok: false })).impl })
  assert.equal(await api.health(), false)
  const api2 = createApi({ baseUrl: 'http://x', fetchImpl: fakeFetch(json(200, {})).impl })
  assert.equal(await api2.health(), false)
})

test('a missing VITE_API_URL says so plainly and makes no request', async () => {
  const f = fakeFetch(json(200, { ok: true }))
  const api = createApi({ baseUrl: undefined, fetchImpl: f.impl })
  await assert.rejects(() => api.health(), (err) => err instanceof ApiError && /VITE_API_URL is not set/.test(err.message))
  assert.equal(f.calls.length, 0)
})

test('an unreachable server is a clear error, not a crash', async () => {
  const api = createApi({ baseUrl: 'http://x', fetchImpl: fakeFetch(new TypeError('Failed to fetch')).impl })
  await assert.rejects(() => api.health(), (err) => err instanceof ApiError && /Cannot reach the server/.test(err.message))
})

test('an error answer carries the server\'s message and status; a non-JSON error still gets a message', async () => {
  const api = createApi({ baseUrl: 'http://x', fetchImpl: fakeFetch(json(404, { error: 'Not found' })).impl })
  await assert.rejects(() => api.health(), (err) => err.status === 404 && err.message === 'Not found')
  const bad = { ok: false, status: 502, json: async () => { throw new Error('not json') } }
  const api2 = createApi({ baseUrl: 'http://x', fetchImpl: fakeFetch(bad).impl })
  await assert.rejects(() => api2.health(), (err) => err.status === 502 && /502/.test(err.message))
})

// ── sign-in: cookie session, JSON bodies, error codes ──
test('every request sends the sign-in cookie to the API (credentials: include)', async () => {
  const f = fakeFetch(json(200, { ok: true }))
  await createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl }).request('/api/prep/me')
  assert.equal(f.calls[0].options.credentials, 'include')
})

test('auth calls are POSTs with a JSON body and the right path; only the named fields are sent', async () => {
  const f = fakeFetch(json(202, { message: 'ok' }))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.auth.signup({ name: 'Ada', email: 'a@b.co', password: 'pw', extra: 'ignored' })
  await api.auth.login({ email: 'a@b.co', password: 'pw' })
  await api.auth.verifyEmail('tok')
  await api.auth.resendVerification('a@b.co')
  await api.auth.forgotPassword('a@b.co')
  await api.auth.resetPassword({ token: 't', password: 'p' })
  await api.auth.logout()
  assert.deepEqual(
    f.calls.map((c) => c.url.replace('https://api.example.com/api/prep', '')),
    ['/auth/signup', '/auth/login', '/auth/verify-email', '/auth/resend-verification', '/auth/forgot-password', '/auth/reset-password', '/auth/logout'],
  )
  for (const c of f.calls) {
    assert.equal(c.options.method, 'POST')
    assert.equal(c.options.headers['Content-Type'], 'application/json')
  }
  assert.deepEqual(JSON.parse(f.calls[0].options.body), { name: 'Ada', email: 'a@b.co', password: 'pw' })
  assert.deepEqual(JSON.parse(f.calls[2].options.body), { token: 'tok' })
})

test('the profile is saved with PUT, only the four setup fields, and the options come from GET', async () => {
  const f = fakeFetch(json(200, {}))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.me.saveProfile({ exams: ['WAEC'], classLevel: 'SS3', examYear: 2027, subjects: ['Biology'], jambSubjects: [], plan: 'premium' })
  await api.me.setupOptions()
  await api.me.get()
  assert.equal(f.calls[0].options.method, 'PUT')
  assert.deepEqual(JSON.parse(f.calls[0].options.body), { exams: ['WAEC'], classLevel: 'SS3', examYear: 2027, subjects: ['Biology'], jambSubjects: [] })
  assert.equal(f.calls[1].url, 'https://api.example.com/api/prep/setup-options')
  assert.equal(f.calls[2].url, 'https://api.example.com/api/prep/me')
})

test('a refused request throws an ApiError with the plain-English message, status and code from the server', async () => {
  const f = fakeFetch(json(403, { error: 'Confirm your email first.', code: 'EMAIL_NOT_VERIFIED' }))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await assert.rejects(api.auth.login({ email: 'a@b.co', password: 'pw' }), (err) => err instanceof ApiError && err.message === 'Confirm your email first.' && err.status === 403 && err.code === 'EMAIL_NOT_VERIFIED')
  const g = fakeFetch(json(500, null))
  await assert.rejects(createApi({ baseUrl: 'https://x.test', fetchImpl: g.impl }).me.get(), (err) => err.status === 500 && err.code === '' && /500/.test(err.message))
})

// ── one sign-in per account ──
test('a request answered 401 SESSION_ENDED tells the listeners (and a plain 401 does not)', async () => {
  const heard = []
  const f = fakeFetch(json(401, { error: 'You were signed out because this account was signed in on another device.', code: 'SESSION_ENDED' }))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  const stop = api.onSessionEnded((message) => heard.push(message))
  await assert.rejects(api.me.get(), (err) => err.status === 401 && err.code === 'SESSION_ENDED')
  assert.equal(heard.length, 1)
  assert.match(heard[0], /another device/)

  stop()
  await assert.rejects(api.me.get())
  assert.equal(heard.length, 1, 'after unsubscribing nothing more is heard')

  const plain = createApi({ baseUrl: 'https://api.example.com', fetchImpl: fakeFetch(json(401, { error: 'Please sign in.', code: 'NOT_SIGNED_IN' })).impl })
  plain.onSessionEnded((m) => heard.push(m))
  await assert.rejects(plain.me.get())
  assert.equal(heard.length, 1, 'being signed out is not the same as being replaced')
})

// ── practice ──
test('practice calls: the right paths and methods, the session id is escaped, and only the named fields are sent', async () => {
  const f = fakeFetch(json(200, {}))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.practice.subjects()
  await api.practice.start({ subject: 'Biology' })
  await api.practice.start({ subject: 'Biology', restart: true })
  await api.practice.get('abc123')
  await api.practice.answer('abc123', { questionId: 'q1', chosenIndex: 2, correctIndex: 1 })
  await api.practice.finish('abc123')
  await api.practice.summary('abc/../x')
  const calls = f.calls.map((c) => `${c.options.method || 'GET'} ${c.url.replace('https://api.example.com/api/prep', '')}`)
  assert.deepEqual(calls, [
    'GET /practice/subjects',
    'POST /practice/sessions',
    'POST /practice/sessions',
    'GET /practice/sessions/abc123',
    'POST /practice/sessions/abc123/answer',
    'POST /practice/sessions/abc123/finish',
    'GET /practice/sessions/abc%2F..%2Fx/summary',
  ])
  assert.deepEqual(JSON.parse(f.calls[1].options.body), { subject: 'Biology' })
  assert.deepEqual(JSON.parse(f.calls[2].options.body), { subject: 'Biology', restart: true })
  assert.deepEqual(JSON.parse(f.calls[4].options.body), { questionId: 'q1', chosenIndex: 2 })
})

// ── deleting the account ──
test('deleteAccount is a DELETE of /api/prep/me with only the password in the body', async () => {
  const f = fakeFetch(json(200, { ok: true }))
  await createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl }).me.deleteAccount('my-password')
  assert.equal(f.calls[0].url, 'https://api.example.com/api/prep/me')
  assert.equal(f.calls[0].options.method, 'DELETE')
  assert.equal(f.calls[0].options.credentials, 'include')
  assert.deepEqual(JSON.parse(f.calls[0].options.body), { password: 'my-password' })
})

// ── mistakes and reports ──
test('a mistakes round is started with mode "mistakes"; a normal round sends no mode; restart still works', async () => {
  const f = fakeFetch(json(200, {}))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.practice.start({ subject: 'Biology' })
  await api.practice.start({ subject: 'Biology', mode: 'mistakes' })
  await api.practice.start({ subject: 'Biology', mode: 'mistakes', restart: true })
  await api.practice.start({ subject: 'Biology', mode: 'anything-else' })
  assert.deepEqual(f.calls.map((c) => JSON.parse(c.options.body)), [
    { subject: 'Biology' },
    { subject: 'Biology', mode: 'mistakes' },
    { subject: 'Biology', mode: 'mistakes', restart: true },
    { subject: 'Biology' },
  ])
})

test('the mistakes list, with or without a subject, and a question report', async () => {
  const f = fakeFetch(json(200, {}))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.practice.mistakes()
  await api.practice.mistakes({ subject: 'General Mathematics' })
  await api.practice.reportQuestion('q/1', { reason: 'typo_unclear', comment: 'a typo' })
  await api.practice.reportQuestion('q2', { reason: 'other', comment: '' })
  assert.equal(f.calls[0].url, 'https://api.example.com/api/prep/practice/mistakes')
  assert.equal(f.calls[1].url, 'https://api.example.com/api/prep/practice/mistakes?subject=General%20Mathematics')
  assert.equal(f.calls[2].url, 'https://api.example.com/api/prep/practice/questions/q%2F1/report')
  assert.equal(f.calls[2].options.method, 'POST')
  assert.deepEqual(JSON.parse(f.calls[2].options.body), { reason: 'typo_unclear', comment: 'a typo' })
  assert.deepEqual(JSON.parse(f.calls[3].options.body), { reason: 'other' }, 'an empty note is not sent')
})

// ── mock exams ──
test('mock calls: the right paths and methods, ids escaped, only the named fields sent, and null takes an answer back', async () => {
  const f = fakeFetch(json(200, {}))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.mocks.list()
  await api.mocks.start({ subject: 'Biology', extra: 'ignored' })
  await api.mocks.get('m/1')
  await api.mocks.saveAnswer('m1', { questionId: 'q1', chosenIndex: 2, correctIndex: 1 })
  await api.mocks.saveAnswer('m1', { questionId: 'q1', chosenIndex: null })
  await api.mocks.submit('m1')
  await api.mocks.result('m1')
  const calls = f.calls.map((c) => `${c.options.method || 'GET'} ${c.url.replace('https://api.example.com/api/prep', '')}`)
  assert.deepEqual(calls, ['GET /mocks', 'POST /mocks', 'GET /mocks/m%2F1', 'PUT /mocks/m1/answer', 'PUT /mocks/m1/answer', 'POST /mocks/m1/submit', 'GET /mocks/m1/result'])
  assert.deepEqual(JSON.parse(f.calls[1].options.body), { subject: 'Biology' })
  assert.deepEqual(JSON.parse(f.calls[3].options.body), { questionId: 'q1', chosenIndex: 2 })
  assert.deepEqual(JSON.parse(f.calls[4].options.body), { questionId: 'q1', chosenIndex: null })
})

test('starting a mock sends the number of questions and minutes only when the student chose them', async () => {
  const f = fakeFetch(json(200, {}))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.mocks.start({ subject: 'Biology' })
  await api.mocks.start({ subject: 'Biology', questions: 20, minutes: 30 })
  await api.mocks.start({ subject: 'Biology', minutes: 60 })
  assert.deepEqual(f.calls.map((c) => JSON.parse(c.options.body)), [{ subject: 'Biology' }, { subject: 'Biology', questions: 20, minutes: 30 }, { subject: 'Biology', minutes: 60 }])
})

test('sign-up sends a referral code and its source only when the student has one', async () => {
  const f = fakeFetch(json(202, {}))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.auth.signup({ name: 'Ada', email: 'a@b.co', password: 'pw' })
  await api.auth.signup({ name: 'Ada', email: 'a@b.co', password: 'pw', referralCode: 'FEST2026', referralSource: 'cookie' })
  await api.auth.signup({ name: 'Ada', email: 'a@b.co', password: 'pw', referralSource: 'cookie' })
  assert.deepEqual(f.calls.map((c) => JSON.parse(c.options.body)), [
    { name: 'Ada', email: 'a@b.co', password: 'pw' },
    { name: 'Ada', email: 'a@b.co', password: 'pw', referralCode: 'FEST2026', referralSource: 'cookie' },
    { name: 'Ada', email: 'a@b.co', password: 'pw' },
  ])
})

// ── plans and payment ──
test('billing calls: the plan list is a GET, paying is a POST that sends only the plan (the price is decided by the server)', async () => {
  const f = fakeFetch(json(200, { authorizationUrl: 'https://checkout.paystack.com/x' }))
  const api = createApi({ baseUrl: 'https://api.example.com', fetchImpl: f.impl })
  await api.billing.plans()
  const paid = await api.billing.initialize('monthly')
  assert.equal(f.calls[0].url, 'https://api.example.com/api/prep/billing/plans')
  assert.equal(f.calls[0].options.method, undefined)
  assert.equal(f.calls[1].url, 'https://api.example.com/api/prep/billing/initialize')
  assert.equal(f.calls[1].options.method, 'POST')
  assert.equal(f.calls[1].options.credentials, 'include')
  assert.deepEqual(JSON.parse(f.calls[1].options.body), { plan: 'monthly' })
  assert.equal(paid.authorizationUrl, 'https://checkout.paystack.com/x')
})

test('a failed payment start and the free-mock limit surface their codes, so the pages can react', async () => {
  const down = createApi({ baseUrl: 'https://x.test', fetchImpl: fakeFetch(json(502, { error: 'We could not start the payment. Please try again.', code: 'PAYMENT_START_FAILED' })).impl })
  await assert.rejects(down.billing.initialize('term'), (err) => err.status === 502 && err.code === 'PAYMENT_START_FAILED' && /could not start/.test(err.message))
  const limited = createApi({ baseUrl: 'https://x.test', fetchImpl: fakeFetch(json(402, { error: 'You have used your 2 free mock exams for this week.', code: 'MOCK_LIMIT_REACHED' })).impl })
  await assert.rejects(limited.mocks.start({ subject: 'Physics' }), (err) => err.status === 402 && err.code === 'MOCK_LIMIT_REACHED')
})
