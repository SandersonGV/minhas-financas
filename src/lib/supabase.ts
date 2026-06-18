import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Faltam as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Debug: log session on load
supabase.auth.getSession().then(({ data: { session } }) => {
  console.log('[supabase] session loaded:', !!session)
  if (session) {
    console.log('[supabase] user:', session.user.email)
    console.log('[supabase] token expires:', session.expires_at)
    // Test if JWT is reaching the DB
    supabase.rpc('debug_auth').then(({ data, error }) => {
      console.log('[supabase] debug_auth:', JSON.stringify(data), error ? error.message : '')
    })
  }
})
