import { beforeAll, describe, expect, it, vi } from 'vitest'
import bcrypt from 'bcryptjs'
import { all, get, run } from '../../src/db.js'
import { seedDatabase } from '../../src/seed.js'
import { lessons, vocabulary, type LessonSeed, type VocabSeed } from '../../src/seedData.js'
import { LEVELS } from '../../src/validation.js'

// Seeding silently skips duplicate words/titles, so catch them here.

describe('seedData content', () => {
  it('has the amount of content the README promises', () => {
    expect(vocabulary.length).toBeGreaterThanOrEqual(1150)
    expect(vocabulary.filter((v) => v.level === 'B2').length).toBeGreaterThanOrEqual(200)
    expect(lessons.length).toBeGreaterThanOrEqual(26)
    expect(lessons.filter((l) => l.level === 'A2').length).toBeGreaterThanOrEqual(8)
  })

  it('uses only valid levels', () => {
    const bad = [...vocabulary, ...lessons].filter((e) => !LEVELS.includes(e.level))
    expect(bad).toEqual([])
  })

  it('has no duplicate German words or lesson titles', () => {
    const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i)
    expect(dupes(vocabulary.map((v) => v.german))).toEqual([])
    expect(dupes(lessons.map((l) => l.title))).toEqual([])
  })

  it('gives every lesson a unique kebab-case slug', () => {
    const slugs = lessons.map((l) => l.slug)
    expect(slugs.filter((s) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))).toEqual([])
    expect(slugs.filter((s, i) => slugs.indexOf(s) !== i)).toEqual([])
  })

  it('fills every required vocabulary field', () => {
    const incomplete = vocabulary.filter(
      (v) => !v.german.trim() || !v.amharic.trim() || !v.category.trim() || !v.pronunciation.trim(),
    )
    expect(incomplete.map((v) => v.german)).toEqual([])
  })

  it('gives every lesson a title, category and content', () => {
    const incomplete = lessons.filter((l) => !l.title.trim() || !l.category.trim() || !l.content.trim())
    expect(incomplete.map((l) => l.title)).toEqual([])
  })

  it('has enough words per level for a quiz (needs 4)', () => {
    for (const level of LEVELS) {
      expect(vocabulary.filter((v) => v.level === level).length, level).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('seedDatabase', () => {
  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await seedDatabase()
  })

  it('inserts all content into an empty database', async () => {
    expect((await get<{ c: number }>('SELECT COUNT(*) AS c FROM vocabulary'))!.c).toBe(vocabulary.length)
    expect((await get<{ c: number }>('SELECT COUNT(*) AS c FROM lessons'))!.c).toBe(lessons.length)
  })

  it('does not duplicate anything when run again', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await seedDatabase()
    expect((await get<{ c: number }>('SELECT COUNT(*) AS c FROM vocabulary'))!.c).toBe(vocabulary.length)
    expect((await get<{ c: number }>('SELECT COUNT(*) AS c FROM lessons'))!.c).toBe(lessons.length)
    expect(await all("SELECT id FROM users WHERE email = 'demo@example.com'")).toHaveLength(1)
  })

  it('adds missing entries to an existing database', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const word = vocabulary[0].german
    const title = lessons[0].title
    await run('DELETE FROM vocabulary WHERE german = ?', [word])
    await run('DELETE FROM lessons WHERE title = ?', [title])
    await seedDatabase()
    expect(await get('SELECT id FROM vocabulary WHERE german = ?', [word])).toBeDefined()
    expect(await get('SELECT id FROM lessons WHERE title = ?', [title])).toBeDefined()
  })

  it('resets the demo password to DEMO_PASSWORD', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await run("UPDATE users SET password_hash = 'broken' WHERE email = 'demo@example.com'")
    await seedDatabase()
    const row = await get<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE email = 'demo@example.com'",
    )
    expect(bcrypt.compareSync(process.env.DEMO_PASSWORD || 'demo1234', row!.password_hash)).toBe(true)
  })
})

