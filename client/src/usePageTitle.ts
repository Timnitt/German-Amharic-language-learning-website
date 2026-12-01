import { useEffect } from 'react'
import { useI18n } from './i18n'

// Sets document.title per page (and restores nothing - the next page sets its own).
// `title` is an Amharic source string and is translated for the active language.
export function usePageTitle(title: string): void {
  const { t } = useI18n()
  const translated = title ? t(title) : ''
  const suffix = t('ጀ-አ ቋንቋ ማዕከል')
  useEffect(() => {
    document.title = translated ? `${translated} | ${suffix}` : suffix
  }, [translated, suffix])
}
