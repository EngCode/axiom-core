/**======> Reference By Comment <======
 * ===> 01 - Imports & Constants
 * ===> 02 - Appearance Section
 * ===> 03 - Profile Section
 * ===> 04 - Data Section
 * ===> 05 - Settings Page
 */

//=====> Imports & Constants <=====//

import { useEffect, useState, type FormEvent } from 'react'
import {
  BookOpen,
  Check,
  Copy,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  Settings2,
  Upload,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
} from '@/components/ui'
import { exportWorkspaceBackup, importWorkspaceBackup, restartApp } from '@/lib/personal/backup'
import { DEFAULT_IDENTITY } from '@/lib/identity'
import { getLocalApiStatus, saveLocalApiConfig, type LocalApiStatus } from '@/lib/personal/local-api'
import { useApp } from '@/lib/store'
import { isTauri } from '@/lib/tauri'
import type { Identity } from '@/lib/types'
import {
  checkForUpdate,
  getAppVersion,
  installAvailableUpdate,
  relaunchApp,
  type AvailableUpdate,
  type UpdateProgress,
} from '@/lib/updates'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/sdk-controls'


//=====> Settings Page <=====//

export default function UserPage() {
  //===> Read State & Actions <===//
  const { state, updateIdentity, resetData } = useApp()
  const [api, setApi] = useState<LocalApiStatus | null>(null)
  const [apiPort, setApiPort] = useState('47615')
  const [apiToken, setApiToken] = useState('')
  const [apiEnabled, setApiEnabled] = useState(true)
  const [apiBusy, setApiBusy] = useState(false)
  const [apiNote, setApiNote] = useState<string | null>(null)
  const [copiedToken, setCopiedToken] = useState(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const [backupNote, setBackupNote] = useState<string | null>(null)
  const [pendingRestart, setPendingRestart] = useState(false)
  const [version, setVersion] = useState<string | null>(null)
  const [update, setUpdate] = useState<AvailableUpdate | null>(null)
  const [updateBusy, setUpdateBusy] = useState(false)
  const [updateNote, setUpdateNote] = useState<string | null>(null)
  const [updateProgress, setUpdateProgress] = useState<UpdateProgress | null>(null)

  //===> Define Profile Draft <===//
  const [draft, setDraft] = useState<Identity>(state.identity)
  useEffect(() => {
    void getLocalApiStatus().then((status) => {
      if (!status) return
      setApi(status)
      setApiPort(String(status.port))
      setApiToken(status.token)
      setApiEnabled(status.enabled)
    })
  }, [])
  useEffect(() => {
    setDraft(state.identity)
  }, [state.identity])
  useEffect(() => {
    void getAppVersion().then(setVersion)
  }, [])

  //===> Derive Display Values <===//
  const updatePercent =
    updateProgress && updateProgress.total > 0
      ? Math.min(100, Math.round((updateProgress.downloaded / updateProgress.total) * 100))
      : null

  //===> Save Identity <===//
  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    updateIdentity(draft)
  }

  //===> Reset Demo Data <===//
  function handleResetData() {
    //===> Guard Clause: Confirm Intent <===//
    if (!window.confirm('Reset the workspace to the demo data? Every change, including identity and appearance, is lost.')) {
      return
    }
    resetData()
  }

  //===> Backup Actions <===//
  async function handleExportBackup() {
    setBackupBusy(true)
    setBackupNote(null)
    try {
      const path = await exportWorkspaceBackup()
      if (path) setBackupNote(`Backup written to ${path}`)
    } catch (error) {
      setBackupNote(error instanceof Error ? error.message : String(error))
    } finally {
      setBackupBusy(false)
    }
  }

  async function handleImportBackup() {
    if (
      !window.confirm(
        'Restore a backup? The current workspace is copied aside before the restore is applied.',
      )
    ) {
      return
    }
    setBackupBusy(true)
    setBackupNote(null)
    try {
      const path = await importWorkspaceBackup()
      if (path) {
        setPendingRestart(true)
        setBackupNote(
          'Backup staged. Restart Axiom Core to load it; the current database was preserved as a pre-import copy.',
        )
      }
    } catch (error) {
      setBackupNote(error instanceof Error ? error.message : String(error))
    } finally {
      setBackupBusy(false)
    }
  }
  //===> Update Actions <===//
  async function handleCheckUpdate() {
    setUpdateBusy(true)
    setUpdateNote(null)
    setUpdate(null)
    setUpdateProgress(null)
    try {
      const next = await checkForUpdate()
      if (next) {
        setUpdate(next)
        setUpdateNote(`Version ${next.version} is available.`)
      } else {
        setUpdateNote('Axiom Core is up to date.')
      }
    } catch (error) {
      setUpdateNote(error instanceof Error ? error.message : String(error))
    } finally {
      setUpdateBusy(false)
    }
  }

  async function handleInstallUpdate() {
    if (!update) return
    setUpdateBusy(true)
    setUpdateNote('Downloading and verifying the signed installer…')
    try {
      await installAvailableUpdate(setUpdateProgress)
      setUpdateNote('Installed. Restarting Axiom Core to finish the update…')
      await relaunchApp()
    } catch (error) {
      setUpdateNote(error instanceof Error ? error.message : String(error))
      setUpdateBusy(false)
    }
  }

  //===> Local API Actions <===//
  async function handleSaveApi() {
    setApiBusy(true)
    setApiNote(null)
    try {
      const status = await saveLocalApiConfig({
        enabled: apiEnabled,
        port: Number(apiPort),
        token: apiToken.trim(),
      })
      setApi(status)
      setApiPort(String(status.port))
      setApiToken(status.token)
      setApiNote('Saved. Restart Axiom Core to apply port or token changes to the local server.')
    } catch (error) {
      setApiNote(error instanceof Error ? error.message : String(error))
    } finally {
      setApiBusy(false)
    }
  }

  function copyApiToken() {
    void navigator.clipboard?.writeText(apiToken)
    setCopiedToken(true)
    window.setTimeout(() => setCopiedToken(false), 1500)
  }
  //===> Render Page <===//
  return (
    <div className="animate-fade-in space-y-4">
      <PageHeader
        eyebrow="Personal"
        title="User"
        description="Your profile and local workspace settings."
      />

      <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <h2 className="text-[13px] font-semibold">Appearance</h2>
          <p className="mt-0.5 text-[11px] text-fg-muted">Themes and workspace backgrounds</p>
        </div>
        <Link to="/appearance" className="rounded-control border border-line bg-surface-2 px-3 py-2 text-[12px] text-fg hover:bg-surface-3">
          Open appearance
        </Link>
      </Card>

      {/*=====> Profile Section <=====*/}
      <Card>
        <CardHeader title="Profile" hint={`${draft.ownerName || 'you'} · ${draft.workspaceName || 'workspace'}`} />
        <form onSubmit={handleProfileSubmit}>
          <div className="space-y-3 px-4 pb-4">
            <Field label="App name">
              <Input
                value={draft.appName}
                onChange={(event) => setDraft({ ...draft, appName: event.target.value })}
                placeholder={DEFAULT_IDENTITY.appName}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Workspace name">
                <Input
                  value={draft.workspaceName}
                  onChange={(event) => setDraft({ ...draft, workspaceName: event.target.value })}
                  placeholder={DEFAULT_IDENTITY.workspaceName}
                />
              </Field>
              <Field label="Your name">
                <Input
                  value={draft.ownerName}
                  onChange={(event) => setDraft({ ...draft, ownerName: event.target.value })}
                  placeholder={DEFAULT_IDENTITY.ownerName}
                />
              </Field>
            </div>
            <p className="text-[10.5px] text-fg-subtle">Empty fields fall back to the defaults.</p>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-2/40 px-4 py-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDraft(DEFAULT_IDENTITY)}
            >
              <RotateCcw className="size-3.5" />
              Reset fields
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Settings2 className="size-3.5" />
              Save profile
            </Button>
          </div>
        </form>
      </Card>

      {/*=====> Local API Section <=====*/}
      <Card>
        <CardHeader
          title="Local API"
          hint={api ? (api.running ? `127.0.0.1:${api.port}` : 'not running') : 'desktop only'}
        />
        <div className="space-y-3 px-4 pb-4">
          <p className="text-[12px] leading-5 text-fg-muted">
            Let an external AI client read the workspace and update tasks over localhost. The
            token is required on every request except the health check.
          </p>

          {api?.error ? (
            <p className="rounded-control border border-danger/30 bg-danger/5 px-3 py-2 text-[11px] text-danger">
              {api.error}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
            <Field label="Port">
              <Input
                type="number"
                min={1024}
                max={65535}
                value={apiPort}
                onChange={(event) => setApiPort(event.target.value)}
                disabled={!api}
              />
            </Field>
            <Field label="Token">
              <Input
                value={apiToken}
                onChange={(event) => setApiToken(event.target.value)}
                disabled={!api}
                className="font-mono text-[11px]"
              />
            </Field>
          </div>

          <label className="flex items-center gap-2 text-[11.5px] text-fg-muted">
            <Checkbox
              checked={apiEnabled}
              onCheckedChange={(isChecked) => setApiEnabled(isChecked)}
              disabled={!api}
              className="size-3.5 accent-[var(--accent)]"
            />
            Run the local API while Axiom Core is open
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="primary" onClick={() => void handleSaveApi()} disabled={!api || apiBusy}>
              {apiBusy ? 'Saving…' : 'Save API settings'}
            </Button>
            <Button size="sm" variant="secondary" onClick={copyApiToken} disabled={!apiToken}>
              {copiedToken ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copiedToken ? 'Copied' : 'Copy token'}
            </Button>
            <Link
              to="/docs?doc=resources/LOCAL-API"
              className="text-[11px] font-medium text-accent underline decoration-accent/30 underline-offset-2"
            >
              AI connection guide
            </Link>
          </div>

          {apiNote ? <p className="text-[10.5px] leading-4 text-fg-subtle">{apiNote}</p> : null}

          <p className="font-mono text-[10px] text-fg-subtle">
            http://127.0.0.1:{apiPort}/v1/snapshot · Authorization: Bearer {apiToken ? '••••' : 'token'}
          </p>
          <p className="text-[10px] leading-4 text-fg-subtle">
            If the port is busy, change it here and restart Axiom Core. The workspace data is never
            exposed beyond 127.0.0.1.
          </p>
        </div>
      </Card>
      {/*=====> Backup Section <=====*/}
      <Card>
        <CardHeader title="Backup & restore" hint="database · covers · attachments" />
        <div className="space-y-3 px-4 pb-4">
          <p className="text-[12px] leading-5 text-fg-muted">
            Export a folder containing the SQLite workspace, library, poster files and attachments.
            Import stages a validated backup, keeps a pre-import copy, then applies it on restart.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() => void handleExportBackup()}
              disabled={backupBusy}
            >
              <Download className="size-3.5" />
              Export backup
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleImportBackup()}
              disabled={backupBusy}
            >
              <Upload className="size-3.5" />
              Import backup
            </Button>
            {pendingRestart ? (
              <Button size="sm" variant="ghost" onClick={() => void restartApp()}>
                Restart now
              </Button>
            ) : null}
          </div>
          {backupNote ? (
            <p className="break-all text-[10.5px] leading-4 text-fg-subtle">{backupNote}</p>
          ) : null}
        </div>
      </Card>
      {/*=====> Updates Section <=====*/}
      <Card>
        <CardHeader title="Updates" hint={version ? `v${version}` : 'desktop only'} />
        <div className="space-y-3 px-4 pb-4">
          <p className="text-[12px] leading-5 text-fg-muted">
            Signed releases come from GitHub Releases and install over the current version. Notes,
            ratings, posters and the library index stay in place; no uninstall step is involved.
          </p>

          {!isTauri() ? (
            <p className="text-[11px] text-fg-subtle">
              Updates are available in the installed desktop app.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleCheckUpdate()}
                  disabled={updateBusy}
                >
                  <RefreshCw className={cn('size-3.5', updateBusy && !update && 'animate-spin')} />
                  {updateBusy && !update ? 'Checking…' : 'Check for updates'}
                </Button>
                {update ? (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => void handleInstallUpdate()}
                    disabled={updateBusy}
                  >
                    <Download className="size-3.5" />
                    {updateBusy ? 'Installing…' : `Install ${update.version}`}
                  </Button>
                ) : null}
              </div>

              {update?.body ? (
                <div className="rounded-control border border-line/60 bg-surface-2 px-3 py-2">
                  <p className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
                    Release notes
                  </p>
                  <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-line text-[11.5px] leading-5 text-fg-muted">
                    {update.body}
                  </p>
                </div>
              ) : null}

              {updateProgress ? (
                <div className="space-y-1">
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-accent transition-[width]"
                      style={{ width: `${updatePercent ?? 8}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-fg-subtle tabular-nums">
                    {updatePercent === null
                      ? 'Starting download…'
                      : `${updatePercent}% downloaded`}
                  </p>
                </div>
              ) : null}
            </>
          )}

          {updateNote ? (
            <p className="break-all text-[10.5px] leading-4 text-fg-subtle">{updateNote}</p>
          ) : null}
          <p className="text-[10px] leading-4 text-fg-subtle">
            Every update is verified with the release signing key before it runs. If the automatic
            install is blocked, download the MSI or setup from GitHub Releases.
          </p>
        </div>
      </Card>

      {/*=====> Data Section <=====*/}
      <Card>
        <CardHeader title="Local data" hint="SQLite · WAL" />
        <div className="flex flex-col gap-3 px-4 pb-4 text-[12.5px] leading-5 text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-start gap-1.5">
            <Database className="mt-0.5 size-3.5 shrink-0" />
            Stored on this machine. Media drives are never written to.
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="text-danger hover:bg-danger/10 hover:text-danger"
            onClick={handleResetData}
          >
            <RotateCcw className="size-3.5" />
            Reset demo data
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Help" hint="offline" />
        <div className="flex flex-col gap-2 px-4 pb-4 text-[12px] text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-start gap-2">
            <BookOpen className="mt-0.5 size-3.5 shrink-0" />
            Pages, features and specs ship with the app and read offline.
          </span>
          <Link
            to="/docs"
            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-accent underline decoration-accent/30 underline-offset-2"
          >
            Open documentation
          </Link>
        </div>
      </Card>
    </div>
  )
}
