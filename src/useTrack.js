import { useState } from 'react'
import { pickTrack, tracksOf } from './exams'

// Which exam a student with more than one is looking at. Remembered on this device, so Home, Practice, Mocks and Mistakes agree.
const KEY = 'prep-exam'

const remembered = () => {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function useTrack(user) {
  const [wanted, setWanted] = useState(remembered)
  const choose = (track) => {
    setWanted(track)
    try {
      window.localStorage.setItem(KEY, track)
    } catch {
      // storage is blocked: the choice lasts until the page is left
    }
  }
  return [pickTrack(user, wanted), tracksOf(user), choose]
}
