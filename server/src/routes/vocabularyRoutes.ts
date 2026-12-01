import { Router } from 'express'
import { all, get, VOCAB_FIELDS, type VocabRow } from '../db.js'
import { LEVELS, MAX_SEARCH_LENGTH } from '../validation.js'

export const vocabularyRouter = Router()

const MAX_PAGE_SIZE = 100

/** Positive integer from a query value, clamped to `max`; undefined when absent or invalid. */
function parsePositiveInt(value: unknown, max: number): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined
  const n = Number(value)
  return n >= 1 ? Math.min(n, max) : undefined
}

vocabularyRouter.get('/meta', async (_req, res) => {
  const categories = await all<{ category: string }>(
    'SELECT DISTINCT category FROM vocabulary ORDER BY category',
  )
  const counts = await all<{ level: string; count: number }>(
    'SELECT level, COUNT(*) AS count FROM vocabulary GROUP BY level',
  )
  res.json({
    levels: LEVELS,
    categories: categories.map((c) => c.category),
    counts: Object.fromEntries(counts.map((c) => [c.level, c.count])),
  })
})

vocabularyRouter.get('/', async (req, res) => {
  const { level, category, search } = req.query
  const conditions: string[] = []
  const params: unknown[] = []

  if (typeof level === 'string' && LEVELS.includes(level as (typeof LEVELS)[number])) {
    conditions.push('level = ?')
    params.push(level)
  }
  if (typeof category === 'string' && category) {
    conditions.push('category = ?')
    params.push(category.slice(0, MAX_SEARCH_LENGTH))
  }
  if (typeof search === 'string' && search.trim()) {
    conditions.push('(german LIKE ? OR amharic LIKE ?)')
    const term = `%${search.trim().slice(0, MAX_SEARCH_LENGTH)}%`
    params.push(term, term)
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const order = 'ORDER BY level, category, german'
  const pageSize = parsePositiveInt(req.query.limit, MAX_PAGE_SIZE)

  // Without `limit` the whole list is returned (flashcards need the full level).
  if (pageSize === undefined) {
    const rows = await all<VocabRow>(`SELECT ${VOCAB_FIELDS} FROM vocabulary ${where} ${order}`, params)
    res.json({ items: rows, total: rows.length })
    return
  }

  const totalRow = await get<{ c: number }>(`SELECT COUNT(*) AS c FROM vocabulary ${where}`, params)
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(parsePositiveInt(req.query.page, pages) ?? 1, pages)
  const rows = await all<VocabRow>(
    `SELECT ${VOCAB_FIELDS} FROM vocabulary ${where} ${order} LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize],
  )
  res.json({ items: rows, total, page, pageSize, pages })
})
