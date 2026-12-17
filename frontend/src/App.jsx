import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowLeft, ArrowRight, Bell, CalendarDays, Check, CheckCheck,
  CircleAlert, CircleCheck, ClipboardList, Clock3, Edit3, FolderKanban, Gauge, LayoutDashboard,
  ListTodo, Menu, Plus, Search, Send, Settings2, ShieldCheck, Sparkles,
  Trash2, Users, X,
} from 'lucide-react'
import { api, formatDate, isOverdue } from './api'
import { Avatar, EmptyState, Modal, PriorityPill, SectionHeading, StatusPill } from './components/UI'
import { MemberForm, ProjectForm, StoryForm, TaskForm } from './components/Forms'

const taskColumns = [
  { key: 'todo', label: 'To do', icon: CircleCheck, tone: 'text-slate-500' },
  { key: 'in_progress', label: 'In progress', icon: Activity, tone: 'text-violet-600' },
  { key: 'blocked', label: 'Blocked', icon: CircleAlert, tone: 'text-amber-600' },
  { key: 'done', label: 'Done', icon: CheckCheck, tone: 'text-emerald-600' },
]

function StatCard({ icon: Icon, label, value, note, tone = 'violet' }) {
  const tones = {
    violet: 'bg-[#f0eeff] text-[#7062db]',
    blue: 'bg-[#edf4ff] text-[#5e80c8]',
    green: 'bg-[#eaf7f1] text-[#368a69]',
    orange: 'bg-[#fff2e8] text-[#c87a43]',
  }
  return (
    <div className="surface stat-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-semibold text-muted">{label}</p>
          <p className="mt-2 font-display text-[27px] font-extrabold tracking-[-.04em] text-ink">{value}</p>
        </div>
        <span className={`stat-icon ${tones[tone]}`}><Icon size={17} /></span>
      </div>
      {note && <p className="mt-1 text-[10px] text-muted">{note}</p>}
    </div>
  )
}

