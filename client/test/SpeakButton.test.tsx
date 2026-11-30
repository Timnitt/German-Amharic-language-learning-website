import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SpeakButton from '../src/components/SpeakButton'

class FakeUtterance {
  lang = ''
  rate = 1
  voice: unknown = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(public text: string) {}
}

const synth = {
  speak: vi.fn<(u: FakeUtterance) => void>(),
  cancel: vi.fn(),
  getVoices: vi.fn(() => [{ lang: 'en-US' }, { lang: 'de-AT' }, { lang: 'de-DE' }] as unknown[]),
}

beforeEach(() => {
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true })
  synth.speak.mockClear()
  synth.cancel.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(window, 'speechSynthesis')
})

describe('SpeakButton', () => {
  it('speaks the German text with a de-DE voice at a slower rate', async () => {
    render(<SpeakButton text="Haus" />)
    await userEvent.click(screen.getByRole('button', { name: /Haus/ }))

    expect(synth.speak).toHaveBeenCalledTimes(1)
    const utterance = synth.speak.mock.calls[0][0]
    expect(utterance.text).toBe('Haus')
    expect(utterance.lang).toBe('de-DE')
    expect(utterance.rate).toBeLessThan(1)
    expect(utterance.voice).toEqual({ lang: 'de-DE' })
  })

  it('cancels speech already in progress before starting', async () => {
    render(<SpeakButton text="Haus" />)
    await userEvent.click(screen.getByRole('button'))
    expect(synth.cancel).toHaveBeenCalled()
  })

  it('shows a pressed state while speaking and resets when speech ends', async () => {
    render(<SpeakButton text="Haus" />)
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'true')

    const utterance = synth.speak.mock.calls[0][0]
    await vi.waitFor(() => {
      utterance.onend?.()
      expect(button).toHaveAttribute('aria-pressed', 'false')
    })
  })

  it('stops speaking when unmounted', () => {
    const { unmount } = render(<SpeakButton text="Haus" />)
    synth.cancel.mockClear()
    unmount()
    expect(synth.cancel).toHaveBeenCalled()
  })

  it('renders nothing when the browser has no speech synthesis', () => {
    Reflect.deleteProperty(window, 'speechSynthesis')
    const { container } = render(<SpeakButton text="Haus" />)
    expect(container).toBeEmptyDOMElement()
  })
})
