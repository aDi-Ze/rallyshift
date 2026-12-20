import { createServer } from 'vite'
import { signal } from './signal.mjs'
import { createCA, createCert } from 'mkcert'
import { networkInterfaces } from 'node:os'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const ips = Object.entries(networkInterfaces())
  .filter(([name]) => !/warp|virtual|vpn|docker|wsl|vEthernet/i.test(name))
  .flatMap(([, list]) => list.filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address))
const lan = process.env.LAN_IP || ips[0] || 'localhost'
mkdirSync('.certs', { recursive: true })
const caFile = '.certs/ca.json'
if (!existsSync(caFile)) {
  const ca = await createCA({
    organization: 'Rallyshift local development',
    countryCode: 'IN',
    state: 'Local',
    locality: 'LAN',
    validity: 365,
  })
  writeFileSync(caFile, JSON.stringify(ca), { mode: 0o600 })
  writeFileSync('.certs/rootCA.crt', ca.cert)
}
const ca = JSON.parse(readFileSync(caFile, 'utf8'))
const { key, cert } = await createCert({
  ca,
  domains: [...new Set(['localhost', '127.0.0.1', lan, ...ips])],
  validity: 90,
})
const vite = await createServer({
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    https: { key, cert },
    fs: { deny: ['**/.certs/**', '**/.env*', '**/*.pem', '**/.git/**'] },
  },
  define: { 'import.meta.env.VITE_LAN': JSON.stringify(lan) },
})
signal(vite.httpServer)
await vite.listen()
vite.printUrls()