function ProjectCard({ project, onOpen, onEdit, onDelete }) {
  return (
    <article className="surface group w-full p-5 transition hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <button onClick={() => onOpen(project.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f0eeff] text-lavender"><FolderKanban size={18} /></span>
          <span className="min-w-0">
            <span className="block truncate font-display text-sm font-extrabold text-ink group-hover:text-lavender">{project.name}</span>
            <span className="mt-0.5 block truncate text-[10px] font-bold tracking-[.06em] text-[#aaa8b8]">{project.key}</span>
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <button className="icon-btn" title={`Edit ${project.name}`} aria-label={`Edit ${project.name}`} onClick={() => onEdit(project)}><Edit3 size={13} /></button>
          <button className="icon-btn hover:!text-rose-500" title={`Delete ${project.name}`} aria-label={`Delete ${project.name}`} onClick={() => onDelete(project)}><Trash2 size={13} /></button>
        </div>
      </div>
      <button onClick={() => onOpen(project.id)} className="mt-4 block w-full text-left">
        <div className="flex items-center justify-between gap-2"><StatusPill value={project.status} /><span className="text-[10px] font-semibold text-muted">{project.progress}% complete</span></div>
        <p className="mt-3 line-clamp-2 min-h-[34px] text-[11px] leading-[1.6] text-muted">{project.description || 'No project description yet.'}</p>
        <div className="mt-4 flex items-center justify-between text-[10px] text-muted">
          <span>{project.story_count} stories · {project.task_count} tasks</span>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-[#f7f6fc] text-[#aaa8bd] transition group-hover:bg-[#efedff] group-hover:text-lavender"><ArrowRight size={14} /></span>
        </div>
        <div className="progress-track mt-2"><div className="progress-fill" style={{ width: `${project.progress}%` }} /></div>
        <p className="mt-3 text-[10px] text-muted">Target · {formatDate(project.target_date)}</p>
      </button>
    </article>
  )
}

function TaskCard({ task, storyTitle, onEdit, onDelete, onRemind, onStatusChange }) {
  return (
    <article className="task-card group">
      <div className="flex items-start justify-between gap-2">
        <PriorityPill value={task.priority} />
        <div className="flex -mr-1 -mt-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
          <button className="icon-btn" title="Send reminder" aria-label="Send reminder" onClick={() => onRemind(task)}><Send size={13} /></button>
          <button className="icon-btn" title="Edit task" aria-label="Edit task" onClick={() => onEdit(task)}><Settings2 size={13} /></button>
          <button className="icon-btn hover:!text-rose-500" title="Delete task" aria-label="Delete task" onClick={() => onDelete(task)}><Trash2 size={13} /></button>
        </div>
      </div>
      <h4 className="mt-2 text-[12px] font-bold leading-[1.5] text-ink">{task.title}</h4>
      {task.description && <p className="mt-1 line-clamp-2 text-[10px] leading-[1.5] text-muted">{task.description}</p>}
      <p className="mt-3 truncate rounded-md bg-[#f8f7fc] px-2 py-1.5 text-[9px] font-semibold text-[#89879b]" title={storyTitle}>{storyTitle}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {task.assignee ? <><Avatar name={task.assignee.name} color={task.assignee.color} size="sm" /><span className="truncate text-[10px] text-muted">{task.assignee.name.split(' ')[0]}</span></> : <span className="text-[10px] italic text-[#aaa9b6]">Unassigned</span>}
        </div>
        <span className={`flex shrink-0 items-center gap-1 text-[10px] ${isOverdue(task) ? 'font-bold text-rose-600' : 'text-muted'}`}><CalendarDays size={11} />{formatDate(task.due_date)}</span>
      </div>
      <div className="mt-3 border-t border-[#f2f1f6] pt-2.5">
        <select aria-label={`Change status for ${task.title}`} className="w-full cursor-pointer bg-transparent text-[10px] font-semibold text-[#747287] outline-none" value={task.status} onChange={(event) => onStatusChange(task, event.target.value)}>
          <option value="todo">Move to · To do</option>
          <option value="in_progress">Move to · In progress</option>
          <option value="blocked">Move to · Blocked</option>
          <option value="done">Move to · Done</option>
        </select>
      </div>
    </article>
  )
}

function Dashboard({ data, projects, search, onOpenProject, onCreateProject, onEditProject, onDeleteProject }) {
  const filteredProjects = projects.filter((project) => `${project.name} ${project.key} ${project.description}`.toLowerCase().includes(search.toLowerCase()))
  const dueTasks = (data?.due_soon || []).filter((task) => `${task.title} ${task.assignee?.name || ''}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <>
      <SectionHeading eyebrow="Your workspace" title="Good work starts with a clear view." description="A quick read on the work moving across your team." action={<button className="btn-primary" onClick={onCreateProject}><Plus size={15} /> New project</button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={FolderKanban} label="Projects" value={data?.project_count ?? '—'} note="Across your workspace" tone="violet" />
        <StatCard icon={ListTodo} label="Open tasks" value={data?.open_task_count ?? '—'} note="Still in the team's queue" tone="blue" />
        <StatCard icon={CircleCheck} label="Completed" value={data?.completed_task_count ?? '—'} note="Tasks marked as done" tone="green" />
        <StatCard icon={Clock3} label="Overdue" value={data?.overdue_task_count ?? '—'} note="Needs a quick look" tone="orange" />
      </div>
      <div className="mt-7 grid grid-cols-1 gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div><h2 className="font-display text-sm font-extrabold text-ink">Projects in motion</h2><p className="mt-0.5 text-[10px] text-muted">Pick up where the team left off.</p></div>
            <span className="text-[10px] font-semibold text-[#a09eae]">{filteredProjects.length} shown</span>
          </div>
          {filteredProjects.length ? <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{filteredProjects.map((project) => <ProjectCard key={project.id} project={project} onOpen={onOpenProject} onEdit={onEditProject} onDelete={onDeleteProject} />)}</div> : <div className="surface"><EmptyState icon={FolderKanban} title="No projects found" description="Try a different search or create a project to get started." action={<button className="btn-secondary" onClick={onCreateProject}>Create project</button>} /></div>}
        </section>
        <section className="surface p-5">
          <div className="mb-4 flex items-center justify-between"><div><h2 className="font-display text-sm font-extrabold text-ink">Coming up</h2><p className="mt-0.5 text-[10px] text-muted">Due in the next seven days</p></div><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff3e9] text-[#c77c47]"><CalendarDays size={15} /></span></div>
          {dueTasks.length ? <div className="space-y-0.5">{dueTasks.slice(0, 7).map((task) => <div key={task.id} className="flex items-center gap-3 border-b border-[#f2f1f6] py-3 last:border-0">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${task.status === 'done' ? 'bg-[#eaf7f1] text-[#368a69]' : 'bg-[#f2f0ff] text-[#7164d9]'}`}>{task.status === 'done' ? <Check size={14} /> : <ListTodo size={14} />}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-bold text-ink">{task.title}</p><p className="mt-0.5 truncate text-[10px] text-muted">{task.assignee?.name || 'Unassigned'}</p></div>
            <span className={`shrink-0 text-[10px] font-semibold ${isOverdue(task) ? 'text-rose-600' : 'text-muted'}`}>{formatDate(task.due_date)}</span>
          </div>)}</div> : <div className="py-12 text-center"><span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-[#f4f3fa] text-[#aaa8bb]"><CheckCheck size={17} /></span><p className="mt-3 text-xs font-semibold text-ink">Nothing due soon</p><p className="mt-1 text-[10px] text-muted">A little breathing room. Enjoy it.</p></div>}
          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#faf9fd] px-3 py-3"><div><p className="text-[10px] font-bold text-ink">Your team</p><p className="mt-0.5 text-[10px] text-muted">{data?.active_member_count ?? 0} active members</p></div><div className="flex -space-x-2"><span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-[#ece8ff] text-[9px] font-bold text-[#7768d9]">{data?.active_member_count ?? 0}</span><span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-[#f6e9f0] text-[9px] text-[#bb7597]">+</span></div></div>
        </section>
      </div>
      <div className="mt-6 rounded-2xl border border-[#e9e6fb] bg-gradient-to-r from-[#f3f1ff] via-[#faf8ff] to-[#fff7f5] p-5 sm:flex sm:items-center sm:justify-between">
        <div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#7466df] shadow-card"><Sparkles size={16} /></span><div><p className="text-xs font-extrabold text-ink">Small steps, visible progress.</p><p className="mt-1 max-w-xl text-[10px] leading-5 text-muted">Keep the work broken into stories and tasks. Clear ownership and a realistic due date make the next step easier to see.</p></div></div>
        <button className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-[#685bd0] sm:mt-0" onClick={() => onOpenProject(projects[0]?.id)} disabled={!projects.length}>Open a project <ArrowRight size={13} /></button>
      </div>
    </>
  )
}

