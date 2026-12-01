import { createHash } from 'node:crypto'
import type { LessonSeed, VocabSeed } from './seedData.js'

// Pure logic for syncing seed content into an existing database. No DB access here,
// so it can be unit tested; seed.ts applies the result.

function hashFields(fields: string[]): string {
  // JSON keeps field boundaries, so text moving between fields changes the hash.
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex')
}

export function vocabHash(v: VocabSeed): string {
  return hashFields([v.amharic, v.pronunciation, v.level, v.category, v.example_de, v.example_am])
}

export function lessonHash(l: LessonSeed): string {
  return hashFields([l.title, l.subtitle, l.level, l.category, l.content])
}

export interface SyncRow {
  id: number
  key: string | null
  seed_hash: string | null
}

export interface SeedDiff<T> {
  inserts: T[]
  updates: { id: number; entry: T; hash: string }[]
  unchanged: number
  // Rows whose key is not in the seed. They are never deleted: progress may reference them.
  orphans: number
}

export function diffSeed<T>(
  seed: T[],
  rows: SyncRow[],
  keyOf: (entry: T) => string,
  hashOf: (entry: T) => string,
): SeedDiff<T> {
  const byKey = new Map(seed.map((e) => [keyOf(e), e]))
  const present = new Set<string>()
  const diff: SeedDiff<T> = { inserts: [], updates: [], unchanged: 0, orphans: 0 }

  for (const row of rows) {
    const entry = row.key === null ? undefined : byKey.get(row.key)
    if (!entry) {
      diff.orphans++
      continue
    }
    present.add(row.key!)
    const hash = hashOf(entry)
    if (row.seed_hash === hash) diff.unchanged++
    else diff.updates.push({ id: row.id, entry, hash })
  }

  diff.inserts = seed.filter((e) => !present.has(keyOf(e)))
  return diff
}
