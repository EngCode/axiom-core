/**======> Reference By Comment <======
 * ===> 01 - Pilot and Company Service Configuration
 */

import { resolve } from 'node:path'

//=====> Pilot and Company Service Configuration <=====//

export function teamDeployment(root, env = process.env) {
  const port = Number(env.AXIOM_TEAM_PORT ?? 47616)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid Team service port')
  const publicAddress = env.AXIOM_TEAM_PUBLIC_ORIGIN
  const production = !!publicAddress
  const desktopOrigins = ['http://tauri.localhost', 'https://tauri.localhost', 'tauri://localhost']
  if (!production) {
    return {
      production, port, dataDir: resolve(env.AXIOM_TEAM_DATA_DIR ?? resolve(root, '.axiom-data/team-pilot')),
      publicOrigin: 'http://127.0.0.1:' + port,
      origins: new Set(['http://127.0.0.1:' + port, 'http://localhost:' + port,
        'http://127.0.0.1:5273', 'http://localhost:5273', ...desktopOrigins]),
      hosts: new Set(['127.0.0.1:' + port, 'localhost:' + port]),
    }
  }

  const url = new URL(publicAddress)
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
    throw new Error('AXIOM_TEAM_PUBLIC_ORIGIN must be an HTTPS origin')
  }
  if (!env.AXIOM_TEAM_DATA_DIR) throw new Error('Set AXIOM_TEAM_DATA_DIR for company deployment')
  const dataDir = resolve(env.AXIOM_TEAM_DATA_DIR)
  if (dataDir === resolve(root, '.axiom-data/team-pilot')) throw new Error('Use a separate company data directory')
  return { production, port, dataDir, publicOrigin: url.origin,
    origins: new Set([url.origin, ...desktopOrigins]), hosts: new Set([url.host]) }
}
