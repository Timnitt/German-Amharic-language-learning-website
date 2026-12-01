import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { toAmharicError } from '../api'
import { usePageTitle } from '../usePageTitle'
import { useI18n } from '../i18n'

export default function Register() {
  const { t } = useI18n()
  usePageTitle('ነፃ ይመዝገቡ')
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await register(name, email, password)
      navigate('/dashboard')
    } catch (err) {
      setError(toAmharicError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-md mx-auto px-6 py-16">
      <div className="bg-paper dark:bg-night-raised border-2 border-gray-300 dark:border-gray-700 handwritten-border p-8">
        <h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 mb-2 text-center">{t('ነፃ መለያ ይክፈቱ')}</h1>
        <p className="text-gray-500 dark:text-gray-400 text-center mb-8">{t('እድገትዎን ይከታተሉ፣ ውጤትዎን ይመዝግቡ።')}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{t('ስም')}</label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border-2 border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 bg-white dark:bg-night focus:outline-none focus:border-blue-600"
              placeholder={t('ስምዎን ያስገቡ')}
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{t('ኢሜይል')}</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border-2 border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 bg-white dark:bg-night focus:outline-none focus:border-blue-600"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">
              {t('የይለፍ ቃል')} <span className="text-gray-400 dark:text-gray-400 font-normal">{t('(ቢያንስ 8 ፊደላት፣ አንድ ፊደልና አንድ ቁጥር)')}</span>
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border-2 border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 bg-white dark:bg-night focus:outline-none focus:border-blue-600"
              placeholder="••••••••"
            />
          </div>

          {error && <p className="text-red-600 dark:text-red-400 text-sm font-semibold">{t(error)}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-blue-700 text-white font-bold py-3.5 rounded-xl hover:bg-blue-800 transition disabled:opacity-50 cursor-pointer"
          >
            {busy ? t('በመመዝገብ ላይ…') : t('ተመዝገብ')}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          {t('መለያ አለዎት?')}{' '}
          <Link to="/login" className="font-bold text-blue-700 dark:text-blue-400 underline">
            {t('ይግቡ')}
          </Link>
        </p>
      </div>
    </div>
  )
}
