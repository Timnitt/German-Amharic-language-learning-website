import { Router } from 'express'
import { all, VOCAB_FIELDS, type VocabRow } from '../db.js'
import { LEVELS, MAX_SEARCH_LENGTH } from '../validation.js'

export const vocabularyRouter = Router()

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
  const rows = await all<VocabRow>(`SELECT ${VOCAB_FIELDS} FROM vocabulary ${where} ORDER BY level, category, german`, params)
  res.json({ items: rows, total: rows.length })
})