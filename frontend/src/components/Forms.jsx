import { useState } from 'react'
import { Field } from './UI'

const inputClass = 'form-control'

function FormActions({ onCancel, busy, label = 'Save changes' }) {
  return (
    <div className="mt-6 flex justify-end gap-2 border-t border-[#f0eff5] pt-4">
      <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
      <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : label}</button>
    </div>
  )
}

export function ProjectForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || '', key: initial?.key || '', description: initial?.description || '',
    status: initial?.status || 'active', start_date: initial?.start_date || '', target_date: initial?.target_date || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const payload = { ...form, start_date: form.start_date || null, target_date: form.target_date || null }
      if (!payload.key) delete payload.key
      await onSave(payload)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Project name" hint="Names, numbers or a mix are all fine."><input autoFocus className={inputClass} value={form.name} onChange={(e) => change('name', e.target.value)} placeholder="e.g. Website Refresh, 2027 Launch, Project 01" minLength={1} maxLength={120} required /></Field>
        <Field label="Project label / code" hint={initial ? "Optional. Use a name, number, spaces or symbols." : "Optional. Use a name, number, spaces or symbols; leave blank to generate one."}><input className={inputClass} value={form.key} onChange={(e) => change('key', e.target.value)} placeholder="e.g. WEB-2027 or Client Alpha" maxLength={60} /></Field>
        <Field label="Start date"><input className={inputClass} type="date" value={form.start_date} onChange={(e) => change('start_date', e.target.value)} /></Field>
        <Field label="Target date"><input className={inputClass} type="date" min={form.start_date || undefined} value={form.target_date} onChange={(e) => change('target_date', e.target.value)} /></Field>
        <Field label="Status"><select className={inputClass} value={form.status} onChange={(e) => change('status', e.target.value)}><option value="active">Active</option><option value="on_hold">On hold</option><option value="completed">Completed</option></select></Field>
        <div className="sm:col-span-2"><Field label="Description"><textarea className={`${inputClass} min-h-[88px] resize-y`} value={form.description} onChange={(e) => change('description', e.target.value)} placeholder="What is this project aiming to achieve?" maxLength={4000} /></Field></div>
      </div>
      {error && <p className="mt-3 text-xs text-rose-600">{error}</p>}
      <FormActions onCancel={onCancel} busy={busy} label={initial ? 'Update project' : 'Create project'} />
    </form>
  )
}

export function StoryForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ title: initial?.title || '', description: initial?.description || '', acceptance_criteria: initial?.acceptance_criteria || '', priority: initial?.priority || 'medium', status: initial?.status || 'backlog', story_points: initial?.story_points ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try { await onSave({ ...form, story_points: form.story_points ? Number(form.story_points) : null }) }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="User story title"><input autoFocus className={inputClass} value={form.title} onChange={(e) => change('title', e.target.value)} placeholder="As a user, I want…" minLength={2} maxLength={160} required /></Field></div>
        <Field label="Priority"><select className={inputClass} value={form.priority} onChange={(e) => change('priority', e.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></Field>
        <Field label="Story status"><select className={inputClass} value={form.status} onChange={(e) => change('status', e.target.value)}><option value="backlog">Backlog</option><option value="ready">Ready</option><option value="in_progress">In progress</option><option value="done">Done</option></select></Field>
        <Field label="Story points"><input className={inputClass} type="number" min="1" max="100" value={form.story_points} onChange={(e) => change('story_points', e.target.value)} placeholder="e.g. 5" /></Field>
        <div className="sm:col-span-2"><Field label="Description"><textarea className={`${inputClass} min-h-[76px] resize-y`} value={form.description} onChange={(e) => change('description', e.target.value)} placeholder="Describe the user need and context." maxLength={4000} /></Field></div>
        <div className="sm:col-span-2"><Field label="Acceptance criteria"><textarea className={`${inputClass} min-h-[76px] resize-y`} value={form.acceptance_criteria} onChange={(e) => change('acceptance_criteria', e.target.value)} placeholder="What needs to be true for this story to be accepted?" maxLength={4000} /></Field></div>
      </div>
      {error && <p className="mt-3 text-xs text-rose-600">{error}</p>}
      <FormActions onCancel={onCancel} busy={busy} label={initial ? 'Update user story' : 'Add user story'} />
    </form>
  )
}

export function TaskForm({ initial, stories = [], members = [], selectedStoryId, onSave, onCancel }) {
  const [form, setForm] = useState({
    story_id: selectedStoryId || initial?.story_id || stories[0]?.id || '',
    title: initial?.title || '', description: initial?.description || '', status: initial?.status || 'todo',
    priority: initial?.priority || 'medium', assignee_id: initial?.assignee_id || '', due_date: initial?.due_date || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const payload = { ...form, assignee_id: form.assignee_id ? Number(form.assignee_id) : null, due_date: form.due_date || null }
      const storyId = Number(payload.story_id)
      delete payload.story_id
      await onSave(payload, storyId)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!initial && <div className="sm:col-span-2"><Field label="Parent user story"><select className={inputClass} value={form.story_id} onChange={(e) => change('story_id', e.target.value)} required><option value="" disabled>Select a story</option>{stories.map((story) => <option value={story.id} key={story.id}>{story.title}</option>)}</select></Field></div>}
        <div className="sm:col-span-2"><Field label="Task title"><input autoFocus className={inputClass} value={form.title} onChange={(e) => change('title', e.target.value)} placeholder="What needs to be done?" minLength={2} maxLength={160} required /></Field></div>
        <Field label="Status"><select className={inputClass} value={form.status} onChange={(e) => change('status', e.target.value)}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="done">Done</option></select></Field>
        <Field label="Priority"><select className={inputClass} value={form.priority} onChange={(e) => change('priority', e.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></Field>
        <Field label="Assignee"><select className={inputClass} value={form.assignee_id} onChange={(e) => change('assignee_id', e.target.value)}><option value="">Unassigned</option>{members.filter((member) => member.active).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></Field>
        <Field label="Due date"><input className={inputClass} type="date" value={form.due_date} onChange={(e) => change('due_date', e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label="Description"><textarea className={`${inputClass} min-h-[76px] resize-y`} value={form.description} onChange={(e) => change('description', e.target.value)} placeholder="Add a little context for the person picking this up." maxLength={4000} /></Field></div>
      </div>
      {error && <p className="mt-3 text-xs text-rose-600">{error}</p>}
      <FormActions onCancel={onCancel} busy={busy} label={initial ? 'Save task' : 'Add task'} />
    </form>
  )
}

export function MemberForm({ onSave, onCancel }) {
  const [form, setForm] = useState({ name: '', email: '', color: '#8B7CF6' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try { await onSave(form) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name"><input autoFocus className={inputClass} value={form.name} onChange={(e) => change('name', e.target.value)} minLength={2} maxLength={80} required placeholder="e.g. Sam Taylor" /></Field>
        <Field label="Email address"><input className={inputClass} type="email" value={form.email} onChange={(e) => change('email', e.target.value)} maxLength={160} required placeholder="sam@team.com" /></Field>
        <Field label="Avatar colour"><div className="flex items-center gap-3"><input className="h-10 w-12 cursor-pointer rounded-lg border border-[#e8e7ef] p-1" type="color" value={form.color} onChange={(e) => change('color', e.target.value)} /><span className="text-xs text-muted">Used to identify the member on task cards.</span></div></Field>
      </div>
      {error && <p className="mt-3 text-xs text-rose-600">{error}</p>}
      <FormActions onCancel={onCancel} busy={busy} label="Add team member" />
    </form>
  )
}