// Sync of edited seed entries, with small fixtures. Runs after the real-seed tests
// above, so the real rows are simply "not in this seed" here and must be left alone.
describe('seedDatabase sync of edited entries', () => {
  const fixtureWord: VocabSeed = {
    german: 'das Testwort',
    amharic: 'የሙከራ ቃል',
    pronunciation: 'ዳስ ቴስትቮርት',
    level: 'B1',
    category: 'everyday',
    example_de: 'Das ist ein Testwort.',
    example_am: 'ይህ የሙከራ ቃል ነው።',
  }
  const fixtureLesson: LessonSeed = {
    slug: 'test-sync-lesson',
    title: 'Sync test lesson',
    subtitle: 'Sub',
    level: 'A2',
    category: 'grammar',
    content: '# Before',
  }
  const content = (vocab: VocabSeed[], lesson: LessonSeed[]) => ({ vocabulary: vocab, lessons: lesson })
  const logs = () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    return () => log.mock.calls.flat().join('\n')
  }
  const count = async (sql: string, args: unknown[] = []) =>
    (await get<{ c: number }>(sql, args))!.c

  let userId: number
  let wordId: number
  let lessonId: number

  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await seedDatabase(content([fixtureWord], [fixtureLesson]))
    const user = await run(
      "INSERT INTO users (name, email, password_hash) VALUES ('Sync', 'sync@example.com', 'x')",
    )
    userId = Number(user.lastInsertRowid)
    wordId = (await get<{ id: number }>('SELECT id FROM vocabulary WHERE german = ?', [fixtureWord.german]))!.id
    lessonId = (await get<{ id: number }>('SELECT id FROM lessons WHERE slug = ?', [fixtureLesson.slug]))!.id
    await run('INSERT INTO progress (user_id, vocab_id, correct_count) VALUES (?, ?, 3)', [userId, wordId])
    await run('INSERT INTO lesson_progress (user_id, lesson_id) VALUES (?, ?)', [userId, lessonId])
  })

  it('updates an edited word in place, keeping its id and the progress that references it', async () => {
    const output = logs()
    const edited = { ...fixtureWord, amharic: 'አዲስ ትርጉም', example_am: 'አዲስ ምሳሌ።' }
    await seedDatabase(content([edited], [fixtureLesson]))

    const row = await get<{ id: number; amharic: string; example_am: string }>(
      'SELECT id, amharic, example_am FROM vocabulary WHERE german = ?',
      [fixtureWord.german],
    )
    expect(row).toEqual({ id: wordId, amharic: 'አዲስ ትርጉም', example_am: 'አዲስ ምሳሌ።' })
    expect(await count('SELECT COUNT(*) AS c FROM vocabulary WHERE german = ?', [fixtureWord.german])).toBe(1)
    expect(await all('SELECT vocab_id, correct_count FROM progress WHERE user_id = ?', [userId])).toEqual([
      { vocab_id: wordId, correct_count: 3 },
    ])
    expect(await get('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 })
    expect(await all('PRAGMA foreign_key_check')).toEqual([])
    expect(output()).toMatch(/Updated 1 vocabulary entries/)
  })

  it('updates an edited lesson (even its title) by slug, keeping its id and completions', async () => {
    const output = logs()
    const edited = { ...fixtureLesson, title: 'Renamed lesson', content: '# After' }
    await seedDatabase(content([fixtureWord], [edited]))

    expect(await get('SELECT id, title, content FROM lessons WHERE slug = ?', [fixtureLesson.slug])).toEqual({
      id: lessonId,
      title: 'Renamed lesson',
      content: '# After',
    })
    expect(await count("SELECT COUNT(*) AS c FROM lessons WHERE title IN ('Sync test lesson', 'Renamed lesson')")).toBe(1)
    expect(await all('SELECT lesson_id FROM lesson_progress WHERE user_id = ?', [userId])).toEqual([
      { lesson_id: lessonId },
    ])
    expect(output()).toMatch(/Updated 1 lessons/)
  })

  it('makes no further updates when run again with the same seed', async () => {
    const seed = content([fixtureWord], [fixtureLesson])
    await seedDatabase(seed)
    const before = await all('SELECT * FROM vocabulary WHERE german = ?', [fixtureWord.german])
    const output = logs()
    await seedDatabase(seed)
    expect(output()).not.toMatch(/Updated|Seeded/)
    expect(await all('SELECT * FROM vocabulary WHERE german = ?', [fixtureWord.german])).toEqual(before)
  })

  it('inserts a missing entry with its hash, so the next run leaves it alone', async () => {
    const extra = { ...fixtureWord, german: 'das Zweitwort', amharic: 'ሁለተኛ ቃል' }
    let output = logs()
    await seedDatabase(content([fixtureWord, extra], [fixtureLesson]))
    expect(output()).toMatch(/Seeded 1 vocabulary entries/)
    const row = await get<{ amharic: string; seed_hash: string | null }>(
      'SELECT amharic, seed_hash FROM vocabulary WHERE german = ?',
      [extra.german],
    )
    expect(row!.amharic).toBe('ሁለተኛ ቃል')
    expect(row!.seed_hash).toMatch(/^[0-9a-f]{64}$/)

    output = logs()
    await seedDatabase(content([fixtureWord, extra], [fixtureLesson]))
    expect(output()).not.toMatch(/Updated|Seeded/)
  })

  it('leaves rows that are not in the seed alone and reports them', async () => {
    const realWord = vocabulary[0]
    const before = await all('SELECT * FROM vocabulary WHERE german = ?', [realWord.german])
    const output = logs()
    await seedDatabase(content([fixtureWord], [fixtureLesson]))
    expect(await all('SELECT * FROM vocabulary WHERE german = ?', [realWord.german])).toEqual(before)
    expect(await count('SELECT COUNT(*) AS c FROM lessons WHERE slug = ?', [lessons[0].slug])).toBe(1)
    expect(output()).toMatch(/vocabulary entries in DB but not in seed/)
    expect(output()).toMatch(/lessons in DB but not in seed/)
  })

  it('updates a row once when it predates the seed_hash column', async () => {
    await run('UPDATE vocabulary SET seed_hash = NULL WHERE german = ?', [fixtureWord.german])
    let output = logs()
    await seedDatabase(content([fixtureWord], [fixtureLesson]))
    expect(output()).toMatch(/Updated 1 vocabulary entries/)
    output = logs()
    await seedDatabase(content([fixtureWord], [fixtureLesson]))
    expect(output()).not.toMatch(/Updated/)
  })
})
