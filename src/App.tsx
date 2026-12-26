import { useCallback, useEffect, useState, type ReactElement } from 'react'
import './App.css'
import './styles/plan.css'
import './styles/theme.css'

import {
  createBlock,
  createCycle,
  createDeloadTemplate,
  createMesocycle,
  activeRun,
  createRun,
  createWorkout,
  moveItem,
  findOrCreateExercise,
  finishSession,
  flattenPlan,
  planIssues,
  rememberSlotChoices,
  skipStep,
  startSession,
  syncOpenSessions,
  stepForSession,
  findActiveSession,
  duplicateWorkout,
  MAX_WORKOUTS_PER_WEEK,
  type PlanStep,
  type WorkoutSession,
  type Block,
  type DeloadTemplate,
  type Exercise,
  type NewExercise,
  type TrainingCycle,
  type Workout,
} from './domain'
import { BlockScreen } from './screens/BlockScreen'
import { CycleFormScreen } from './screens/CycleFormScreen'
import { CycleScreen } from './screens/CycleScreen'
import {
  applyTheme,
  loadThemePreference,
  resolveTheme,
  saveThemePreference,
  type ThemePreference,
} from './state/theme'
import { MenuContext } from './components/MenuContext'
import { MenuDrawer } from './components/MenuDrawer'
import { CalendarScreen } from './screens/CalendarScreen'
import { BackupScreen } from './screens/BackupScreen'
import { ExerciseScreen } from './screens/ExerciseScreen'
import { ExercisesScreen } from './screens/ExercisesScreen'
import { ChecklistScreen } from './screens/ChecklistScreen'
import { HomeScreen } from './screens/HomeScreen'
import { SessionScreen } from './screens/SessionScreen'
import { DeloadScreen } from './screens/DeloadScreen'
import { MesocycleScreen } from './screens/MesocycleScreen'
import { StartScreen } from './screens/StartScreen'
import { WorkoutEditorScreen } from './screens/WorkoutEditorScreen'
import type { Route } from './state/routes'
import { mapBlock, mapCycle, mapMesocycle } from './state/updaters'
import { useAppData } from './state/useAppData'
import { useRoute } from './state/useRoute'

