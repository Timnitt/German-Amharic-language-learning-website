/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import en from '../src/locales/en'
import ti from '../src/locales/ti'
import { LanguageProvider, translate, useI18n } from '../src/i18n'
import LanguageSwitcher from '../src/components/LanguageSwitcher'

// Every source file as raw text, read with fs (importing them through Vite would distort coverage).
function readSources(dir: string): Record<string, string> {
  const files: Record<string, string> = {}
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) Object.assign(files, readSources(full))
    else if (/\.tsx?$/.test(entry.name)) files[full.split('\\').join('/')] = readFileSync(full, 'utf8')
  }
  return files
}

const sources = readSources(join(__dirname, '..', 'src'))

const GEEZ = '\\u1200-\\u137f'

/** Amharic string literals in the UI source: each one is a translation key. */
function sourceKeys(): Set<string> {
  const keys = new Set<string>()
  const single = new RegExp(`'([^'\\n]*[${GEEZ}][^'\\n]*)'`, 'g')
  const double = new RegExp(`"([^"\\n{}=]*[${GEEZ}][^"\\n{}=]*)"`, 'g')
  for (const [path, text] of Object.entries(sources)) {
    if (path.includes('/locales/') || path.endsWith('/i18n.tsx')) continue
    for (const re of [single, double]) {
      for (const match of text.matchAll(re)) keys.add(match[1])
    }
  }
  return keys
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

function Probe() {
  const { lang, t } = useI18n()
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="greeting">{t('ሰላም {name}! 👋', { name: 'Sara' })}</span>
      <span data-testid="unknown">{t('ይህ ትርጉም የለውም')}</span>
    </div>
  )
}

function renderWithSwitcher() {
  return render(
    <LanguageProvider>
      <LanguageSwitcher />
      <Probe />
    </LanguageProvider>,
  )
}

beforeEach(() => {
  document.documentElement.lang = ''
})

afterEach(() => {
  document.documentElement.lang = ''
})

describe('translation dictionaries', () => {
  const keys = sourceKeys()
  const dictionaries = [
    ['English', en],
    ['Tigrigna', ti],
  ] as const

  it('finds the UI strings in the source', () => {
    expect(keys.size).toBeGreaterThan(150)
    expect(keys).toContain('ግባ')
  })

  it.each(dictionaries)('%s has a translation for every string used in the UI', (_name, dict) => {
    const missing = [...keys].filter((key) => !(key in dict))
    expect(missing).toEqual([])
  })

  it.each(dictionaries)('%s has no entries the UI no longer uses', (_name, dict) => {
    const unused = Object.keys(dict).filter((key) => !keys.has(key))
    expect(unused).toEqual([])
  })

  it.each(dictionaries)('%s keeps the same placeholders as the source and has no empty translation', (_name, dict) => {
    for (const [key, value] of Object.entries(dict)) {
      expect(value.trim(), key).not.toBe('')
      expect(placeholders(value), key).toEqual(placeholders(key))
    }
  })

  it('English contains no Ethiopic script, so it is actually translated', () => {
    const untranslated = Object.entries(en).filter(([, value]) => new RegExp(`[${GEEZ}]`).test(value))
    expect(untranslated.map(([key]) => key)).toEqual([])
  })
})

describe('translate', () => {
  it('returns the Amharic text unchanged and fills placeholders', () => {
    expect(translate('am', 'ካርድ {n} / {total}', { n: 2, total: 10 })).toBe('ካርድ 2 / 10')
  })

  it('looks the text up for English and Tigrigna', () => {
    expect(translate('en', 'ግባ')).toBe('Log in')
    expect(translate('ti', 'ግባ')).toBe('እቶ')
    expect(translate('en', 'ካርድ {n} / {total}', { n: 2, total: 10 })).toBe('Card 2 / 10')
  })

  it('falls back to the source text for unknown strings and leaves unknown placeholders alone', () => {
    expect(translate('en', 'ይህ ትርጉም የለውም')).toBe('ይህ ትርጉም የለውም')
    expect(translate('en', 'ካርድ {n} / {total}', { n: 1 })).toBe('Card 1 / {total}')
  })

  it('passes server messages and other non-Amharic text through', () => {
    expect(translate('ti', 'Too many requests. Please slow down.')).toBe('Too many requests. Please slow down.')
  })
})

describe('LanguageProvider and LanguageSwitcher', () => {
  it('starts in Amharic and offers all three languages in their own script', () => {
    renderWithSwitcher()
    expect(screen.getByTestId('lang')).toHaveTextContent('am')
    expect(screen.getByTestId('greeting')).toHaveTextContent('ሰላም Sara! 👋')
    const options = [...screen.getByRole('combobox').querySelectorAll('option')]
    expect(options.map((o) => [o.value, o.textContent])).toEqual([
      ['am', 'አማርኛ'],
      ['ti', 'ትግርኛ'],
      ['en', 'English'],
    ])
    expect(document.documentElement.lang).toBe('am')
  })

  it('switches the whole UI and the html lang attribute, and remembers the choice', async () => {
    renderWithSwitcher()
    await userEvent.selectOptions(screen.getByRole('combobox'), 'en')

    expect(screen.getByTestId('lang')).toHaveTextContent('en')
    expect(screen.getByTestId('greeting')).toHaveTextContent('Hello Sara! 👋')
    expect(screen.getByRole('combobox', { name: 'Interface language' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(localStorage.getItem('lang')).toBe('en')

    await userEvent.selectOptions(screen.getByRole('combobox'), 'ti')
    expect(screen.getByRole('combobox', { name: 'ናይ ድረገጽ ቋንቋ' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('ti')
    expect(localStorage.getItem('lang')).toBe('ti')
  })

  it('restores the saved language on the next visit', () => {
    localStorage.setItem('lang', 'ti')
    renderWithSwitcher()
    expect(screen.getByTestId('lang')).toHaveTextContent('ti')
    expect(document.documentElement.lang).toBe('ti')
  })

  it('ignores an invalid saved language', () => {
    localStorage.setItem('lang', 'fr')
    renderWithSwitcher()
    expect(screen.getByTestId('lang')).toHaveTextContent('am')
  })

  it('keeps working when storage is unavailable', async () => {
    const getItem = Storage.prototype.getItem
    const setItem = Storage.prototype.setItem
    Storage.prototype.getItem = () => {
      throw new Error('blocked')
    }
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      renderWithSwitcher()
      expect(screen.getByTestId('lang')).toHaveTextContent('am')
      await act(async () => {
        await userEvent.selectOptions(screen.getByRole('combobox'), 'en')
      })
      expect(screen.getByTestId('lang')).toHaveTextContent('en')
    } finally {
      Storage.prototype.getItem = getItem
      Storage.prototype.setItem = setItem
    }
  })
})
