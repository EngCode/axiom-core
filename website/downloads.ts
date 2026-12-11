/**======> Reference By Comment <======
 * ===> 01 - Release Assets
 * ===> 02 - Installer Links
 */

const repository = 'EngCode/axiom-core'
const assetPrefix = `https://github.com/${repository}/releases/download/`
const installers = {
  windows: /_x64-setup\.exe$/i,
  'windows-msi': /_x64(?:_[a-z-]+)?\.msi$/i,
  'mac-arm': /_(?:aarch64|arm64)\.dmg$/i,
  'mac-intel': /_x64\.dmg$/i,
  linux: /_(?:amd64|x86_64)\.deb$/i,
} as const

type ReleaseAsset = { name: string; browser_download_url: string }

function assetUrl(assets: ReleaseAsset[], filename: RegExp, releasePath: string) {
  return assets.find(({ name, browser_download_url }) =>
    filename.test(name) && browser_download_url === releasePath + encodeURIComponent(name),
  )?.browser_download_url
}

//=====> Installer Links <=====//

async function loadLatestInstallers() {
  const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`)
  if (!response.ok) return

  const release = await response.json() as { tag_name?: string; assets?: ReleaseAsset[] }
  if (!release.tag_name || !Array.isArray(release.assets)) return
  const releasePath = assetPrefix + encodeURIComponent(release.tag_name) + '/'

  for (const [platform, name] of Object.entries(installers)) {
    const link = document.querySelector<HTMLAnchorElement>(`[data-installer="${platform}"]`)
    const url = assetUrl(release.assets, name, releasePath)
    if (link && url) link.href = url
  }
}

// The HTML links already point to a verified release if GitHub's API is unavailable.
void loadLatestInstallers().catch(() => {})
