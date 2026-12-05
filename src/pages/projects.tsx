/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Project Card
 * ===> 03 - Projects Page
 */

import { projectIssuesPath } from '@/lib/personal/issues-route'
import { useState } from 'react'
import { ArchiveRestore, ArrowUpRight, FolderKanban, FolderPlus, GripVertical, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import {
  Button,
  Card,
  EmptyState,
  IconButton,
  PageHeader,
} from '@/components/ui'
import { ContextMenu } from '@/components/context-menu'
import { DragOverlay } from '@/components/drag-overlay'
import { DeleteProjectDialog } from '@/components/projects/delete-project-dialog'
import { ProjectCard } from '@/components/projects/project-card'
import { ProjectDialog } from '@/components/projects/project-dialog'
import { projectMenu, type ProjectActions } from '@/lib/actions'
import { projectProgress } from '@/lib/derive'
import { PROJECT_COLORS, PROJECT_STATUS_META } from '@/lib/meta'
import { useApp } from '@/lib/store'
import { plainText } from '@/lib/rich-text'
import { usePointerSort, type PointerSortHandleProps } from '@/lib/use-pointer-sort'
import type { Project } from '@/lib/types'
import { useUI } from '@/lib/ui'
import { cn, formatDate } from '@/lib/utils'
import { ActionButton } from '@/components/sdk-controls'

export default function ProjectsPage() {
  const { state, updateProject, reorderProjects } = useApp()
  const { openIssueDialog } = useUI()
  const navigate = useNavigate()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Project | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null)
  const { draggingId, overId, pointer, handleProps } = usePointerSort({
    onReorder: (id, targetId) => reorderProjects(id, targetId),
    itemSelector: '[data-project-card]',
  })

  const active = state.projects.filter((project) => project.status !== 'done')
  const archived = state.projects.filter((project) => project.status === 'done')

  return (
    <div className="material-stack animate-fade-in">
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="A project groups the tasks and notes that share one outcome. Keep a handful active, archive the rest."
        actions={
          <Button variant="primary" onClick={() => setDialogOpen(true)}>
            <FolderPlus className="size-3.5" />
            New project
          </Button>
        }
      />

      {active.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderKanban className="size-4" />}
            title="No projects yet"
            description="Create one to group related tasks â€” or keep everything in your personal inbox."
            action={
              <Button size="sm" variant="primary" onClick={() => setDialogOpen(true)}>
                <FolderPlus className="size-3.5" />
                New project
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((project) => (
            <PersonalProjectCard
              key={project.id}
              project={project}
              onNewTask={() => openIssueDialog({ projectId: project.id })}
              onEdit={() => setEditTarget(project)}
              onArchive={() => updateProject(project.id, { status: 'done' })}
              onDelete={() => setDeleteTarget(project)}
              dragging={draggingId === project.id}
              dropTarget={overId === project.id}
              handleProps={handleProps(project.id)}
            />
          ))}
        </div>
      )}

      {archived.length > 0 ? (
        <div className="space-y-2">
          <h2 className="px-1 text-[10.5px] font-semibold tracking-[0.14em] text-fg-subtle uppercase">
            Archived
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {archived.map((project) => {
              const progress = projectProgress(project.id, state.issues)
              return (
                <Card
                  key={project.id}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest('a, button')) return
                    navigate(`/projects/${project.id}`)
                  }}
                  className="flex cursor-pointer items-center gap-3 p-3.5 transition-colors hover:border-line-strong"
                >
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-lg"
                    style={{
                      backgroundColor: `color-mix(in oklab, ${PROJECT_COLORS[project.color].hex} 16%, transparent)`,
                      color: PROJECT_COLORS[project.color].hex,
                    }}
                  >
                    <FolderKanban className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-fg">{project.name}</p>
                    <p className="text-[10.5px] text-fg-subtle">
                      {progress.done}/{progress.total} done
                    </p>
                  </div>
                  <IconButton
                    label="Restore project"
                    onClick={() => updateProject(project.id, { status: 'active' })}
                  >
                    <ArchiveRestore className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label="Delete project"
                    className="text-danger hover:bg-danger/10"
                    onClick={() => {
                      const issueCount = state.issues.filter(
                        (issue) => issue.projectId === project.id,
                      ).length
                      if (
                        !window.confirm(
                          `Delete ${project.name}? ${issueCount} issues move to your inbox.`,
                        )
                      ) {
                        return
                      }
                      setDeleteTarget(project)
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </IconButton>
                </Card>
              )
            })}
          </div>
        </div>
      ) : null}

      <ProjectDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
      <ProjectDialog
        open={editTarget !== null}
        project={editTarget}
        onClose={() => setEditTarget(null)}
      />
      <DeleteProjectDialog project={deleteTarget} onClose={() => setDeleteTarget(null)} />
      <DragOverlay
        pointer={pointer}
        label={state.projects.find((project) => project.id === draggingId)?.name ?? 'Project'}
      />
    </div>
  )
}

