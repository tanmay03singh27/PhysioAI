import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { answerFromCatalogue } from '../assistant/catalogueAnswers'
import * as clientSafety from '../assistant/safety'
import * as serverAnswers from '../../../server/src/assistant/catalogueAnswers'
import * as serverSafety from '../../../server/src/assistant/safety'
import { availableAreas, availableDifficulties, choosePlanExercises } from '../utils/catalogue'
import { EXERCISES } from './library'

const repoFile = (name: string) => readFileSync(path.resolve(__dirname, '../../..', name), 'utf-8')

describe('things that exist twice stay equal', () => {
  it('seed.sql matches the exercise library', () => {
    const seed = repoFile('database/seed.sql')
    const quote = (text: string) => `'${text.replace(/'/g, "''")}'`
    for (const e of EXERCISES) {
      expect(seed).toContain(`(${[e.id, e.name, e.bodyArea, e.difficulty].map(quote).join(', ')},`)
      expect(seed).toContain(`${quote(e.cameraPositioning)},\n   ${e.targetReps}, ${e.targetSets}, ${e.estimatedDurationMin})`)
      for (const text of [e.description, ...e.instructions]) expect(seed).toContain(quote(text))
    }
    expect(seed.match(/^ {2}\('/gm)).toHaveLength(EXERCISES.length)
  })

  it('the MediaPipe runtime URL matches the installed package', () => {
    const { version } = JSON.parse(repoFile('node_modules/@mediapipe/tasks-vision/package.json'))
    expect(repoFile('client/src/hooks/usePoseDetection.ts')).toContain(`tasks-vision@${version}/wasm`)
  })

  it('the demo assistant is the same as the server assistant', () => {
    const code = (text: string) => text.slice(text.indexOf('*/') + 2).replace(/\r\n/g, '\n')
    for (const file of ['safety', 'catalogueAnswers']) {
      expect(code(repoFile(`client/src/assistant/${file}.ts`))).toBe(code(repoFile(`server/src/assistant/${file}.ts`)))
    }
    expect(clientSafety.SEEK_CARE_REPLY).toBe(serverSafety.SEEK_CARE_REPLY)
    expect(answerFromCatalogue('squat', EXERCISES)).toBe(serverAnswers.answerFromCatalogue('squat', EXERCISES))
  })
})

describe('red flags', () => {
  it.each([
    'severe pain', 'My knee hurts so much', 'sharp pain when I bend', 'the pain is 9/10', 'my leg is numb', 'numbness in my hand',
    'sudden weakness in my arm', 'my arm is suddenly weak', 'I can’t feel my foot', "I can't move my leg", 'chest pain during squats',
    'my knee gave way', 'pins and needles', 'pain that is unbearable', 'I felt a pop in my shoulder',
  ])('stops for "%s"', (message) => expect(clientSafety.hasRedFlag(message)).toBe(true))

  it.each([
    'How do I do a squat?', 'How many reps?', 'Where should I put the camera?', 'my muscles are a bit tired', 'What does the form score mean?',
  ])('does not stop for "%s"', (message) => expect(clientSafety.hasRedFlag(message)).toBe(false))
})

describe('catalogue answers', () => {
  const ask = (message: string, previous: string[] = []) => answerFromCatalogue(message, EXERCISES, previous)
  it('explains, counts and positions', () => {
    expect(ask('How do I do a leg raise?')).toContain('1. Lie on your back')
    expect(ask('how many reps of arm curls')).toContain('3 sets of 12 reps')
    expect(ask('camera position for the shoulder raise')).toContain('profile view')
    expect(ask('what exercises are there for my hip?')).toContain('Straight Leg Raise')
  })
  it('uses the conversation for follow-up questions', () => {
    expect(ask('How many reps?', ['How do I do a squat?'])).toContain('Squat')
  })
  it('says what it can do when it does not understand', () => {
    expect(ask('tell me a joke')).toContain('I can answer questions about the exercises')
  })
})

describe('plan options', () => {
  it('offers only areas and difficulties that have exercises', () => {
    expect(availableAreas(EXERCISES)).toEqual(['Hip', 'Knee', 'Neck', 'Shoulder'])
    expect(availableDifficulties(EXERCISES, 'Knee')).toEqual(['Beginner', 'Intermediate'])
    expect(availableDifficulties(EXERCISES, 'Neck')).toEqual(['Beginner'])
    for (const area of availableAreas(EXERCISES)) {
      for (const difficulty of availableDifficulties(EXERCISES, area)) {
        expect(choosePlanExercises(EXERCISES, area, difficulty, 5).length).toBeGreaterThan(0)
      }
    }
  })
  it('fits the time available', () => {
    expect(choosePlanExercises(EXERCISES, 'Shoulder', 'Beginner', 5)).toHaveLength(1)
    expect(choosePlanExercises(EXERCISES, 'Shoulder', 'Beginner', 10)).toHaveLength(2)
  })
})
