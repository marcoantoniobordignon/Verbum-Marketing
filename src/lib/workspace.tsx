// Contexto compartilhado do workspace de estrategia (avatar, nicho, oferta,
// SWOT, KPIs). Carrega uma vez e expoe salvamento por secao com feedback.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import type { Workspace, WorkspaceSection } from '../types'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface WorkspaceCtx {
  workspace: Workspace | null
  loading: boolean
  error: string | null
  reload: () => void
  saveStatus: SaveStatus
  // Salva uma secao e atualiza o estado local. Retorna sucesso.
  save: <K extends WorkspaceSection>(section: K, value: Workspace[K]) => Promise<boolean>
}

const Ctx = createContext<WorkspaceCtx | null>(null)

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api
      .getWorkspace()
      .then(setWorkspace)
      .catch((e) => setError(e.message ?? String(e)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => load(), [load])

  const save = useCallback<WorkspaceCtx['save']>(async (section, value) => {
    setSaveStatus('saving')
    try {
      const updated = await api.saveSection(section, value)
      setWorkspace(updated)
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
      return true
    } catch {
      setSaveStatus('error')
      setTimeout(() => setSaveStatus('idle'), 3000)
      return false
    }
  }, [])

  return (
    <Ctx.Provider value={{ workspace, loading, error, reload: load, saveStatus, save }}>
      {children}
    </Ctx.Provider>
  )
}

export function useWorkspace(): WorkspaceCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useWorkspace precisa estar dentro de <WorkspaceProvider>')
  return ctx
}
