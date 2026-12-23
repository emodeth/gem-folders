import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react"
import { v4 as uuidv4 } from "uuid"

import { pullPrompts, pushPrompts, shouldPullFromCloud } from "../lib/cloudStorage"
import {
  getPrompts,
  notifyPromptsChanged,
  onPromptsStorageChanged,
  PROMPTS_CHANGED_EVENT,
  savePrompts,
  savePromptsLocal
} from "../lib/promptStorage"
import {
  addPrompt,
  removePrompt,
  sanitizePrompts,
  updatePrompt,
  type PromptInput,
  type SavedPrompt
} from "../lib/prompts"
import { useAuth } from "./AuthContext"

interface PromptContextType {
  prompts: SavedPrompt[]
  isLoading: boolean
  /** Input must already be normalized (see normalizePromptInput). */
  createPrompt: (input: PromptInput) => Promise<SavedPrompt>
  editPrompt: (id: string, input: PromptInput) => Promise<void>
  deletePrompt: (id: string) => Promise<void>
}

export const PromptContext = createContext<PromptContextType | undefined>(undefined)

export const PromptProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [prompts, setPrompts] = useState<SavedPrompt[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const promptsRef = useRef<SavedPrompt[]>([])
  const { user } = useAuth()

  const apply = useCallback((next: SavedPrompt[]) => {
    promptsRef.current = next
    setPrompts(next)
  }, [])

  // Keep every provider on the page (and other tabs) in step.
  useEffect(() => {
    const handleChanged = (event: Event) => {
      const detail = (event as CustomEvent).detail
      apply(sanitizePrompts(detail?.prompts))
    }
    globalThis.addEventListener(PROMPTS_CHANGED_EVENT, handleChanged)
    const stopStorage = onPromptsStorageChanged(apply)
    return () => {
      globalThis.removeEventListener(PROMPTS_CHANGED_EVENT, handleChanged)
      stopStorage()
    }
  }, [apply])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        if (user?.id && shouldPullFromCloud("prompts", user.id)) {
          const result = await pullPrompts(user.id)
          if (cancelled) return
          if (result.status === "data") {
            const cloud = sanitizePrompts(result.data)
            await savePromptsLocal(cloud)
            apply(cloud)
            return
          }
          const local = await getPrompts()
          const needsPush =
            (result.status === "missing" && local.length > 0) ||
            (result.status === "unchanged" && result.dirty)
          if (needsPush) void pushPrompts(user.id, local)
          if (!cancelled) apply(local)
          return
        }
        const local = await getPrompts()
        if (!cancelled) apply(local)
      } catch {
        // Cloud sync is optional (the table may not exist yet): use local data.
        const local = await getPrompts()
        if (!cancelled) apply(local)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [user?.id, apply])

  const persist = useCallback(
    async (next: SavedPrompt[]) => {
      apply(next)
      await savePrompts(next)
      notifyPromptsChanged(next)
    },
    [apply]
  )

  const createPrompt = useCallback(
    async (input: PromptInput) => {
      const next = addPrompt(promptsRef.current, input, uuidv4())
      await persist(next)
      return next[0]
    },
    [persist]
  )

  const editPrompt = useCallback(
    async (id: string, input: PromptInput) => {
      await persist(updatePrompt(promptsRef.current, id, input))
    },
    [persist]
  )

  const deletePrompt = useCallback(
    async (id: string) => {
      await persist(removePrompt(promptsRef.current, id))
    },
    [persist]
  )

  const value = useMemo(
    () => ({ prompts, isLoading, createPrompt, editPrompt, deletePrompt }),
    [prompts, isLoading, createPrompt, editPrompt, deletePrompt]
  )

  return <PromptContext.Provider value={value}>{children}</PromptContext.Provider>
}

export const usePrompts = () => {
  const context = useContext(PromptContext)
  if (context === undefined) {
    throw new Error("usePrompts must be used within a PromptProvider")
  }
  return context
}

/** For shared code (e.g. tier limits) that may render without a PromptProvider. */
export const usePromptsOptional = () => useContext(PromptContext)
