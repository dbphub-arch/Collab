import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { CompanySettings } from './types'
import { useAuth } from '../context/AuthContext'

export function useCompanySettings() {
  const { user } = useAuth()
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('company_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!error && !data) {
      const { data: created } = await supabase
        .from('company_settings')
        .insert({ user_id: user.id })
        .select('*')
        .single()
      setSettings(created as CompanySettings)
    } else {
      setSettings(data as CompanySettings | null)
    }
    setLoading(false)
  }, [user])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { settings, loading, refresh }
}