export default function App() {
  const { data, message, commit, getData } = useAppData()
  const [route, navigate] = useRoute(() =>
    activeRun(data.runs) ? { name: 'home' } : { name: 'start' },
  )
  // Referência de "agora" para textos como "ontem"; atualizada a cada troca de tela.
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [menuOpen, setMenuOpen] = useState(false)
  const [themePref, setThemePref] = useState<ThemePreference>(loadThemePreference)
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => applyTheme(resolveTheme(themePref, query.matches))
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [themePref])
  const changeTheme = (next: ThemePreference) => {
    saveThemePreference(next)
    setThemePref(next)
  }
  const go = useCallback(
    (next: Route, options?: { replace?: boolean }) => {
      setNowMs(Date.now())
      navigate(next, options)
    },
    [navigate],
  )

  /* ---------- Escrita (cada alteração já é gravada) ---------- */

  const updateCycle = (cycleId: string, update: (cycle: TrainingCycle) => TrainingCycle) =>
    commit((current) => syncOpenSessions(mapCycle(current, cycleId, update)))

  const updateBlock = (
    cycleId: string,
    mesocycleId: string,
    blockId: string,
    update: (block: Block) => Block,
  ) => updateCycle(cycleId, (cycle) => mapBlock(cycle, mesocycleId, blockId, update))

  const createExercise = (input: NewExercise): Exercise => {
    const result = findOrCreateExercise(getData().exercises, input)
    commit((current) => ({ ...current, exercises: result.exercises }))
    return result.exercise
  }

  /* ---------- Execução ---------- */

  const startRun = (cycleId: string) => {
    commit((current) => ({ ...current, runs: [...current.runs, createRun(cycleId, new Date().toISOString())] }))
    go({ name: 'home' })
  }

  const startWorkout = (step: PlanStep) => {
    const current = getData()
    const run = activeRun(current.runs)
    if (!run) return
    const open = findActiveSession(current.sessions, run.id)
    if (open && open.position.workoutId === step.position.workoutId && open.workoutName === step.workout.name) {
      go({ name: 'session', sessionId: open.id })
      return
    }
    const session = startSession({
      run,
      step,
      exercises: current.exercises,
      sessions: current.sessions,
      now: new Date().toISOString(),
    })
    commit((state) => ({ ...state, sessions: [...state.sessions, session] }))
    go({ name: 'session', sessionId: session.id })
  }

  const updateSession = (next: WorkoutSession) =>
    commit((current) => ({
      ...current,
      sessions: current.sessions.map((item) => (item.id === next.id ? next : item)),
    }))

  const completeSession = (sessionId: string) => {
    const session = getData().sessions.find((item) => item.id === sessionId)
    if (!session) return
    const done = finishSession(session, new Date().toISOString())
    commit((current) => ({
      ...current,
      sessions: current.sessions.map((item) => (item.id === done.id ? done : item)),
      cycles: current.cycles.map((item) => (item.id === done.cycleId ? rememberSlotChoices(item, done) : item)),
    }))
    go({ name: 'home' })
  }

  const discardSession = (sessionId: string) => {
    if (!window.confirm('Descartar este treino? As séries registradas serão perdidas.')) return
    commit((current) => ({ ...current, sessions: current.sessions.filter((item) => item.id !== sessionId) }))
    go({ name: 'home' })
  }

  const skipWorkout = (step: PlanStep) => {
    if (!window.confirm(`Pular o treino "${step.workout.name}"?`)) return
    const run = activeRun(getData().runs)
    if (!run) return
    const skipped = skipStep(run, step, new Date().toISOString())
    commit((current) => ({ ...current, sessions: [...current.sessions, skipped] }))
  }

  const finishRun = () => {
    const run = activeRun(getData().runs)
    if (!run) return
    commit((current) => ({
      ...current,
      runs: current.runs.map((item) =>
        item.id === run.id ? { ...item, finishedAt: new Date().toISOString() } : item,
      ),
    }))
  }

  const replaceWorkout = (workouts: Workout[], next: Workout) =>
    workouts.map((workout) => (workout.id === next.id ? next : workout))

  /* ---------- Resolução da tela atual a partir dos ids ---------- */

  const cycle =
    'cycleId' in route ? data.cycles.find((item) => item.id === route.cycleId) : undefined
  const mesocycle =
    cycle && 'mesocycleId' in route
      ? cycle.mesocycles.find((item) => item.id === route.mesocycleId)
      : undefined
  const block =
    mesocycle && 'blockId' in route
      ? mesocycle.blocks.find((item) => item.id === route.blockId)
      : undefined

  const renderScreen = (): ReactElement => {
  if (route.name === 'checklist') {
    const run = activeRun(data.runs)
    const runCycle = run ? (data.cycles.find((item) => item.id === run.cycleId) ?? null) : null
    return (
      <ChecklistScreen
        cycle={runCycle}
        runId={runCycle && run ? run.id : null}
        sessions={data.sessions}
        exercises={data.exercises}
        onBack={() => go({ name: 'home' })}
      />
    )
  }

  if (route.name === 'calendar') {
    return (
      <CalendarScreen
        cycles={data.cycles}
        sessions={data.sessions}
        exercises={data.exercises}
        nowMs={nowMs}
        onOpenExercise={(exerciseId) => go({ name: 'exercise', exerciseId, from: 'calendar' })}
        onBack={() => go({ name: 'home' })}
      />
    )
  }

  if (route.name === 'backup') {
    return (
      <BackupScreen
        data={data}
        nowMs={nowMs}
        onBack={() => go({ name: 'home' })}
        onImport={(imported) => {
          // Cópia de segurança dos dados atuais antes de substituir.
          try {
            window.localStorage.setItem('gymlog:backup:before-import', JSON.stringify(getData()))
          } catch {
            // sem espaço: segue sem a cópia extra
          }
          commit(() => imported)
          go({ name: activeRun(imported.runs) ? 'home' : 'start' })
        }}
      />
    )
  }

  if (route.name === 'exercises') {
    return (
      <ExercisesScreen
        sessions={data.sessions}
        exercises={data.exercises}
        nowMs={nowMs}
        onOpen={(exerciseId) => go({ name: 'exercise', exerciseId, from: 'exercises' })}
        onBack={() => go({ name: 'home' })}
      />
    )
  }

  if (route.name === 'exercise') {
    return (
      <ExerciseScreen
        key={route.exerciseId}
        exercise={data.exercises.find((item) => item.id === route.exerciseId)}
        sessions={data.sessions}
        backLabel={route.from === 'calendar' ? 'Calendário' : 'Evolução'}
        onBack={() => go({ name: route.from })}
      />
    )
  }

  if (route.name === 'home') {
    const run = activeRun(data.runs)
    const runCycle = run ? (data.cycles.find((item) => item.id === run.cycleId) ?? null) : null
    return (
      <HomeScreen
        cycle={runCycle}
        run={runCycle ? run : null}
        sessions={data.sessions}
        exercises={data.exercises}
        nowMs={nowMs}
        message={message}
        onNavigate={(tab) => go(tab === 'plan' ? { name: 'start' } : { name: 'home' })}
        onStart={startWorkout}
        onResume={(session) => go({ name: 'session', sessionId: session.id })}
        onSkip={skipWorkout}
        onFinishRun={finishRun}
        onOpenChecklist={() => go({ name: 'checklist' })}
        onOpenCalendar={() => go({ name: 'calendar' })}
      />
    )
  }

  if (route.name === 'session') {
    const session = data.sessions.find((item) => item.id === route.sessionId)
    const sessionCycle = session ? data.cycles.find((item) => item.id === session.cycleId) : undefined
    if (session && session.status === 'in-progress') {
      return (
        <SessionScreen
          key={session.id}
          session={session}
          step={sessionCycle ? stepForSession(flattenPlan(sessionCycle), session) : undefined}
          exercises={data.exercises}
          allSessions={data.sessions}
          onChange={updateSession}
          onCreateExercise={createExercise}
          onFinish={() => completeSession(session.id)}
          onDiscard={() => discardSession(session.id)}
          onBack={() => go({ name: 'home' })}
        />
      )
    }
  }

  if (route.name === 'cycle-form') {
    return (
      <CycleFormScreen
        onBack={() => go({ name: 'start' })}
        onConfirm={(name) => {
          const created = createCycle(name)
          commit((current) => ({ ...current, cycles: [...current.cycles, created] }))
          go({ name: 'cycle', cycleId: created.id }, { replace: true })
        }}
      />
    )
  }

  /* Workout de um bloco */
  if (route.name === 'workout' && cycle && mesocycle && block) {
    const workout = block.workouts.find((item) => item.id === route.workoutId)
    if (workout) {
      return (
        <WorkoutEditorScreen
          key={workout.id}
          workout={workout}
          exercises={data.exercises}
          backLabel={block.name || 'Bloco'}
          eyebrow="TREINO · EDIÇÃO"
          defaultSets={block.weeks[0]?.reps.length ?? 1}
          auxiliarySets={(block.weeks[0]?.auxiliary ?? block.weeks[0])?.reps.length ?? 1}
          onDuplicate={
            block.workouts.length >= MAX_WORKOUTS_PER_WEEK
              ? undefined
              : () => {
                  const copy = duplicateWorkout(workout)
                  updateBlock(cycle.id, mesocycle.id, block.id, (current) => {
                    const at = current.workouts.findIndex((item) => item.id === workout.id)
                    const workouts = [...current.workouts]
                    workouts.splice(at + 1, 0, copy)
                    return { ...current, workouts }
                  })
                  go({
                    name: 'workout',
                    cycleId: cycle.id,
                    mesocycleId: mesocycle.id,
                    blockId: block.id,
                    workoutId: copy.id,
                  }, { replace: true })
                }
          }
          onBack={() =>
            go({
              name: 'block',
              cycleId: cycle.id,
              mesocycleId: mesocycle.id,
              blockId: block.id,
            })
          }
          onChange={(next) =>
            updateBlock(cycle.id, mesocycle.id, block.id, (current) => ({
              ...current,
              workouts: replaceWorkout(current.workouts, next),
            }))
          }
          onCreateExercise={createExercise}
        />
      )
    }
  }

  /* Workout do deload */
  if (route.name === 'deload-workout' && cycle?.deload) {
    const workout = cycle.deload.workouts.find((item) => item.id === route.workoutId)
    if (workout) {
      return (
        <WorkoutEditorScreen
          key={workout.id}
          workout={workout}
          exercises={data.exercises}
          backLabel="Template de deload"
          eyebrow="DELOAD · TREINO FULL BODY"
          defaultSets={cycle.deload.prescription.reps.length}
          onDuplicate={() => {
            const copy = duplicateWorkout(workout)
            updateCycle(cycle.id, (current) => {
              if (!current.deload) return current
              const at = current.deload.workouts.findIndex((item) => item.id === workout.id)
              const workouts = [...current.deload.workouts]
              workouts.splice(at + 1, 0, copy)
              return { ...current, deload: { ...current.deload, workouts } }
            })
            go({ name: 'deload-workout', cycleId: cycle.id, workoutId: copy.id }, { replace: true })
          }}
          onBack={() => go({ name: 'deload', cycleId: cycle.id })}
          onChange={(next) =>
            updateCycle(cycle.id, (current) =>
              current.deload
                ? {
                    ...current,
                    deload: {
                      ...current.deload,
                      workouts: replaceWorkout(current.deload.workouts, next),
                    },
                  }
                : current,
            )
          }
          onCreateExercise={createExercise}
        />
      )
    }
  }

  /* Template de deload */
  if ((route.name === 'deload' || route.name === 'deload-workout') && cycle) {
    const fromBlock = route.name === 'deload' ? route.fromBlock : undefined
    const originMesocycle = fromBlock
      ? cycle.mesocycles.find((item) => item.id === fromBlock.mesocycleId)
      : undefined
    const originBlock = originMesocycle?.blocks.find((item) => item.id === fromBlock?.blockId)

    return (
      <DeloadScreen
        cycleName={cycle.name}
        deload={cycle.deload}
        backLabel={originBlock ? originBlock.name || 'Bloco' : `Ciclo ${cycle.name}`}
        onBack={() =>
          originBlock && originMesocycle
            ? go({
                name: 'block',
                cycleId: cycle.id,
                mesocycleId: originMesocycle.id,
                blockId: originBlock.id,
              })
            : go({ name: 'cycle', cycleId: cycle.id })
        }
        onCreate={() =>
          updateCycle(cycle.id, (current) => ({ ...current, deload: createDeloadTemplate() }))
        }
        onChange={(deload: DeloadTemplate) =>
          updateCycle(cycle.id, (current) => ({ ...current, deload }))
        }
        onOpenWorkout={(workoutId) => go({ name: 'deload-workout', cycleId: cycle.id, workoutId })}
      />
    )
  }

  /* Bloco */
  if (route.name === 'block' || route.name === 'workout') {
    if (cycle && mesocycle && block) {
      return (
        <BlockScreen
          key={block.id}
          cycle={cycle}
          mesocycle={mesocycle}
          block={block}
          onBack={() => go({ name: 'mesocycle', cycleId: cycle.id, mesocycleId: mesocycle.id })}
          onChange={(next) => updateBlock(cycle.id, mesocycle.id, block.id, () => next)}
          onOpenWorkout={(workoutId) =>
            go({
              name: 'workout',
              cycleId: cycle.id,
              mesocycleId: mesocycle.id,
              blockId: block.id,
              workoutId,
            })
          }
          onOpenDeload={() =>
            go({
              name: 'deload',
              cycleId: cycle.id,
              fromBlock: { mesocycleId: mesocycle.id, blockId: block.id },
            })
          }
        />
      )
    }
  }

  /* Mesociclo */
  if (route.name === 'mesocycle' || route.name === 'block' || route.name === 'workout') {
    if (cycle && mesocycle) {
      return (
        <MesocycleScreen
          key={mesocycle.id}
          cycleName={cycle.name}
          mesocycle={mesocycle}
          onBack={() => go({ name: 'cycle', cycleId: cycle.id })}
          onRename={(name) =>
            updateCycle(cycle.id, (current) =>
              mapMesocycle(current, mesocycle.id, (item) => ({ ...item, name })),
            )
          }
          onMoveBlock={(from, to) =>
            updateCycle(cycle.id, (current) =>
              mapMesocycle(current, mesocycle.id, (item) => ({
                ...item,
                blocks: moveItem(item.blocks, from, to),
              })),
            )
          }
          onAddBlock={() => {
            const created = createBlock(`Bloco ${mesocycle.blocks.length + 1}`, [
              createWorkout('Treino 1'),
              createWorkout('Treino 2'),
              createWorkout('Treino 3'),
            ])
            updateCycle(cycle.id, (current) =>
              mapMesocycle(current, mesocycle.id, (item) => ({
                ...item,
                blocks: [...item.blocks, created],
              })),
            )
            go({
              name: 'block',
              cycleId: cycle.id,
              mesocycleId: mesocycle.id,
              blockId: created.id,
            })
          }}
          onOpenBlock={(blockId) =>
            go({ name: 'block', cycleId: cycle.id, mesocycleId: mesocycle.id, blockId })
          }
          onDeleteBlock={(blockId) => {
            const target = mesocycle.blocks.find((item) => item.id === blockId)
            if (!target || !window.confirm(`Excluir o bloco "${target.name}"?`)) return
            updateCycle(cycle.id, (current) =>
              mapMesocycle(current, mesocycle.id, (item) => ({
                ...item,
                blocks: item.blocks.filter((candidate) => candidate.id !== blockId),
              })),
            )
          }}
        />
      )
    }
  }

  /* Ciclo */
  if (cycle && route.name !== 'start') {
    return (
      <CycleScreen
        key={cycle.id}
        cycle={cycle}
        message={message}
        onBack={() => go({ name: 'start' })}
        onRename={(name) => updateCycle(cycle.id, (current) => ({ ...current, name }))}
        onAddMesocycle={() => {
          const created = createMesocycle(`Mesociclo ${cycle.mesocycles.length + 1}`)
          updateCycle(cycle.id, (current) => ({
            ...current,
            mesocycles: [...current.mesocycles, created],
          }))
          go({ name: 'mesocycle', cycleId: cycle.id, mesocycleId: created.id })
        }}
        onOpenMesocycle={(mesocycleId) =>
          go({ name: 'mesocycle', cycleId: cycle.id, mesocycleId })
        }
        onDeleteMesocycle={(mesocycleId) => {
          const target = cycle.mesocycles.find((item) => item.id === mesocycleId)
          if (!target || !window.confirm(`Excluir o mesociclo "${target.name}"?`)) return
          updateCycle(cycle.id, (current) => ({
            ...current,
            mesocycles: current.mesocycles.filter((item) => item.id !== mesocycleId),
          }))
        }}
        onMoveMesocycle={(from, to) =>
          updateCycle(cycle.id, (current) => ({
            ...current,
            mesocycles: moveItem(current.mesocycles, from, to),
          }))
        }
        onOpenDeload={() => go({ name: 'deload', cycleId: cycle.id })}
        issues={planIssues(cycle)}
        hasActiveRun={activeRun(data.runs, cycle.id) !== null}
        onStartRun={() => startRun(cycle.id)}
        onOpenHome={() => go({ name: 'home' })}
        onDone={() => {
          updateCycle(cycle.id, (current) => ({ ...current, name: current.name.trim() || 'MAX' }))
          go({ name: 'start' })
        }}
      />
    )
  }

  return (
    <StartScreen
      cycles={data.cycles}
      message={message}
      onCreate={() => go({ name: 'cycle-form' })}
      onOpenCycle={(cycleId) => go({ name: 'cycle', cycleId })}
      onNavigate={(tab) => go(tab === 'home' ? { name: 'home' } : { name: 'start' })}
    />
  )
  }

  const menuItems = [
    { id: 'home', label: 'Hoje', hint: 'Próximo treino e progresso' },
    { id: 'checklist', label: 'Treinos do ciclo', hint: 'O que já foi feito e o que falta' },
    { id: 'calendar', label: 'Calendário', hint: 'Histórico dos treinos feitos' },
    { id: 'exercises', label: 'Evolução', hint: 'Gráfico de carga por exercício' },
    { id: 'backup', label: 'Backup', hint: 'Exportar e restaurar seus dados' },
    { id: 'start', label: 'Plano', hint: 'Montar e editar ciclos' },
  ]

  return (
    <MenuContext.Provider value={() => setMenuOpen(true)}>
      {renderScreen()}
      {menuOpen && (
        <MenuDrawer
          items={menuItems}
          themePreference={themePref}
          onThemeChange={changeTheme}
          onClose={() => setMenuOpen(false)}
          onSelect={(id) => {
            setMenuOpen(false)
            go({ name: id } as Route)
          }}
        />
      )}
    </MenuContext.Provider>
  )
}
