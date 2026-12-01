import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { canSpeak, speak, stopSpeaking } from '../speech'

interface SpeakButtonProps {
  /** German text to read aloud. */
  text: string
  /** Accessible name (Amharic source string, translated for the active language). */
  label?: string
  className?: string
}

// Plays the German pronunciation of `text`. Renders nothing when the browser has no speech
// synthesis, so unsupported browsers don't show a dead button.
export default function SpeakButton({ text, label = 'አጠራሩን ያዳምጡ', className = '' }: SpeakButtonProps) {
  const { t } = useI18n()
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    setPlaying(false)
    return () => stopSpeaking()
  }, [text])

  if (!canSpeak()) return null

  return (
    <button
      type="button"
      aria-label={`${t(label)}: ${text}`}
      aria-pressed={playing}
      onClick={() => {
        setPlaying(true)
        speak(text, () => setPlaying(false))
      }}
      className={`inline-flex items-center justify-center rounded-full border-2 border-gray-300 dark:border-gray-700 px-3 py-1 text-sm font-bold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${className}`}
    >
      <span aria-hidden="true">{playing ? '🔊' : '🔈'}</span>
      <span className="ml-1.5">{t('አዳምጥ')}</span>
    </button>
  )
}
