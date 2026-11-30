// Edge Function: sends FCM (HTTP v1) pushes. Secrets live only in Supabase secrets.
// Trigger: DB webhook on insert into `notifications`, or pg_cron for maintenance due checks.
// Deploy: supabase functions deploy send-push && supabase secrets set FCM_SERVICE_ACCOUNT_JSON="$(cat sa.json)"
import { createClient } from 'npm:@supabase/supabase-js@2'
import { importPKCS8, SignJWT } from 'npm:jose@5'
const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT_JSON') ?? '{}')
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
async function fcmToken() {
  const key = await importPKCS8(sa.private_key, 'RS256'), now = Math.floor(Date.now() / 1000)
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' }).setProtectedHeader({ alg: 'RS256' })
    .setIssuer(sa.client_email).setSubject(sa.client_email).setAudience('https://oauth2.googleapis.com/token').setIssuedAt(now).setExpirationTime(now + 3600).sign(key)
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) })
  return (await r.json()).access_token as string
}
Deno.serve(async req => {
  if (!sa.private_key) return new Response('FCM not configured', { status: 503 })
  const { record: n } = await req.json() // notifications row
  const { data: pref } = await db.from('notification_prefs').select('push_enabled').eq('user_id', n.user_id).eq('category', n.category).maybeSingle()
  if (pref && !pref.push_enabled) return new Response('muted')
  const { data: toks } = await db.from('device_tokens').select('token').eq('user_id', n.user_id)
  const at = await fcmToken()
  await Promise.all((toks ?? []).map(async ({ token }) => {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, { method: 'POST', headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token, notification: { title: n.title, body: n.body }, data: { category: n.category } } }) })
    if (r.status === 404) await db.from('device_tokens').delete().eq('token', token) // stale token
  }))
  return new Response('ok')
})
