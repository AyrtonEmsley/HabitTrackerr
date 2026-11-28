'use client'

import { useEffect, useRef, useState } from 'react'
import type { Actions } from '@/hooks/useWeeklyGoals'
import type { AppData } from '@/lib/types'
import {
  DAY_LETTERS,
  DAY_NAMES,
  addDays,
  fmtShort,
  fmtTime,
  fmtMinutes,
  getDayView,
  getProgress,
  getWeekDates,
  getWeekRange,
  parseDate,
  todayStr,
  weekdayIndex,
} from '@/lib/week'
import { CheckIcon, CloseIcon, PlusIcon } from './icons'

function WeekNote({
  weekStart,
  initial,
  onSave,
}: {
  weekStart: string
  initial: string
  onSave: (weekStart: string, text: string) => void
}) {
  const [text, setText] = useState(initial)
  const textRef = useRef(text)
  textRef.current = text
  const timer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
      onSave(weekStart, textRef.current)
    }
  }, [weekStart, onSave])

  const persist = (next: string) => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    onSave(weekStart, next)
  }

  return (
    <div className="week-notes">
      <label className="f" htmlFor="week-note">
        Notes
      </label>
      <textarea
        className="input notes-box"
        id="week-note"
        rows={6}
        value={text}
        onChange={(e) => {
          const next = e.target.value
          setText(next)
          if (timer.current !== null) window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => onSave(weekStart, next), 400)
        }}
        onBlur={() => persist(text)}
      />
    </div>
  )
}

type Props = {
  data: AppData
  weekDate: string
  selectedDay: string | null
  onSelectDay: (date: string | null) => void
  onChangeWeek: (date: string) => void
  actions: Actions
  onAddGoal: () => void
  onOpenLog: () => void
}

