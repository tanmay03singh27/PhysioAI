import { useCallback, useRef, useState } from 'react'

const COOLDOWN_MS = 4000

/** Browser speech-synthesis voice feedback with debouncing so it never becomes annoying/repetitive. */
export function useSpeech() {
  const [enabled, setEnabled] = useState(true)
  const lastSpokenAt = useRef(0)
  const lastMessage = useRef<string>('')

  const speak = useCallback(
    (message: string) => {
      if (!enabled) return
      if (typeof window === 'undefined' || !window.speechSynthesis) return
      const now = Date.now()
      if (message === lastMessage.current && now - lastSpokenAt.current < COOLDOWN_MS) return
      if (now - lastSpokenAt.current < 1200) return // global minimum gap
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(message)
      utterance.rate = 1.05
      utterance.pitch = 1
      window.speechSynthesis.speak(utterance)
      lastSpokenAt.current = now
      lastMessage.current = message
    },
    [enabled],
  )

  return { enabled, setEnabled, speak }
}
