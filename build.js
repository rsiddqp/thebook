import { mkdirSync, cpSync, existsSync, writeFileSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile('.env')
mkdirSync("dist", { recursive: true })
cpSync('index.html', 'dist/index.html')
cpSync('web', 'dist/web', { recursive: true })
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env
writeFileSync('dist/web/config.js', 'export default ' + JSON.stringify({ url, key }))
