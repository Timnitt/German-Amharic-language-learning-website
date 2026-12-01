import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import en from './locales/en'
import ti from './locales/ti'

export type Lang = 'am' | 'en' | 'ti'

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'am', label: 'አማርኛ' },
  { code: 'ti', label: 'ትግርኛ' },
  { code: 'en', label: 'English' },
]

const STORAGE_KEY = 'lang'

// Amharic is the source language: `t('አማርኛ ጽሑፍ')` returns the text itself, and the other
// languages look the same string up in their dictionary, falling back to Amharic.
const dictionaries: Record<Exclude<Lang, 'am'>, Record<string, string>> = { en, ti }

type Vars = Record<string, string | number>

export type Translate = (text: string, vars?: Vars) => string

function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match))
}

export function translate(lang: Lang, text: string, vars?: Vars): string {
  const template = lang === 'am' ? text : (dictionaries[lang][text] ?? text)
  return interpolate(template, vars)
}

function isLang(value: unknown): value is Lang {
  return value === 'am' || value === 'en' || value === 'ti'
}

function storedLang(): Lang {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (isLang(value)) return value
  } catch {
    // Storage can be blocked; fall back to the default language.
  }
  return 'am'
}

interface I18nValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Translate
}

const I18nContext = createContext<I18nValue>({ lang: 'am', setLang: () => {}, t: (text, vars) => interpolate(text, vars) })

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(storedLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Not persisted, but the choice still applies for this visit.
    }
  }, [])

  const value = useMemo<I18nValue>(
    () => ({ lang, setLang, t: (text, vars) => translate(lang, text, vars) }),
    [lang, setLang],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  return useContext(I18nContext)
}
