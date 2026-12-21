import { addSyllogimousSession, getAllCompletedGames } from '../gamedb.js'

const validAnswer = q => Number.isSafeInteger(q?.startedAt) && Number.isSafeInteger(q.answeredAt)
  && q.startedAt >= 0 && q.answeredAt >= q.startedAt

export function summarizeAnswers(sessionId, answers) {
  if (!answers.length) return { sessionId, totalAnswers: 0 }
  let correctCount = 0
  let responseMs = 0
  let premises = 0
  const counts = new Map()
  for (const q of answers) {
    if (q.correctness === 'right') correctCount++
    responseMs += q.answeredAt - q.startedAt
    premises += Number(q.plen) || q.premises?.length || 0
    const type = String(q.type || q.category || 'relational-reasoning').split(':')[0]
    counts.set(type, (counts.get(type) || 0) + 1)
  }
  return {
    sessionId,
    startedAt: new Date(answers[0].startedAt).toISOString(),
    completedAt: new Date(answers.at(-1).answeredAt).toISOString(),
    durationSec: responseMs / 1000,
    totalAnswers: answers.length,
    correctCount,
    averageResponseTimeMs: responseMs / answers.length,
    averagePremises: premises / answers.length,
    categoryCounts: Object.fromEntries(counts),
    mode: counts.size === 1 ? counts.keys().next().value : 'mixed',
  }
}

// Old builds only exported timed runs. Recover the unsaved tail of the local
// question list, keeping stable IDs so a retry cannot duplicate a session.
export async function recoverRrtHistory(storage = globalThis.localStorage) {
  const key = 'sllgms-v3-app-state'
  const raw = storage?.getItem(key)
  if (!raw) return
  const state = JSON.parse(raw)
  if (!Array.isArray(state?.questions)) return
  const pending = state.questions.filter(q => validAnswer(q) && !Object.hasOwn(q, 'suiteSessionId'))
  if (!pending.length) return

  const games = await getAllCompletedGames()
  const last = games.find(game => game.source === 'syllogimous')
  const runs = []
  for (const q of pending) {
    if (q.answeredAt <= (last?.timestamp ?? 0)) {
      // Earlier questions may already be in timed runs. Never re-import them.
      q.suiteSessionId = null
      continue
    }
    const previous = runs.at(-1)?.at(-1)
    if (!previous || q.startedAt - previous.answeredAt > 30 * 60_000) runs.push([])
    runs.at(-1).push(q)
  }
  for (const answers of runs) {
    const id = `rrt:${answers[0].startedAt}:${answers.at(-1).answeredAt}`
    await addSyllogimousSession(summarizeAnswers(id, answers))
    for (const q of answers) q.suiteSessionId = id
  }
  if (storage.getItem(key) === raw) storage.setItem(key, JSON.stringify(state))
}
