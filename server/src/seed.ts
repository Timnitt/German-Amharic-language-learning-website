import { all, run, batch } from './db.js'
import { vocabulary, lessons, type LessonSeed, type VocabSeed } from './seedData.js'
import { diffSeed, lessonHash, vocabHash, type SeedDiff, type SyncRow } from './seedSync.js'
import bcrypt from 'bcryptjs'

interface SeedContent {
  vocabulary: VocabSeed[]
  lessons: LessonSeed[]
}

function report(diff: SeedDiff<unknown>, label: string): void {
  if (diff.inserts.length > 0) console.log(`Seeded ${diff.inserts.length} ${label}`)
  if (diff.updates.length > 0) console.log(`Updated ${diff.updates.length} ${label}`)
  if (diff.orphans > 0) console.log(`${diff.orphans} ${label} in DB but not in seed (kept)`)
}

// Syncs seed content into the DB. Vocabulary is matched by german word, lessons by slug.
// New entries are inserted; entries whose seed fields changed (by hash) are updated in
// place so ids, progress and lesson completions are kept. Nothing is ever deleted.
export async function seedDatabase(content: SeedContent = { vocabulary, lessons }): Promise<void> {
  const vocabRows = await all<SyncRow>('SELECT id, german AS key, seed_hash FROM vocabulary')
  const vocabDiff = diffSeed(content.vocabulary, vocabRows, (v) => v.german, vocabHash)
  await batch([
    ...vocabDiff.inserts.map((v) => ({
      sql: `INSERT INTO vocabulary (german, amharic, pronunciation, level, category, example_de, example_am, seed_hash)
            VALUES (@german, @amharic, @pronunciation, @level, @category, @example_de, @example_am, @seed_hash)`,
      args: { ...v, seed_hash: vocabHash(v) } as Record<string, unknown>,
    })),
    ...vocabDiff.updates.map(({ id, entry, hash }) => ({
      sql: `UPDATE vocabulary SET amharic = @amharic, pronunciation = @pronunciation, level = @level,
              category = @category, example_de = @example_de, example_am = @example_am, seed_hash = @seed_hash
            WHERE id = @id`,
      args: { ...entry, seed_hash: hash, id } as Record<string, unknown>,
    })),
  ])
  report(vocabDiff, 'vocabulary entries')

  const lessonRows = await all<SyncRow>('SELECT id, slug AS key, seed_hash FROM lessons')
  const lessonDiff = diffSeed(content.lessons, lessonRows, (l) => l.slug, lessonHash)
  await batch([
    ...lessonDiff.inserts.map((l) => ({
      sql: `INSERT INTO lessons (slug, title, subtitle, level, category, content, seed_hash)
            VALUES (@slug, @title, @subtitle, @level, @category, @content, @seed_hash)`,
      args: { ...l, seed_hash: lessonHash(l) } as Record<string, unknown>,
    })),
    ...lessonDiff.updates.map(({ id, entry, hash }) => ({
      sql: `UPDATE lessons SET title = @title, subtitle = @subtitle, level = @level,
              category = @category, content = @content, seed_hash = @seed_hash
            WHERE id = @id`,
      args: { ...entry, seed_hash: hash, id } as Record<string, unknown>,
    })),
  ])
  report(lessonDiff, 'lessons')

  const hash = bcrypt.hashSync(process.env.DEMO_PASSWORD || 'demo1234', 10)
  await run(
    `INSERT INTO users (name, email, password_hash)
     VALUES ('Demo User', 'demo@example.com', @hash)
     ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash`,
    { hash },
  )
  console.log('Demo user ready')
}

if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  await seedDatabase()
  console.log('Seeding complete')
}