function ProjectsList({ projects, search, onOpen, onCreate, onEdit, onDelete }) {
  const filtered = projects.filter((project) => `${project.name} ${project.key} ${project.description}`.toLowerCase().includes(search.toLowerCase()))
  return <>
    <SectionHeading eyebrow="Workspace" title="Projects" description="A home for every goal, story and task." action={<button className="btn-primary" onClick={onCreate}><Plus size={15} /> New project</button>} />
    {filtered.length ? <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">{filtered.map((project) => <ProjectCard key={project.id} project={project} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} />)}</div> : <div className="surface"><EmptyState icon={FolderKanban} title="No projects here yet" description="Create a project and give the team a shared place to organise the work." action={<button className="btn-primary" onClick={onCreate}><Plus size={14} /> Create first project</button>} /></div>}
  </>
}

function ProjectDetailPage({ project, members, search, onBack, onEditProject, onDeleteProject, onAddStory, onEditStory, onAddTask, onEditTask, onDeleteTask, onRemindTask, onTaskStatus, onStoryStatus, onDeleteStory }) {
  const allTasks = project?.stories?.flatMap((story) => story.tasks.map((task) => ({ ...task, storyTitle: story.title }))) || []
  const filteredTasks = allTasks.filter((task) => `${task.title} ${task.description} ${task.storyTitle} ${task.assignee?.name || ''}`.toLowerCase().includes(search.toLowerCase()))
  const completed = allTasks.filter((task) => task.status === 'done').length
  const progress = allTasks.length ? Math.round(completed / allTasks.length * 100) : 0
  if (!project) return <div className="surface p-8"><div className="skeleton h-6 w-48" /><div className="skeleton mt-4 h-3 w-72" /></div>
  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-[11px] font-bold text-muted transition hover:text-lavender"><ArrowLeft size={14} /> All projects</button>
      <div className="flex items-center gap-2"><button className="btn-secondary" onClick={onEditProject}><Settings2 size={13} /> Edit project</button><button className="icon-btn hover:!text-rose-500" title="Delete project" onClick={onDeleteProject}><Trash2 size={15} /></button></div>
    </div>
    <div className="surface overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f0eeff] text-lavender"><FolderKanban size={19} /></span><div className="min-w-0"><div className="mb-1 flex flex-wrap items-center gap-2"><span className="text-[10px] font-extrabold tracking-[.12em] text-[#a09eae]">{project.key}</span><StatusPill value={project.status} /></div><h1 className="font-display text-[23px] font-extrabold tracking-[-.04em] text-ink">{project.name}</h1><p className="mt-1 max-w-2xl text-[11px] leading-5 text-muted">{project.description || 'No description has been added.'}</p></div></div>
        <button className="btn-primary" onClick={() => onAddTask()} disabled={!project.stories.length}><Plus size={14} /> Add task</button>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#f0eff5] pt-5 sm:grid-cols-4">
        <div><p className="text-[10px] text-muted">User stories</p><p className="mt-1 font-display text-lg font-extrabold text-ink">{project.stories.length}</p></div>
        <div><p className="text-[10px] text-muted">Total tasks</p><p className="mt-1 font-display text-lg font-extrabold text-ink">{allTasks.length}</p></div>
        <div><p className="text-[10px] text-muted">Completion</p><p className="mt-1 font-display text-lg font-extrabold text-ink">{progress}%</p></div>
        <div><p className="text-[10px] text-muted">Target date</p><p className="mt-1 font-display text-lg font-extrabold text-ink">{formatDate(project.target_date)}</p></div>
      </div>
      <div className="progress-track mt-4"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
    </div>

    <section className="mt-7">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-sm font-extrabold text-ink">User stories <span className="ml-1 text-[10px] font-semibold text-muted">{project.stories.length}</span></h2><p className="mt-0.5 text-[10px] text-muted">The outcomes that make up this project.</p></div><button className="btn-secondary" onClick={onAddStory}><Plus size={13} /> Add user story</button></div>
      {project.stories.length ? <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">{project.stories.map((story) => <article key={story.id} className="surface p-4">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><PriorityPill value={story.priority} /><span className="text-[9px] font-semibold text-muted">{story.story_points ? `${story.story_points} points` : 'No points'}</span></div><h3 className="mt-2 text-[12px] font-extrabold text-ink">{story.title}</h3></div><div className="flex shrink-0"><button className="icon-btn" title="Edit story" onClick={() => onEditStory(story)}><Edit3 size={13} /></button><button className="icon-btn hover:!text-rose-500" title="Delete story" onClick={() => onDeleteStory(story)}><Trash2 size={13} /></button></div></div>
        {story.description && <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-muted">{story.description}</p>}
        {story.acceptance_criteria && <p className="mt-2 line-clamp-2 border-l-2 border-[#ddd8ff] pl-2 text-[9px] leading-4 text-[#89879b]">{story.acceptance_criteria}</p>}
        <div className="mt-3 flex items-center justify-between border-t border-[#f3f2f7] pt-3"><span className="text-[9px] text-muted">{story.tasks.length} tasks</span><div className="flex items-center gap-2"><select aria-label={`Story status for ${story.title}`} className="max-w-[120px] rounded-md bg-[#f8f7fc] px-2 py-1.5 text-[9px] font-bold text-[#6f6d83] outline-none" value={story.status} onChange={(e) => onStoryStatus(story, e.target.value)}><option value="backlog">Backlog</option><option value="ready">Ready</option><option value="in_progress">In progress</option><option value="done">Done</option></select><button onClick={() => onAddTask(story.id)} className="text-[9px] font-bold text-lavender hover:underline">+ Task</button></div></div>
      </article>)}</div> : <div className="surface"><EmptyState icon={ClipboardList} title="Start with a user story" description="Stories describe the outcome someone needs. Break each one into smaller tasks the team can own." action={<button className="btn-primary" onClick={onAddStory}><Plus size={13} /> Add first story</button>} /></div>}
    </section>

    <section className="mt-7">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-sm font-extrabold text-ink">Task board</h2><p className="mt-0.5 text-[10px] text-muted">Move work along as it progresses. Every task stays linked to its parent story.</p></div><span className="text-[10px] text-muted">{filteredTasks.length} tasks shown</span></div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">{taskColumns.map((column) => {
        const tasks = filteredTasks.filter((task) => task.status === column.key)
        return <div key={column.key} className="kanban-column">
          <div className="mb-3 flex items-center justify-between px-1"><div className="flex items-center gap-2"><column.icon size={14} className={column.tone} /><h3 className="text-[11px] font-extrabold text-ink">{column.label}</h3><span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-[#9997a8]">{tasks.length}</span></div><button className="icon-btn !h-7 !w-7" onClick={() => onAddTask()} disabled={!project.stories.length} title="Add task"><Plus size={14} /></button></div>
          <div className="space-y-2">{tasks.map((task) => <TaskCard key={task.id} task={task} storyTitle={task.storyTitle} onEdit={onEditTask} onDelete={onDeleteTask} onRemind={onRemindTask} onStatusChange={onTaskStatus} />)}{!tasks.length && <p className="rounded-xl border border-dashed border-[#dcdbe7] px-3 py-6 text-center text-[10px] text-[#a5a3b2]">Nothing here right now</p>}</div>
        </div>
      })}</div>
    </section>
    {!members.length && <p className="mt-4 text-[10px] text-muted">Tip: add team members in the Team section to assign ownership to tasks.</p>}
  </>
}

function TeamPage({ members, search, onAdd, onToggle }) {
  const filtered = members.filter((member) => `${member.name} ${member.email}`.toLowerCase().includes(search.toLowerCase()))
  const active = members.filter((member) => member.active).length
  return <>
    <SectionHeading eyebrow="People" title="Your team" description={`${active} active ${active === 1 ? 'member' : 'members'} · Keep ownership clear as work moves.`} action={<button className="btn-primary" onClick={onAdd}><Plus size={15} /> Add member</button>} />
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((member) => <article key={member.id} className={`surface p-5 ${!member.active ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between"><div className="flex items-center gap-3"><Avatar name={member.name} color={member.color} size="lg" /><div><h3 className="text-sm font-extrabold text-ink">{member.name}</h3><p className="mt-0.5 text-[10px] text-muted">{member.email}</p></div></div><span className={`pill ${member.active ? 'pill-completed' : 'pill-on_hold'}`}>{member.active ? 'Active' : 'Inactive'}</span></div>
      <div className="mt-5 flex items-center justify-between border-t border-[#f1f0f5] pt-3"><span className="text-[10px] text-muted">Task ownership</span><button className="text-[10px] font-bold text-lavender hover:underline" onClick={() => onToggle(member)}>{member.active ? 'Deactivate' : 'Reactivate'}</button></div>
    </article>)}</div>
    {!filtered.length && <div className="surface mt-3"><EmptyState icon={Users} title="No teammates found" description="Add the people who will be working in this space." action={<button className="btn-primary" onClick={onAdd}><Plus size={14} /> Add a member</button>} /></div>}
    <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#eceaf7] bg-[#fbfaff] p-4"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#7b6de0]" /><div><p className="text-[11px] font-bold text-ink">A note about access</p><p className="mt-1 text-[10px] leading-5 text-muted">Team members are assignment records in this version, not authenticated user accounts. See the security notes before exposing the workspace outside a trusted network.</p></div></div>
  </>
}

function NotificationsPage({ notifications, jobs, search, onMarkRead, onMarkAll }) {
  const filteredNotifications = notifications.filter((item) => `${item.title} ${item.message} ${item.kind}`.toLowerCase().includes(search.toLowerCase()))
  const filteredJobs = jobs.filter((job) => `${job.job_type} ${job.status} ${job.last_error || ''}`.toLowerCase().includes(search.toLowerCase()))
  const unread = filteredNotifications.filter((item) => !item.read_at).length
  return <>
    <SectionHeading eyebrow="Inbox" title="Notifications" description="Reminders generated by the background worker, all in one place." action={unread > 0 ? <button className="btn-secondary" onClick={onMarkAll}><CheckCheck size={13} /> Mark all read</button> : null} />
    <div className="surface overflow-hidden">
      {filteredNotifications.length ? filteredNotifications.map((item) => <div key={item.id} className={`flex items-start gap-3 border-b border-[#f1f0f5] p-4 last:border-0 ${item.read_at ? '' : 'bg-[#fbfaff]'}`}>
        <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.kind === 'due_reminder' ? 'bg-[#fff2e8] text-[#c77b45]' : 'bg-[#efedff] text-[#7466df]'}`}><Bell size={15} /></span>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-xs font-extrabold text-ink">{item.title}</h3>{!item.read_at && <span className="h-1.5 w-1.5 rounded-full bg-[#7769df]" />}</div><p className="mt-1 text-[11px] leading-5 text-muted">{item.message}</p><p className="mt-2 text-[9px] text-[#aaa8b7]">{new Date(item.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>
        {!item.read_at && <button className="shrink-0 text-[10px] font-bold text-lavender hover:underline" onClick={() => onMarkRead(item.id)}>Mark read</button>}
      </div>) : <EmptyState icon={Bell} title="You're all caught up" description="When a due-date reminder is processed, it will appear here." />}
    </div>
    <section className="mt-7">
      <div className="mb-3 flex items-center justify-between"><div><h2 className="font-display text-sm font-extrabold text-ink">Background activity</h2><p className="mt-0.5 text-[10px] text-muted">Recent reminder jobs and their delivery state.</p></div><span className="pill pill-in_progress">Persistent queue</span></div>
      <div className="surface overflow-hidden">
        {filteredJobs.length ? filteredJobs.map((job) => <div key={job.id} className="flex flex-wrap items-center gap-3 border-b border-[#f1f0f5] px-4 py-3 last:border-0"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#f5f4fa] text-[#8b89a0]"><Activity size={14} /></span><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-bold text-ink">{job.job_type.replaceAll('_', ' ')}</p><p className="mt-0.5 text-[9px] text-muted">Job #{job.id} · {job.attempts}/{job.max_attempts} attempts</p>{job.last_error && <p className="mt-1 text-[9px] text-rose-600">{job.last_error}</p>}</div><StatusPill value={job.status} /><span className="text-[9px] text-muted">{new Date(job.run_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</span></div>) : <div className="px-4 py-8 text-center text-[10px] text-muted">No background jobs have been queued yet.</div>}
      </div>
    </section>
  </>
}

export default function App() {
  const [view, setView] = useState('overview')
  const [projects, setProjects] = useState([])
  const [project, setProject] = useState(null)
  const [selectedProjectId, setSelectedProjectId] = useState(null)
  const [members, setMembers] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [jobs, setJobs] = useState([])
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const refreshWorkspace = useCallback(async () => {
    const [dashboardData, projectData, memberData, notificationData, jobData] = await Promise.all([
      api.dashboard(), api.projects(), api.members(true), api.notifications(), api.jobs(),
    ])
    setDashboard(dashboardData)
    setProjects(projectData)
    setMembers(memberData)
    setNotifications(notificationData)
    setJobs(jobData)
  }, [])

  const refreshProject = useCallback(async (id = selectedProjectId) => {
    if (!id) return
    const result = await api.project(id)
    setProject(result)
  }, [selectedProjectId])

  useEffect(() => {
    let mounted = true
    Promise.all([api.dashboard(), api.projects(), api.members(true), api.notifications(), api.jobs()])
      .then(([dashboardData, projectData, memberData, notificationData, jobData]) => {
        if (!mounted) return
        setDashboard(dashboardData); setProjects(projectData); setMembers(memberData)
        setNotifications(notificationData); setJobs(jobData)
      })
      .catch((err) => mounted && setError(err.message))
      .finally(() => mounted && setLoading(false))
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (view !== 'notifications') return undefined
    const timer = window.setInterval(async () => {
      try {
        const [nextNotifications, nextJobs] = await Promise.all([api.notifications(), api.jobs()])
        setNotifications(nextNotifications)
        setJobs(nextJobs)
      } catch {
        // Keep the last good inbox state if the API is briefly unavailable.
      }
    }, 5000)
    return () => window.clearInterval(timer)
  }, [view])

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read_at).length, [notifications])

  async function openProject(id) {
    try {
      const result = await api.project(id)
      setProject(result); setSelectedProjectId(id); setView('projects'); setSearch(''); setError('')
    } catch (err) { setError(err.message) }
  }

  function navigate(next) {
    setView(next); setSearch(''); setMobileNavOpen(false)
    if (next === 'projects') { setProject(null); setSelectedProjectId(null) }
  }

  async function runMutation(action, message, options = {}) {
    try {
      await action()
      if (options.project !== false && selectedProjectId) await refreshProject(selectedProjectId)
      await refreshWorkspace()
      setToast(message); setError('')
      if (options.closeModal !== false) setModal(null)
      return true
    } catch (err) { setError(err.message); setToast(''); return false }
  }

  function createProject() { setModal({ type: 'project', initial: null }) }
  function editProject(target = project) { setModal({ type: 'project', initial: target }) }
  function createStory() { setModal({ type: 'story', initial: null }) }
  function editStory(story) { setModal({ type: 'story', initial: story }) }
  function createTask(storyId = null) { setModal({ type: 'task', initial: null, storyId }) }
  function editTask(task) { setModal({ type: 'task', initial: task }) }

  async function saveProject(payload) {
    if (modal.initial) {
      const updated = await api.updateProject(modal.initial.id, payload)
      await refreshWorkspace()
      if (selectedProjectId === updated.id) await refreshProject(updated.id)
      setModal(null); setToast('Project updated')
    } else {
      const created = await api.createProject(payload)
      await refreshWorkspace(); setModal(null); setToast('Project created'); await openProject(created.id)
    }
  }


  async function saveStory(payload) {
    if (modal.initial) {
      await api.updateStory(modal.initial.id, payload)
    } else {
      await api.createStory(selectedProjectId, payload)
    }
    await refreshProject(selectedProjectId); await refreshWorkspace()
    setModal(null); setToast(modal.initial ? 'User story updated' : 'User story added')
  }

  async function saveTask(payload, storyId) {
    if (modal.initial) {
      await api.updateTask(modal.initial.id, payload)
    } else {
      if (!storyId) throw new Error('Choose a parent user story first.')
      await api.createTask(storyId, payload)
    }
    await refreshProject(selectedProjectId); await refreshWorkspace()
    setModal(null); setToast(modal.initial ? 'Task updated' : 'Task added')
  }

  async function saveMember(payload) {
    await api.createMember(payload); await refreshWorkspace()
    setModal(null); setToast('Team member added')
  }

  function confirmDeleteProject(target = project) {
    if (!target) return
    if (!window.confirm(`Delete “${target.name}” and all of its stories and tasks? This cannot be undone.`)) return
    runMutation(() => api.deleteProject(target.id), 'Project deleted', { project: false }).then((deleted) => {
      if (deleted && selectedProjectId === target.id) {
        setProject(null)
        setSelectedProjectId(null)
        setView('projects')
      }
    })
  }

  function confirmDeleteStory(story) {
    if (!window.confirm(`Delete “${story.title}” and its tasks? This cannot be undone.`)) return
    runMutation(() => api.deleteStory(story.id), 'User story deleted')
  }

  function confirmDeleteTask(task) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return
    runMutation(() => api.deleteTask(task.id), 'Task deleted')
  }

  function changeTaskStatus(task, nextStatus) {
    runMutation(() => api.updateTask(task.id, { status: nextStatus }), 'Task status updated', { closeModal: false })
  }

  function changeStoryStatus(story, nextStatus) {
    runMutation(() => api.updateStory(story.id, { status: nextStatus }), 'Story status updated', { closeModal: false })
  }

  function sendTaskReminder(task) {
    runMutation(() => api.remindTask(task.id), 'Reminder queued', { closeModal: false })
  }

  function toggleMember(member) {
    runMutation(() => api.updateMember(member.id, { active: !member.active }), member.active ? 'Member deactivated' : 'Member reactivated', { project: false, closeModal: false })
  }

  function markRead(id) { runMutation(() => api.markRead(id), 'Notification marked as read', { project: false, closeModal: false }) }
  function markAllRead() { runMutation(() => api.markAllRead(), 'All notifications marked as read', { project: false, closeModal: false }) }

  const pageTitle = view === 'overview' ? 'Overview' : view === 'projects' ? (project ? project.name : 'Projects') : view === 'team' ? 'Team' : 'Notifications'

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? 'open' : ''}`}>
        <div className="mb-10 flex items-center gap-3 px-2">
          <span className="logo-mark"><Sparkles size={18} /></span>
          <div><p className="font-display text-[15px] font-extrabold tracking-[-.04em] text-ink">sprint desk</p><p className="text-[9px] font-bold uppercase tracking-[.17em] text-[#aaa8b9]">team workspace</p></div>
        </div>
        <p className="mb-2 px-3 text-[9px] font-extrabold uppercase tracking-[.15em] text-[#b2b0be]">Workspace</p>
        <nav className="space-y-1">
          <button className={`nav-item ${view === 'overview' ? 'active' : ''}`} onClick={() => navigate('overview')}><LayoutDashboard size={16} /> Overview</button>
          <button className={`nav-item ${view === 'projects' ? 'active' : ''}`} onClick={() => navigate('projects')}><FolderKanban size={16} /> Projects</button>
          <button className={`nav-item ${view === 'team' ? 'active' : ''}`} onClick={() => navigate('team')}><Users size={16} /> Team</button>
          <button className={`nav-item ${view === 'notifications' ? 'active' : ''}`} onClick={() => navigate('notifications')}><Bell size={16} /> Notifications {unreadCount > 0 && <span className="ml-auto rounded-full bg-[#7869e8] px-2 py-0.5 text-[9px] font-bold text-white">{unreadCount}</span>}</button>
        </nav>
        <div className="mt-auto">
          <div className="rounded-xl bg-gradient-to-br from-[#f3f1ff] to-[#fff6f6] p-4"><span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-[#7567dd] shadow-card"><Gauge size={15} /></span><p className="mt-3 text-[11px] font-extrabold text-ink">Keep the momentum</p><p className="mt-1 text-[10px] leading-4 text-muted">A clear next step is more useful than a perfect plan.</p></div>
          <div className="mt-5 flex items-center gap-2 border-t border-[#f0eff5] px-2 pt-4"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#efeaff] text-[10px] font-extrabold text-[#7768dc]">SD</span><div className="min-w-0 flex-1"><p className="text-[10px] font-bold text-ink">Sprint Desk</p><p className="text-[9px] text-muted">Local workspace</p></div><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Workspace running" /></div>
        </div>
      </aside>

      {mobileNavOpen && <button aria-label="Close navigation" className="fixed inset-0 z-10 bg-[#25243a]/20 md:hidden" onClick={() => setMobileNavOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-3"><button className="mobile-menu icon-btn" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={18} /></button><div className="min-w-0"><p className="truncate text-[10px] text-muted">Workspace <span className="mx-1 text-[#d1cfda]">/</span> <span className="font-semibold text-[#6f6d83]">{pageTitle}</span></p><h2 className="mt-0.5 truncate font-display text-sm font-extrabold text-ink">{pageTitle}</h2></div></div>
          <div className="flex items-center gap-3">
            <label className="hide-mobile relative block w-[230px]"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#aaa8b8]" /><input className="form-control !rounded-full !border-[#eeedf4] !bg-[#faf9fc] !py-2 !pl-9 !pr-3 !text-[11px]" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this view…" /></label>
            <button className="relative grid h-9 w-9 place-items-center rounded-full border border-[#eeedf4] bg-white text-[#85839a] transition hover:bg-[#f6f4ff] hover:text-lavender" onClick={() => navigate('notifications')} aria-label="Open notifications"><Bell size={16} />{unreadCount > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full border border-white bg-[#ec7c91]" />}</button>
            <div className="hidden h-8 w-px bg-[#eeedf4] sm:block" />
            <div className="hidden items-center gap-2 sm:flex"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#f1edff] text-[10px] font-extrabold text-[#7566dc]">SD</span><div><p className="text-[10px] font-bold text-ink">Workspace admin</p><p className="text-[9px] text-muted">Local environment</p></div></div>
          </div>
        </header>

        <div className="content-wrap">
          {error && <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[11px] text-rose-700"><span>{error}</span><button className="icon-btn !h-6 !w-6 !text-rose-500" onClick={() => setError('')}><X size={13} /></button></div>}
          {loading ? <div className="space-y-5"><div className="skeleton h-10 w-64" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1,2,3,4].map((i) => <div key={i} className="skeleton h-28" />)}</div><div className="grid grid-cols-1 gap-3 md:grid-cols-2">{[1,2,3,4].map((i) => <div key={i} className="skeleton h-56" />)}</div></div> : <>
            {view === 'overview' && <Dashboard data={dashboard} projects={projects} search={search} onOpenProject={openProject} onCreateProject={createProject} onEditProject={editProject} onDeleteProject={confirmDeleteProject} />}
            {view === 'projects' && (selectedProjectId ? <ProjectDetailPage project={project} members={members} search={search} onBack={() => { setProject(null); setSelectedProjectId(null) }} onEditProject={editProject} onDeleteProject={confirmDeleteProject} onAddStory={createStory} onEditStory={editStory} onAddTask={createTask} onEditTask={editTask} onDeleteTask={confirmDeleteTask} onRemindTask={sendTaskReminder} onTaskStatus={changeTaskStatus} onStoryStatus={changeStoryStatus} onDeleteStory={confirmDeleteStory} /> : <ProjectsList projects={projects} search={search} onOpen={openProject} onCreate={createProject} onEdit={editProject} onDelete={confirmDeleteProject} />)}
            {view === 'team' && <TeamPage members={members} search={search} onAdd={() => setModal({ type: 'member' })} onToggle={toggleMember} />}
            {view === 'notifications' && <NotificationsPage notifications={notifications} jobs={jobs} search={search} onMarkRead={markRead} onMarkAll={markAllRead} />}
          </>}
          <footer className="mt-12 flex flex-wrap items-center justify-between gap-2 border-t border-[#eeedf4] pt-4 text-[9px] text-[#aaa8b8]"><span>© {new Date().getFullYear()} Sprint Desk · Built for small teams</span><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> API connected · SQLite workspace</span></footer>
        </div>
      </main>

      {modal?.type === 'project' && <Modal title={modal.initial ? 'Edit project' : 'Create a project'} subtitle="Give the work a name, a short description and a sensible target." onClose={() => setModal(null)}><ProjectForm initial={modal.initial} onSave={saveProject} onCancel={() => setModal(null)} /></Modal>}
      {modal?.type === 'story' && <Modal title={modal.initial ? 'Edit user story' : 'Add a user story'} subtitle="Describe the outcome the user or team needs." onClose={() => setModal(null)}><StoryForm initial={modal.initial} onSave={saveStory} onCancel={() => setModal(null)} /></Modal>}
      {modal?.type === 'task' && <Modal title={modal.initial ? 'Edit task' : 'Add a task'} subtitle="Keep the task small enough to own and finish." onClose={() => setModal(null)}><TaskForm initial={modal.initial} stories={project?.stories || []} members={members} selectedStoryId={modal.storyId} onSave={saveTask} onCancel={() => setModal(null)} /></Modal>}
      {modal?.type === 'member' && <Modal title="Add a team member" subtitle="Add someone who can be assigned work in this workspace." onClose={() => setModal(null)}><MemberForm onSave={saveMember} onCancel={() => setModal(null)} /></Modal>}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