function PersonalProjectCard({
  project,
  onNewTask,
  onEdit,
  onArchive,
  onDelete,
  dragging,
  dropTarget,
  handleProps,
}: {
  project: Project
  onNewTask: () => void
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
  dragging: boolean
  dropTarget: boolean
  handleProps: PointerSortHandleProps
}) {
  //===> Read State & Navigation <===//
  const { state, updateProject } = useApp()
  const navigate = useNavigate()

  //===> Local Menu State <===//
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  //===> Derive Display Values <===//
  const progress = projectProgress(project.id, state.issues)
  const hex = PROJECT_COLORS[project.color].hex

  //===> Expose Project Actions <===//
  const actions: ProjectActions = {
    open: (target) => navigate(`/projects/${target.id}`),
    openIssues: (target) => navigate(projectIssuesPath(target.id)),
    newIssue: () => onNewTask(),
    edit: () => onEdit(),
    archive: () => onArchive(),
    restore: () => updateProject(project.id, { status: 'active' }),
    remove: () => onDelete(),
  }

  //===> Render Card <===//
  return (
    <>
      <ProjectCard
        data-project-card
        data-sort-id={project.id}
        title={project.name}
        href={`/projects/${project.id}`}
        subtitle={<>{project.key} · {PROJECT_STATUS_META[project.status].label}{project.targetDate ? ` · target ${formatDate(project.targetDate)}` : ''}</>}
        description={plainText(project.description)}
        done={progress.done}
        total={progress.total}
        color={hex}
        onClick={(event) => {
          if (!(event.target as HTMLElement).closest('a, button')) actions.open(project)
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          setMenu({ x: event.clientX, y: event.clientY })
        }}
        className={cn(dragging && 'opacity-40', dropTarget && 'ring-2 ring-accent/40')}
        headerActions={<>
          <span
            role="button"
            tabIndex={0}
            aria-label="Drag project to reorder"
            title="Drag to reorder"
            {...handleProps}
            className="mt-0.5 grid size-6 shrink-0 cursor-grab touch-none place-items-center rounded-control text-fg-subtle opacity-40 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
          >
            <GripVertical className="size-3.5" />
          </span>
          <ActionButton
            type="button"
            aria-label="Project actions"
            title="Project actions"
            onClick={(event) => {
              event.stopPropagation()
              const rect = event.currentTarget.getBoundingClientRect()
              setMenu({ x: rect.right - 8, y: rect.bottom + 4 })
            }}
            className="grid size-7 shrink-0 place-items-center rounded-control text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          >
            <MoreHorizontal className="size-3.5" />
          </ActionButton>
        </>}
        actions={<>
          <Button variant="secondary" size="sm" onClick={onNewTask}>
            <Plus className="size-3.5" />
            Task
          </Button>
          <div className="ms-auto flex items-center gap-1">
            <Link
              to={`/projects/${project.id}`}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] text-fg-subtle transition-colors hover:text-fg"
            >
              Details
            </Link>
            <span className="text-fg-subtle/40">/</span>
            <Link
              to={projectIssuesPath(project.id)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] text-fg-subtle transition-colors hover:text-fg"
            >
              Tasks
              <ArrowUpRight className="size-3" />
            </Link>
          </div>
        </>}
      />

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={projectMenu(project, actions)}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </>
  )
}
