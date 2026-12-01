import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, toAmharicError } from '../api'
import { useAuth } from '../AuthContext'
import Spinner from '../components/Spinner'
import { usePageTitle } from '../usePageTitle'
import type { QuizQuestion, Level } from '../types'
import { useI18n } from '../i18n'

type Phase = 'setup' | 'loading' | 'playing' | 'finished'

export default function Quiz() {
  const { t } = useI18n()
  usePageTitle('የቃላት ፈተና')
  const { user } = useAuth()
  const [phase, setPhase] = useState<Phase>('setup')
  const [level, setLevel] = useState<Level>('A1')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)

  async function start() {
    setError('')
    setPhase('loading')
    try {
      const res = await api.get<{ questions: QuizQuestion[] }>(`/api/quiz?level=${level}&count=10`)
      setQuestions(res.questions)
      setIndex(0)
      setScore(0)
      setSelected(null)
      setSaveFailed(false)
      setPhase('playing')
    } catch (err) {
      setError(toAmharicError(err))
      setPhase('setup')
    }
  }

  // Saving the result is best-effort: a failure shows a non-blocking notice with a retry,
  // it never blocks seeing the score.
  function saveResult(finalScore: number) {
    if (!user) return
    setSaveFailed(false)
    api
      .post('/api/quiz/submit', { level, score: finalScore, total: questions.length })
      .catch(() => setSaveFailed(true))
  }

  const question = questions[index]

  function choose(optionIndex: number) {
    if (selected !== null || !question) return
    setSelected(optionIndex)
    const correct = optionIndex === question.answer
    const newScore = correct ? score + 1 : score
    if (correct) setScore(newScore)

    setTimeout(() => {
      if (index + 1 >= questions.length) {
        setPhase('finished')
        saveResult(newScore)
      } else {
        setIndex((i) => i + 1)
        setSelected(null)
      }
    }, 1100)
  }

  if (phase === 'loading') {
    return <Spinner message="ፈተናውን በማዘጋጀት ላይ…" />
  }

  if (phase === 'setup') {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center">
        <h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 mb-3">{t('የቃላት ፈተና')}</h1>
        <p className="text-gray-500 dark:text-gray-400 font-medium mb-10">
          {t('10 የምርጫ ጥያቄዎች — ጀርመንኛ ወደ አማርኛ እና አማርኛ ወደ ጀርመንኛ።')}
        </p>

        <div className="bg-paper dark:bg-night-raised border-2 border-gray-300 dark:border-gray-700 handwritten-border p-8">
          <p className="font-bold text-gray-700 dark:text-gray-300 mb-4">{t('ደረጃ ይምረጡ፦')}</p>
          <div className="flex justify-center gap-3 mb-8">
            {(['A1', 'A2', 'B1', 'B2'] as Level[]).map((l) => (
              <button
                key={l}
                onClick={() => setLevel(l)}
                className={`px-6 py-3 rounded-xl font-bold border-2 transition cursor-pointer ${
                  level === l
                    ? 'bg-gray-800 dark:bg-blue-100 text-blue-50 dark:text-gray-900 border-gray-800 dark:border-blue-100'
                    : 'bg-white dark:bg-night-raised text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-gray-500'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <button
            onClick={start}
            className="w-full bg-blue-700 text-white font-bold text-lg py-4 rounded-xl hover:bg-blue-800 transition cursor-pointer"
          >
            {t('ፈተናውን ጀምር')}
          </button>
          {error && <p className="mt-4 text-red-600 dark:text-red-400 text-sm">{t(error)}</p>}
          {!user && (
            <p className="mt-6 text-sm text-gray-500 dark:text-gray-400">
              💡 {t('ውጤትዎ እንዲመዘገብ')} <Link to="/login" className="font-bold text-blue-800 dark:text-blue-300 underline">{t('ይግቡ')}</Link>።
            </p>
          )}
        </div>
      </div>
    )
  }

  if (phase === 'finished') {
    const pct = Math.round((score / questions.length) * 100)
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center">
        <div className="bg-paper dark:bg-night-raised border-2 border-gray-300 dark:border-gray-700 handwritten-border p-10">
          <div className="text-5xl mb-4">{pct >= 80 ? '🏆' : pct >= 50 ? '👏' : '💪'}</div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 mb-2">{t('ውጤትዎ')}</h1>
          <p className="text-6xl font-black text-blue-700 dark:text-blue-400 my-6">
            {score}/{questions.length}
          </p>
          <p className="text-gray-600 dark:text-gray-300 mb-8 text-lg">
            {pct >= 80 ? t('እጅግ በጣም ጥሩ! (Sehr gut!)') : pct >= 50 ? t('ጥሩ ሙከራ! መለማመዱን ይቀጥሉ።') : t('ተስፋ አይቁረጡ — ፍላሽ ካርዶችን ይለማመዱ!')}
          </p>
          {saveFailed && (
            <div
              role="alert"
              className="mb-6 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl px-4 py-3 text-sm text-amber-800 dark:text-amber-300"
            >
              {t('ውጤቱ አልተቀመጠም።')}{' '}
              <button
                onClick={() => saveResult(score)}
                className="font-bold underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
              >
                {t('እንደገና ለማስቀመጥ ይሞክሩ')}
              </button>
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => setPhase('setup')}
              className="bg-blue-700 text-white font-bold px-6 py-3 rounded-xl hover:bg-blue-800 transition cursor-pointer"
            >
              {t('እንደገና ይሞክሩ')}
            </button>
            {user && (
              <Link
                to="/dashboard"
                className="bg-gray-800 dark:bg-blue-100 text-blue-50 dark:text-gray-900 font-bold px-6 py-3 rounded-xl hover:bg-gray-700 dark:hover:bg-blue-200 transition"
              >
                {t('ዳሽቦርድ ይመልከቱ')}
              </Link>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto px-6 py-12">
      <div className="flex justify-between items-center mb-6 text-sm font-bold text-gray-500 dark:text-gray-400">
        <span>
          {t('ጥያቄ {n} / {total}', { n: index + 1, total: questions.length })}
        </span>
        <span>{t('ነጥብ፦')} {score}</span>
      </div>
      <div className="h-2 bg-gray-200 dark:bg-gray-800 rounded-full mb-8 overflow-hidden">
        <div
          className="h-full bg-blue-600 rounded-full transition-all"
          style={{ width: `${(index / questions.length) * 100}%` }}
        />
      </div>

      <div className="bg-paper dark:bg-night-raised border-2 border-gray-300 dark:border-gray-700 handwritten-border p-8 mb-6 text-center">
        <span className="text-xs font-bold uppercase tracking-widest text-blue-700 dark:text-blue-400">
          {question.direction === 'de-am' ? t('ወደ አማርኛ ተርጉም') : t('ወደ ጀርመንኛ ተርጉም')}
        </span>
        <h2 className="text-4xl font-black text-gray-900 dark:text-gray-100 mt-3">{question.prompt}</h2>
      </div>

      <div className="space-y-3">
        {question.options.map((option, i) => {
          let style = 'bg-white dark:bg-night-raised border-gray-300 dark:border-gray-700 hover:border-blue-600 text-gray-800 dark:text-gray-200'
          if (selected !== null) {
            if (i === question.answer) style = 'bg-green-50 dark:bg-green-950/40 border-green-500 dark:border-green-600 text-green-800 dark:text-green-300'
            else if (i === selected) style = 'bg-red-50 dark:bg-red-950/40 border-red-400 dark:border-red-600 text-red-700 dark:text-red-400'
            else style = 'bg-white dark:bg-night-raised border-gray-200 dark:border-gray-800 text-gray-400 dark:text-gray-400'
          }
          // Don't rely on color alone: mark the correct answer with ✓ and a wrong pick with ✗.
          let marker = ''
          if (selected !== null) {
            if (i === question.answer) marker = '✓'
            else if (i === selected) marker = '✗'
          }
          return (
            <button
              key={i}
              onClick={() => choose(i)}
              disabled={selected !== null}
              className={`w-full flex items-center justify-between gap-3 text-left border-2 rounded-xl px-5 py-4 font-bold text-lg transition cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper dark:focus-visible:ring-offset-night ${style}`}
            >
              <span>{option}</span>
              {marker && <span aria-hidden="true" className="text-xl shrink-0">{marker}</span>}
            </button>
          )
        })}
      </div>

      <p className="sr-only" role="status" aria-live="assertive">
        {selected !== null ? (selected === question.answer ? t('ትክክል') : t('ስህተት')) : ''}
      </p>

      {selected !== null && question.example && (
        <p className="mt-6 text-center text-gray-500 dark:text-gray-400 italic">{t('ምሳሌ፦')} „{question.example}“</p>
      )}
    </div>
  )
}
