import { useEffect, useState } from 'react'
import { api, toAmharicError } from '../api'
import Spinner from '../components/Spinner'
import ErrorMessage from '../components/ErrorMessage'
import { usePageTitle } from '../usePageTitle'
import type { VocabEntry, VocabMeta } from '../types'
import { useI18n } from '../i18n'
import SpeakButton from '../components/SpeakButton'

const categoryLabels: Record<string, string> = {
  greetings: 'ሰላምታ',
  family: 'ቤተሰብ',
  food: 'ምግብ',
  numbers: 'ቁጥሮች',
  colors: 'ቀለሞች',
  verbs: 'ግሶች',
  everyday: 'የዕለት ኑሮ',
  time: 'ጊዜ',
  adjectives: 'ቅጽሎች',
  work: 'ሥራ እና ኑሮ',
  days: 'የሳምንት ቀናት',
  months: 'ወራት',
  seasons: 'ወቅቶች',
  weather: 'የአየር ሁኔታ',
  body: 'ሰውነት',
  clothing: 'ልብስ',
  house: 'ቤት እና ቁሳቁስ',
  shopping: 'ግብይት',
  transport: 'ትራንስፖርት',
  animals: 'እንስሳት',
  nature: 'ተፈጥሮ',
  emotions: 'ስሜቶች',
  professions: 'ሙያዎች',
  education: 'ትምህርት',
  hobbies: 'የትርፍ ጊዜ',
  technology: 'ቴክኖሎጂ',
  directions: 'አቅጣጫ',
  questions: 'ጥያቄዎች',
  restaurant: 'ምግብ ቤት',
  health: 'ጤና',
  fruits_vegetables: 'ፍራፍሬ እና አትክልት',
  prepositions: 'መስተዋድዶች',
  pronouns: 'ተውላጠ-ስሞች',
  countries: 'አገሮች',
  modal_verbs: 'ዋና ግሶች',
  separable_verbs: 'ተነጣይ ግሶች',
  conjunctions: 'ማያያዣዎች',
  classroom: 'ክፍል ውስጥ',
  city_places: 'ከተማ ውስጥ',
  legal_admin: 'ህጋዊ/አስተዳደራዊ',
  medical: 'ህክምና',
}

const PAGE_SIZE = 30

export default function Vocabulary() {
  const { t } = useI18n()
  usePageTitle('የቃላት ዝርዝር')
  const [meta, setMeta] = useState<VocabMeta | null>(null)
  const [items, setItems] = useState<VocabEntry[]>([])
  const [level, setLevel] = useState('')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Bumped to force the search effect to re-run on retry.
  const [reload, setReload] = useState(0)

  useEffect(() => {
    api.get<VocabMeta>('/api/vocabulary/meta').then(setMeta).catch(() => {})
  }, [])

  useEffect(() => {
    const params = new URLSearchParams()
    if (level) params.set('level', level)
    if (category) params.set('category', category)
    if (search) params.set('search', search)
    params.set('limit', String(PAGE_SIZE))
    params.set('page', String(page))
    const timer = setTimeout(() => {
      setLoading(true)
      setError('')
      api
        .get<{ items: VocabEntry[]; total: number; pages?: number }>(`/api/vocabulary?${params}`)
        .then((res) => {
          setItems(res.items)
          setTotal(res.total)
          setPages(res.pages ?? 1)
        })
        .catch((err) => {
          setItems([])
          setTotal(0)
          setPages(1)
          setError(toAmharicError(err))
        })
        .finally(() => setLoading(false))
    }, 200)
    return () => clearTimeout(timer)
  }, [level, category, search, page, reload])

  // Filters change the result set, so go back to the first page.
  function changeFilter(set: (value: string) => void, value: string) {
    set(value)
    setPage(1)
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      <div className="mb-10">
        <h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 mb-2">{t('የቃላት ዝርዝር')}</h1>
        <p className="text-gray-500 dark:text-gray-400 font-medium">
          {t('የጀርመንኛ ቃላት ከአማርኛ ትርጉም እና አነባበብ ጋር።')}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <input
          type="search"
          value={search}
          onChange={(e) => changeFilter(setSearch, e.target.value)}
          placeholder={t('ቃል ይፈልጉ… (ጀርመንኛ ወይም አማርኛ)')}
          aria-label={t('ቃል ይፈልጉ')}
          className="flex-1 border-2 border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 bg-white dark:bg-night focus:outline-none focus:border-blue-600"
        />
        <select
          value={level}
          onChange={(e) => changeFilter(setLevel, e.target.value)}
          aria-label={t('በደረጃ ያጣሩ')}
          className="border-2 border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 bg-white dark:bg-night focus:outline-none focus:border-blue-600 cursor-pointer"
        >
          <option value="">{t('ሁሉም ደረጃ')}</option>
          {meta?.levels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={category}
          onChange={(e) => changeFilter(setCategory, e.target.value)}
          aria-label={t('በምድብ ያጣሩ')}
          className="border-2 border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 bg-white dark:bg-night focus:outline-none focus:border-blue-600 cursor-pointer"
        >
          <option value="">{t('ሁሉም ምድብ')}</option>
          {meta?.categories.map((c) => (
            <option key={c} value={c}>
              {categoryLabels[c] ? t(categoryLabels[c]) : c}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorMessage message={error} onRetry={() => setReload((n) => n + 1)} />
      ) : items.length === 0 ? (
        <div className="py-16 text-center text-gray-400 dark:text-gray-400 text-lg">{t('ምንም ቃል አልተገኘም።')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((word) => (
            <div
              key={word.id}
              className="bg-paper dark:bg-night-raised border-2 border-gray-300/80 dark:border-gray-700 handwritten-border p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-bold text-gray-900 dark:text-gray-100">{word.german}</span>
                    <SpeakButton text={word.german} />
                  </div>
                  <div className="text-lg text-blue-800 dark:text-blue-300 font-semibold">{word.amharic}</div>
                  {word.pronunciation && (
                    <div className="text-sm text-gray-400 dark:text-gray-400">{t('አነባበብ፦')} {word.pronunciation}</div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-xs font-bold bg-gray-800 dark:bg-blue-100 text-blue-50 dark:text-gray-900 px-2 py-0.5 rounded">
                    {word.level}
                  </span>
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded">
                    {categoryLabels[word.category] ? t(categoryLabels[word.category]) : word.category}
                  </span>
                </div>
              </div>
              {word.example_de && (
                <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-800 text-sm">
                  <p className="text-gray-700 dark:text-gray-300 italic">
                    „{word.example_de}“{' '}
                    <SpeakButton text={word.example_de} label="ምሳሌውን ያዳምጡ" className="ml-1 align-middle" />
                  </p>
                  <p className="text-gray-500 dark:text-gray-400">{word.example_am}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && !error && pages > 1 && (
        <nav aria-label={t('ገጾች')} className="mt-8 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded-xl border-2 border-gray-300 dark:border-gray-700 px-4 py-2 font-bold hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {t('← ቀዳሚ')}
          </button>
          <span aria-live="polite" className="text-gray-600 dark:text-gray-400">
            {t('ገጽ {page} / {pages} · {total} ቃላት', { page, pages, total })}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            disabled={page >= pages}
            className="rounded-xl border-2 border-gray-300 dark:border-gray-700 px-4 py-2 font-bold hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {t('ቀጣይ →')}
          </button>
        </nav>
      )}
    </div>
  )
}
