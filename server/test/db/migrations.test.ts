import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createClient, type Client } from '@libsql/client'
import { lessons as seedLessons } from '../../src/seedData.js'

// db.ts migrates on import: build an old schema by hand, import db.js fresh, check rows survive.

type DbModule = typeof import('../../src/db.js')

const opened: Client[] = []

afterEach(() => {
  for (const c of opened.splice(0)) c.close()
})

function newDataDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ga-migrate-'))
}

function open(dir: string): Client {
  const c = createClient({ url: `file:${path.join(dir, 'app.db')}` })
  opened.push(c)
  return c
}

async function importDb(dir: string): Promise<DbModule> {
  process.env.DATA_DIR = dir
  vi.resetModules()
  const mod = await import('../../src/db.js')
  opened.push(mod.db)
  return mod
}

// Old schema: no spaced-repetition columns, levels only up to B1.
const LEGACY_SCHEMA = `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE vocabulary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    german TEXT NOT NULL,
    amharic TEXT NOT NULL,
    pronunciation TEXT NOT NULL DEFAULT '',
    level TEXT NOT NULL CHECK (level IN ('A1', 'A2', 'B1')),
    category TEXT NOT NULL,
    example_de TEXT NOT NULL DEFAULT '',
    example_am TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    level TEXT NOT NULL CHECK (level IN ('A1', 'A2', 'B1')),
    category TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vocab_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
    correct_count INTEGER NOT NULL DEFAULT 0,
    wrong_count INTEGER NOT NULL DEFAULT 0,
    last_reviewed TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, vocab_id)
  );
  CREATE TABLE lesson_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, lesson_id)
  );

  INSERT INTO users (id, name, email, password_hash) VALUES (1, 'Old User', 'old@example.com', 'x');
  -- Non-contiguous ids so a rebuild that renumbers rows would be caught.
  INSERT INTO vocabulary (id, german, amharic, level, category) VALUES
    (5, 'Haus', 'ቤት', 'A1', 'home'),
    (9, 'Arbeit', 'ሥራ', 'B1', 'work');
  INSERT INTO lessons (id, title, level, category, content) VALUES
    (3, 'Old lesson', 'A1', 'grammar', '# hi');
  INSERT INTO progress (user_id, vocab_id, correct_count, wrong_count, last_reviewed) VALUES
    (1, 5, 4, 1, '2025-01-02 03:04:05'),
    (1, 9, 0, 2, '2025-02-03 04:05:06');
  INSERT INTO lesson_progress (user_id, lesson_id, completed_at) VALUES
    (1, 3, '2025-03-04 05:06:07');
`

async function createLegacyDb(dir: string): Promise<void> {
  const c = open(dir)
  await c.execute('PRAGMA foreign_keys = ON')
  await c.executeMultiple(LEGACY_SCHEMA)
  c.close()
}

