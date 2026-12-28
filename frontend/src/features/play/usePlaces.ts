import { useState } from 'react'
import { useSceneDraft } from '@/api/assistant'
import { explain } from '@/api/client'
import type { Id, Mood, Scene, SceneDraft } from '@/api/contract'
import { useAddScene } from '@/api/script'
import { useToast } from '@/ui'

const emptyPlace = (name: string, mood: Mood): SceneDraft => ({
  name, place: '', mood, atmosphere: null, readAloud: [''], lookCloser: [], notes: [], people: [], secrets: [], moments: [], fight: null,
})

/** Places nobody prepared. `onReady` is told where the GM was when they asked. */
export const usePlaces = (sessionId: Id, onReady: (scene: Scene, askedIn: Id | null) => void) => {
  const draft = useSceneDraft()
  const addScene = useAddScene(sessionId)
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')

  const add = async (scene: SceneDraft, askedIn: Id | null) => {
    try {
      onReady(await addScene.mutateAsync(scene), askedIn)
      setTyped('')
    } catch (error) {
      toast(`${scene.name} was not added. ${explain(error)}`)
    }
  }

  const write = async (brief: string, askedIn: Id | null) => {
    setOpen(false)
    const scene = await draft.ask({ sessionId, brief })
    if (scene) await add(scene, askedIn)
  }

  return {
    draft, open, setOpen, typed, setTyped, write,
    addEmpty: (name: string, mood: Mood, askedIn: Id | null) => {
      setOpen(false)
      return add(emptyPlace(name, mood), askedIn)
    },
  }
}