export default function TodayView({ data, weekDate, selectedDay, onSelectDay, onChangeWeek, actions, onAddGoal, onOpenLog }: Props) {
  const week = getWeekRange(weekDate)
  const today = todayStr()
  const isThisWeek = week.start === getWeekRange(today).start
  const goalById = (id: string) => data.goals.find((g) => g.id === id)

  // Animate a goal card when it newly reaches its target.
  const prev = useRef<{ week: string; done: Set<string> } | null>(null)
  const [justCompleted, setJustCompleted] = useState<string | null>(null)
  useEffect(() => {
    const range = getWeekRange(weekDate)
    const done = new Set(data.goals.filter((g) => getProgress(g, data.logs, range).complete).map((g) => g.id))
    const before = prev.current
    if (before && before.week === range.start) {
      const newly = Array.from(done).find((id) => !before.done.has(id))
      if (newly) {
        setJustCompleted(newly)
        window.setTimeout(() => setJustCompleted(null), 700)
      }
    }
    prev.current = { week: range.start, done }
  }, [data.goals, data.logs, weekDate])

  const header = (
    <div className="top">
      <div>
        <h1>{isThisWeek ? 'This week' : `Week of ${fmtShort(week.start)}`}</h1>
        <div className="range">
          {fmtShort(week.start)} to {fmtShort(week.end)}
        </div>
      </div>
      <div className="nav">
        <button className="icon-btn" onClick={() => { onSelectDay(null); onChangeWeek(addDays(weekDate, -7)) }} aria-label="Previous week">
          ‹
        </button>
        <button className="icon-btn" onClick={() => { onSelectDay(null); onChangeWeek(addDays(weekDate, 7)) }} aria-label="Next week">
          ›
        </button>
      </div>
    </div>
  )

  if (data.goals.length === 0) {
    return (
      <>
        {header}
        <div className="empty">
          <h2>Set your first weekly goal</h2>
          <p>Pick something you want to do a few times a week, like gym 3 times. Then schedule the days you plan to do it.</p>
          <div className="stack">
            <button className="btn" onClick={onAddGoal}>
              Add a goal
            </button>
            <button className="btn ghost" onClick={actions.loadExample}>
              Load an example week
            </button>
          </div>
        </div>
      </>
    )
  }

  const view = selectedDay ? getDayView(selectedDay, data.sessions, data.logs) : null
  const dow = selectedDay ? weekdayIndex(selectedDay) : null

  return (
    <div className={`today-view ${selectedDay ? 'expanded' : 'compact'}`}>
      {header}
      {!isThisWeek && (
        <div className="jump">
          <button className="pill-btn" onClick={() => { onSelectDay(null); onChangeWeek(today) }}>
            Jump to this week
          </button>
        </div>
      )}

      <div className="goals">
        {data.goals.map((g) => {
          const p = getProgress(g, data.logs, week)
          const completedTypes = Array.from(
            data.logs
              .filter((l) => l.goalId === g.id && l.date >= week.start && l.date <= week.end && l.sessionType)
              .reduce((counts, l) => counts.set(l.sessionType!, (counts.get(l.sessionType!) ?? 0) + 1), new Map<string, number>()),
          )
          const isTimeOnly = g.targetPerWeek === 0 && p.minutesTarget !== undefined
          const minutesLeft = Math.max(0, (p.minutesTarget ?? 0) - p.minutesDone)
          const filledTimeSegments = Math.min(10, Math.floor((p.minutesDone / (p.minutesTarget ?? 1)) * 10))
          return (
            <div key={g.id} className={`goal ${p.complete ? 'complete' : ''} ${justCompleted === g.id ? 'just' : ''}`}>
              <div className="goal-head">
                <div className="goal-emoji">{g.emoji ?? '🎯'}</div>
                <div className="goal-name">{g.name}</div>
                <div className="goal-count">
                  {isTimeOnly ? `${fmtMinutes(minutesLeft)} left` : `${p.done}/${p.target}`}
                </div>
              </div>
              <div
                className="segs"
                role="img"
                aria-label={isTimeOnly ? `${fmtMinutes(p.minutesDone)} of ${fmtMinutes(p.minutesTarget ?? 0)} completed` : `${p.done} of ${p.target} done`}
              >
                {Array.from({ length: isTimeOnly ? 10 : g.targetPerWeek }, (_, i) => (
                  <div key={i} className={`seg ${i < (isTimeOnly ? filledTimeSegments : p.done) ? 'on' : ''}`} />
                ))}
              </div>
              {completedTypes.length > 0 && (
                <div className="completed-types" aria-label={`Completed session types: ${completedTypes.map(([type, count]) => `${type} ${count} time${count === 1 ? '' : 's'}`).join(', ')}`}>
                  {completedTypes.map(([type, count]) => (
                    <span key={type}>{type}{count > 1 ? ` ×${count}` : ''}</span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <WeekNote key={week.start} weekStart={week.start} initial={data.weekNotes[week.start] ?? ''} onSave={actions.saveWeekNote} />

      <div className="strip">
        {getWeekDates(weekDate).map((d, i) => {
          const n = data.logs.filter((l) => l.date === d).length
          return (
            <button
              key={d}
              className={`day ${d === selectedDay ? 'sel' : ''} ${d === today ? 'today' : ''}`}
              onClick={() => onSelectDay(d === selectedDay ? null : d)}
              aria-label={`${DAY_NAMES[i]} ${fmtShort(d)}, ${n} logged`}
            >
              <span className="l">{DAY_LETTERS[i]}</span>
              <span className="n">{parseDate(d).getUTCDate()}</span>
              <span className="dots">
                {Array.from({ length: Math.min(n, 3) }, (_, k) => (
                  <span key={k} className="dot" />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      {selectedDay && view && dow !== null && <>
      <div className="day-title">
        <h2>{DAY_NAMES[dow]}</h2>
        <span className="muted">
          {fmtShort(selectedDay)}
          {selectedDay === today ? ' · today' : ''}
        </span>
      </div>

      {view.planned.length > 0 && (
        <div className="list">
          {view.planned.map(({ session, log }) => {
            const g = goalById(session.goalId)
            if (!g) return null
            return (
              <button
                key={session.id}
                className={`row ${log ? 'done' : ''}`}
                onClick={() => actions.toggleSession(session.id, selectedDay)}
                aria-pressed={!!log}
              >
                <span className="check">
                  <CheckIcon />
                </span>
                <span className="row-main">
                  <div className="row-name">
                    {g.emoji} {g.name}{session.sessionType ? ` · ${session.sessionType}` : ''}
                  </div>
                  <div className="row-sub">
                    {log ? 'Done' : session.time ? `${fmtTime(session.time)}${session.endTime ? `–${fmtTime(session.endTime)}` : ''}` : ''}
                  </div>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {view.extra.length > 0 && (
        <>
          <div className="sub-h">{view.planned.length ? 'Also logged' : 'Logged'}</div>
          <div className="list">
            {view.extra.map((l) => {
              const g = goalById(l.goalId)
              if (!g) return null
              return (
                <div key={l.id} className="row done">
                  <span className="check">
                    <CheckIcon />
                  </span>
                  <span className="row-main">
                    <div className="row-name">
                      {g.emoji} {g.name}{l.sessionType ? ` · ${l.sessionType}` : ''}
                    </div>
                    <div className="row-sub">Done</div>
                  </span>
                  <button className="x" onClick={() => actions.removeLog(l.id)} aria-label={`Remove ${g.name} log`}>
                    <CloseIcon />
                  </button>
                </div>
              )
            })}
          </div>
        </>
      )}

      {view.planned.length === 0 && view.extra.length === 0 && (
        <p className="muted" style={{ margin: '0 2px 10px' }}>
          Nothing planned or logged for {DAY_NAMES[dow]}.
        </p>
      )}

      <button className="add-row" onClick={onOpenLog}>
        <PlusIcon /> Log something else
      </button>
      </>}
    </div>
  )
}
