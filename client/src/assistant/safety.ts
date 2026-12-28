/**
 * Red-flag check that runs before anything else, with or without an AI model.
 * It is plain pattern matching so the reply is guaranteed, not up to a model.
 * It prefers false alarms: "I have no numbness" also gets the warning.
 *
 * A copy of server/src/assistant/safety.ts for demo mode; a test keeps them equal.
 */
const SEVERE = '(severe|sharp|intense|extreme|excruciating|unbearable|agonizing|agonising|terrible|horrible|awful|worst|sudden|stabbing|crushing|really bad|very bad|so much|a lot of)'
const PAIN = '(pains?|painful|hurts?|hurting|aches?|aching)'

const RED_FLAGS: RegExp[] = [
  new RegExp(`\\b${SEVERE}\\b.{0,40}\\b${PAIN}\\b`),
  new RegExp(`\\b${PAIN}\\b.{0,40}\\b${SEVERE}\\b`),
  /\bhurts? (so|too|very|really) (much|bad|badly)\b/,
  /\bpain\b.{0,20}\b([89]|10)( ?\/ ?10| out of (10|ten))/,
  /\b(numb|numbness|tingling|pins and needles)\b/,
  /\b(can ?not|can'?t|cannot|unable to|lost).{0,20}\b(feel|move|feeling|sensation|stand|walk|breathe)\b/,
  /\b(sudden(ly)?|severe|new)\b.{0,30}\b(weak|weakness|weaker)\b/,
  /\b(weak|weakness)\b.{0,30}\b(sudden(ly)?|severe)\b/,
  /\b(gave|giving|gives) (way|out)\b/,
  /\b(chest|heart) (pain|pains|tightness|hurts)\b/,
  /\bparaly[sz]ed\b|\bparalysis\b/,
  /\b(bladder|bowel)\b/,
  /\b(faint|fainted|fainting|passed out|blacked out)\b/,
  /\b(heard|felt|feel|hear) a (loud )?(pop|snap|crack)\b/,
]

export const SEEK_CARE_REPLY =
  'Stop exercising now and seek medical care. Severe pain, numbness or sudden weakness can be signs of something ' +
  'that needs to be checked in person, and an app cannot assess it. If the symptoms are sudden, getting worse, or ' +
  'include chest pain, trouble breathing, or loss of bladder or bowel control, call your local emergency number. ' +
  'Do not continue the exercises until a healthcare professional says it is safe.'

export function hasRedFlag(message: string): boolean {
  const text = message.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ')
  return RED_FLAGS.some((pattern) => pattern.test(text))
}
