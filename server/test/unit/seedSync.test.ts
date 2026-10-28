import { describe, expect, it } from 'vitest'
import { diffSeed, lessonHash, vocabHash } from '../../src/seedSync.js'
import type { LessonSeed, VocabSeed } from '../../src/seedData.js'

const word: VocabSeed = {
  german: 'das Haus',
  amharic: 'ቤት',
  pronunciation: 'ዳስ ሃውስ',
  level: 'A1',
  category: 'house',
  example_de: 'Das Haus ist groß.',
  example_am: 'ቤቱ ትልቅ ነው።',
}

const lesson: LessonSeed = {
  slug: 'test-lesson',
  title: 'Title',
  subtitle: 'Subtitle',
  level: 'A2',
  category: 'grammar',
  content: '# Content',
}

describe('vocabHash', () => {
  it('is stable for the same entry', () => {
    expect(vocabHash(word)).toBe(vocabHash({ ...word }))
    expect(vocabHash(word)).toMatch(/^[0-9a-f]{64}$/)
  })

  it('changes when any synced field changes', () => {
    const fields = ['amharic', 'pronunciation', 'category', 'example_de', 'example_am'] as const
    for (const f of fields) {
      expect(vocabHash({ ...word, [f]: word[f] + 'x' }), f).not.toBe(vocabHash(word))
    }
    expect(vocabHash({ ...word, level: 'B2' })).not.toBe(vocabHash(word))
  })

  it('does not collide when text moves between fields', () => {
    expect(vocabHash({ ...word, example_de: 'ab', example_am: 'c' })).not.toBe(
      vocabHash({ ...word, example_de: 'a', example_am: 'bc' }),
    )
  })
})

describe('lessonHash', () => {
  it('is stable for the same lesson', () => {
    expect(lessonHash(lesson)).toBe(lessonHash({ ...lesson }))
  })

  it('changes when any synced field changes', () => {
    for (const f of ['title', 'subtitle', 'category', 'content'] as const) {
      expect(lessonHash({ ...lesson, [f]: lesson[f] + 'x' }), f).not.toBe(lessonHash(lesson))
    }
    expect(lessonHash({ ...lesson, level: 'B1' })).not.toBe(lessonHash(lesson))
  })
})

describe('diffSeed', () => {
  const a = { ...word, german: 'a' }
  const b = { ...word, german: 'b' }
  const c = { ...word, german: 'c' }
  const key = (v: VocabSeed) => v.german

  it('sorts seed entries into inserts, updates and unchanged', () => {
    const rows = [
      { id: 1, key: 'a', seed_hash: vocabHash(a) },
      { id: 2, key: 'b', seed_hash: 'stale' },
    ]
    const diff = diffSeed([a, b, c], rows, key, vocabHash)
    expect(diff.inserts).toEqual([c])
    expect(diff.updates).toEqual([{ id: 2, entry: b, hash: vocabHash(b) }])
    expect(diff.unchanged).toBe(1)
    expect(diff.orphans).toBe(0)
  })

  it('updates rows that have no hash yet', () => {
    const diff = diffSeed([a], [{ id: 7, key: 'a', seed_hash: null }], key, vocabHash)
    expect(diff.updates).toEqual([{ id: 7, entry: a, hash: vocabHash(a) }])
    expect(diff.inserts).toEqual([])
  })

  it('counts rows missing from the seed (or without a key) as orphans and never touches them', () => {
    const rows = [
      { id: 1, key: 'gone', seed_hash: 'x' },
      { id: 2, key: null, seed_hash: null },
      { id: 3, key: 'a', seed_hash: vocabHash(a) },
    ]
    const diff = diffSeed([a], rows, key, vocabHash)
    expect(diff.orphans).toBe(2)
    expect(diff.updates).toEqual([])
    expect(diff.inserts).toEqual([])
    expect(diff.unchanged).toBe(1)
  })

  it('updates every duplicate row of a key instead of inserting again', () => {
    const rows = [
      { id: 1, key: 'a', seed_hash: null },
      { id: 2, key: 'a', seed_hash: vocabHash(a) },
    ]
    const diff = diffSeed([a], rows, key, vocabHash)
    expect(diff.updates.map((u) => u.id)).toEqual([1])
    expect(diff.inserts).toEqual([])
    expect(diff.unchanged).toBe(1)
  })

  it('returns nothing to do for an empty seed and empty table', () => {
    expect(diffSeed([], [], key, vocabHash)).toEqual({ inserts: [], updates: [], unchanged: 0, orphans: 0 })
  })
})
