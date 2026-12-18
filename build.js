import { cpSync, existsSync, writeFileSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile('.env')
cpSync('web', 'dist', { recursive: true })
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env
writeFileSync('dist/config.js', 'export default ' + JSON.stringify({ url, key }))