describe('db migrations', () => {
  it('creates the full schema on an empty database', async () => {
    const { all } = await importDb(newDataDir())
    const tables = (await all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )).map((t) => t.name)
    expect(tables).toEqual([
      'daily_activity',
      'lesson_progress',
      'lessons',
      'progress',
      'quiz_results',
      'users',
      'vocabulary',
    ])
  })

  it('upgrades a legacy database without losing or renumbering rows', async () => {
    const dir = newDataDir()
    await createLegacyDb(dir)
    vi.spyOn(console, 'log').mockImplementation(() => {})

    const { all, run } = await importDb(dir)

    const progress = await all<Record<string, unknown>>('SELECT * FROM progress ORDER BY vocab_id')
    expect(progress).toEqual([
      {
        user_id: 1,
        vocab_id: 5,
        correct_count: 4,
        wrong_count: 1,
        last_reviewed: '2025-01-02 03:04:05',
        ease_factor: 2.5,
        interval_days: 0,
        next_review: '2025-01-02 03:04:05',
        repetitions: 0,
      },
      {
        user_id: 1,
        vocab_id: 9,
        correct_count: 0,
        wrong_count: 2,
        last_reviewed: '2025-02-03 04:05:06',
        ease_factor: 2.5,
        interval_days: 0,
        next_review: '2025-02-03 04:05:06',
        repetitions: 0,
      },
    ])

    const vocab = await all<{ id: number; german: string }>('SELECT id, german FROM vocabulary ORDER BY id')
    expect(vocab).toEqual([
      { id: 5, german: 'Haus' },
      { id: 9, german: 'Arbeit' },
    ])
    const lessons = await all<{ id: number; title: string }>('SELECT id, title FROM lessons')
    expect(lessons).toEqual([{ id: 3, title: 'Old lesson' }])
    const lessonProgress = await all('SELECT user_id, lesson_id, completed_at FROM lesson_progress')
    expect(lessonProgress).toEqual([{ user_id: 1, lesson_id: 3, completed_at: '2025-03-04 05:06:07' }])

    await run("INSERT INTO vocabulary (german, amharic, level, category) VALUES ('Zukunft', 'ወደፊት', 'B2', 'x')")
    await run("INSERT INTO lessons (title, level, category, content) VALUES ('New', 'B2', 'x', 'c')")
    await expect(
      run("INSERT INTO vocabulary (german, amharic, level, category) VALUES ('Bad', 'x', 'C1', 'x')"),
    ).rejects.toThrow(/CHECK/)

    const fk = await all('PRAGMA foreign_key_check')
    expect(fk).toEqual([])
  })

  it('keeps foreign keys enforced after rebuilding the level tables', async () => {
    const dir = newDataDir()
    await createLegacyDb(dir)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { all, get, run } = await importDb(dir)

    expect(await get('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 })
    await expect(
      run('INSERT INTO progress (user_id, vocab_id) VALUES (1, 999)'),
    ).rejects.toThrow(/FOREIGN KEY/)
    await expect(
      run('INSERT INTO lesson_progress (user_id, lesson_id) VALUES (1, 999)'),
    ).rejects.toThrow(/FOREIGN KEY/)

    await run('DELETE FROM vocabulary WHERE id = 9')
    expect(await all('SELECT vocab_id FROM progress ORDER BY vocab_id')).toEqual([{ vocab_id: 5 }])
    await run('DELETE FROM lessons WHERE id = 3')
    expect(await all('SELECT * FROM lesson_progress')).toEqual([])
  })

  it('rejects levels outside A1-B2 on lessons as well as vocabulary', async () => {
    const dir = newDataDir()
    await createLegacyDb(dir)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { run } = await importDb(dir)

    await expect(
      run("INSERT INTO lessons (title, level, category, content) VALUES ('Bad', 'C1', 'x', 'c')"),
    ).rejects.toThrow(/CHECK/)
    await expect(
      run("INSERT INTO vocabulary (german, amharic, level, category) VALUES ('Bad', 'x', 'a1', 'x')"),
    ).rejects.toThrow(/CHECK/)
  })

  it('is a no-op when run again on an up-to-date database', async () => {
    const dir = newDataDir()
    await createLegacyDb(dir)
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const first = await importDb(dir)
    expect(log.mock.calls.flat().join('\n')).toMatch(/Migrated progress/)
    const before = await first.all('SELECT * FROM progress ORDER BY vocab_id')
    const schemaBefore = await first.all('SELECT name, sql FROM sqlite_master ORDER BY name')
    first.db.close()

    log.mockClear()
    const second = await importDb(dir)
    expect(log).not.toHaveBeenCalled()
    expect(await second.all('SELECT * FROM progress ORDER BY vocab_id')).toEqual(before)
    expect(await second.all('SELECT name, sql FROM sqlite_master ORDER BY name')).toEqual(schemaBefore)
  })
})

// The schema production had before lesson slugs and seed hashes: B2 allowed, SRS columns
// present, no slug / seed_hash. Lesson titles match the seed so slugs can be backfilled.
const PRE_SLUG_SCHEMA = `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE vocabulary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    german TEXT NOT NULL,
    amharic TEXT NOT NULL,
    pronunciation TEXT NOT NULL DEFAULT '',
    level TEXT NOT NULL CHECK (level IN ('A1', 'A2', 'B1', 'B2')),
    category TEXT NOT NULL,
    example_de TEXT NOT NULL DEFAULT '',
    example_am TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    level TEXT NOT NULL CHECK (level IN ('A1', 'A2', 'B1', 'B2')),
    category TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vocab_id INTEGER NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
    correct_count INTEGER NOT NULL DEFAULT 0,
    wrong_count INTEGER NOT NULL DEFAULT 0,
    last_reviewed TEXT NOT NULL DEFAULT (datetime('now')),
    ease_factor REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    next_review TEXT NOT NULL DEFAULT (datetime('now')),
    repetitions INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, vocab_id)
  );
  CREATE TABLE lesson_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, lesson_id)
  );

  INSERT INTO users (id, name, email, password_hash) VALUES (1, 'Old User', 'old@example.com', 'x');
  INSERT INTO vocabulary (id, german, amharic, level, category) VALUES (5, 'das Haus', 'ቤት', 'A1', 'house');
  INSERT INTO progress (user_id, vocab_id, correct_count) VALUES (1, 5, 2);
`

async function createPreSlugDb(dir: string, lessonRows: [number, string][]): Promise<void> {
  const c = open(dir)
  await c.execute('PRAGMA foreign_keys = ON')
  await c.executeMultiple(PRE_SLUG_SCHEMA)
  for (const [id, title] of lessonRows) {
    await c.execute({
      sql: "INSERT INTO lessons (id, title, level, category, content) VALUES (?, ?, 'A1', 'x', 'c')",
      args: [id, title],
    })
    await c.execute({ sql: 'INSERT INTO lesson_progress (user_id, lesson_id) VALUES (1, ?)', args: [id] })
  }
  c.close()
}

describe('lesson slug and seed_hash migration', () => {
  const [first, second] = seedLessons

  it('adds the columns and backfills slugs from seed titles, keeping ids and completions', async () => {
    const dir = newDataDir()
    await createPreSlugDb(dir, [
      [4, first.title],
      [8, second.title],
      [11, 'Custom lesson not in the seed'],
    ])
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const { all, get, run } = await importDb(dir)

    expect(await all('SELECT id, slug, seed_hash FROM lessons ORDER BY id')).toEqual([
      { id: 4, slug: first.slug, seed_hash: null },
      { id: 8, slug: second.slug, seed_hash: null },
      { id: 11, slug: null, seed_hash: null },
    ])
    expect(await all('SELECT id, seed_hash FROM vocabulary')).toEqual([{ id: 5, seed_hash: null }])
    expect(await all('SELECT lesson_id FROM lesson_progress ORDER BY lesson_id')).toEqual([
      { lesson_id: 4 },
      { lesson_id: 8 },
      { lesson_id: 11 },
    ])
    expect(await all('SELECT vocab_id, correct_count FROM progress')).toEqual([{ vocab_id: 5, correct_count: 2 }])

    expect(
      await get("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'lessons_slug_unique'"),
    ).toEqual({ name: 'lessons_slug_unique' })
    await expect(
      run("INSERT INTO lessons (slug, title, level, category, content) VALUES (?, 'Dup', 'A1', 'x', 'c')", [
        first.slug,
      ]),
    ).rejects.toThrow(/UNIQUE/)

    const output = log.mock.calls.flat().join('\n')
    expect(output).toMatch(/Migrated lessons: added slug, seed_hash/)
    expect(output).toMatch(/Migrated vocabulary: added seed_hash/)
    expect(output).toMatch(/Backfilled 2 lesson slugs/)
    expect(await all('PRAGMA foreign_key_check')).toEqual([])
  })

  it('changes nothing when run a second time', async () => {
    const dir = newDataDir()
    await createPreSlugDb(dir, [
      [4, first.title],
      [11, 'Custom lesson not in the seed'],
    ])
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const firstRun = await importDb(dir)
    const rowsBefore = await firstRun.all('SELECT * FROM lessons ORDER BY id')
    const schemaBefore = await firstRun.all('SELECT name, sql FROM sqlite_master ORDER BY name')
    firstRun.db.close()

    log.mockClear()
    const secondRun = await importDb(dir)
    expect(log).not.toHaveBeenCalled()
    expect(await secondRun.all('SELECT * FROM lessons ORDER BY id')).toEqual(rowsBefore)
    expect(await secondRun.all('SELECT name, sql FROM sqlite_master ORDER BY name')).toEqual(schemaBefore)
  })

  it('gives the slug to only one row when a title is duplicated, instead of failing', async () => {
    const dir = newDataDir()
    await createPreSlugDb(dir, [
      [6, first.title],
      [9, first.title],
    ])
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { all } = await importDb(dir)
    expect(await all('SELECT id, slug FROM lessons ORDER BY id')).toEqual([
      { id: 6, slug: first.slug },
      { id: 9, slug: null },
    ])
  })

  it('gives fresh and legacy databases the same columns', async () => {
    const fresh = await importDb(newDataDir())
    const freshCols = await fresh.all<{ name: string }>("SELECT name FROM pragma_table_info('lessons')")
    expect(freshCols.map((c) => c.name)).toEqual(expect.arrayContaining(['slug', 'seed_hash']))
    const freshVocab = await fresh.all<{ name: string }>("SELECT name FROM pragma_table_info('vocabulary')")
    expect(freshVocab.map((c) => c.name)).toContain('seed_hash')

    const dir = newDataDir()
    await createLegacyDb(dir)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const legacy = await importDb(dir)
    const legacyCols = await legacy.all<{ name: string }>("SELECT name FROM pragma_table_info('lessons')")
    expect(legacyCols.map((c) => c.name)).toEqual(expect.arrayContaining(['slug', 'seed_hash']))
    expect(
      await legacy.get("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'lessons_slug_unique'"),
    ).toEqual({ name: 'lessons_slug_unique' })
  })
})
