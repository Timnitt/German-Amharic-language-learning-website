import { LANGUAGES, useI18n, type Lang } from '../i18n'

// Interface language picker. Each language is labelled in its own script so it stays
// readable no matter which language is currently active.
export default function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n()
  return (
    <select
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
      aria-label={t('የበይነገጽ ቋንቋ')}
      className="rounded-lg border-2 border-stone-300 bg-stone-100 px-2 py-1 text-sm font-semibold text-stone-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.label}
        </option>
      ))}
    </select>
  )
}
