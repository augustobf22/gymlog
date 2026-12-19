import { useState } from 'react'
import './App.css'
import './styles/plan.css'

import {
  createBlock,
  createCycle,
  createDeloadTemplate,
  createMesocycle,
  createWorkout,
  findOrCreateExercise,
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
import { DeloadScreen } from './screens/DeloadScreen'
import { MesocycleScreen } from './screens/MesocycleScreen'
import { StartScreen } from './screens/StartScreen'
import { WorkoutEditorScreen } from './screens/WorkoutEditorScreen'
import type { Route } from './state/routes'
import { mapBlock, mapCycle, mapMesocycle } from './state/updaters'
import { useAppData } from './state/useAppData'

export default function App() {
  const { data, message, commit, getData } = useAppData()
  const [route, setRoute] = useState<Route>({ name: 'start' })

  /* ---------- Escrita (cada alteração já é gravada) ---------- */

  const updateCycle = (cycleId: string, update: (cycle: TrainingCycle) => TrainingCycle) =>
    commit((current) => mapCycle(current, cycleId, update))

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

  if (route.name === 'cycle-form') {
    return (
      <CycleFormScreen
        onBack={() => setRoute({ name: 'start' })}
        onConfirm={(name) => {
          const created = createCycle(name)
          commit((current) => ({ ...current, cycles: [...current.cycles, created] }))
          setRoute({ name: 'cycle', cycleId: created.id })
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
          onBack={() =>
            setRoute({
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
          onBack={() => setRoute({ name: 'deload', cycleId: cycle.id })}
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
            ? setRoute({
                name: 'block',
                cycleId: cycle.id,
                mesocycleId: originMesocycle.id,
                blockId: originBlock.id,
              })
            : setRoute({ name: 'cycle', cycleId: cycle.id })
        }
        onCreate={() =>
          updateCycle(cycle.id, (current) => ({ ...current, deload: createDeloadTemplate() }))
        }
        onChange={(deload: DeloadTemplate) =>
          updateCycle(cycle.id, (current) => ({ ...current, deload }))
        }
        onOpenWorkout={(workoutId) => setRoute({ name: 'deload-workout', cycleId: cycle.id, workoutId })}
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
          onBack={() => setRoute({ name: 'mesocycle', cycleId: cycle.id, mesocycleId: mesocycle.id })}
          onChange={(next) => updateBlock(cycle.id, mesocycle.id, block.id, () => next)}
          onOpenWorkout={(workoutId) =>
            setRoute({
              name: 'workout',
              cycleId: cycle.id,
              mesocycleId: mesocycle.id,
              blockId: block.id,
              workoutId,
            })
          }
          onOpenDeload={() =>
            setRoute({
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
          onBack={() => setRoute({ name: 'cycle', cycleId: cycle.id })}
          onRename={(name) =>
            updateCycle(cycle.id, (current) =>
              mapMesocycle(current, mesocycle.id, (item) => ({ ...item, name })),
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
            setRoute({
              name: 'block',
              cycleId: cycle.id,
              mesocycleId: mesocycle.id,
              blockId: created.id,
            })
          }}
          onOpenBlock={(blockId) =>
            setRoute({ name: 'block', cycleId: cycle.id, mesocycleId: mesocycle.id, blockId })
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
        onBack={() => setRoute({ name: 'start' })}
        onRename={(name) => updateCycle(cycle.id, (current) => ({ ...current, name }))}
        onAddMesocycle={() => {
          const created = createMesocycle(`Mesociclo ${cycle.mesocycles.length + 1}`)
          updateCycle(cycle.id, (current) => ({
            ...current,
            mesocycles: [...current.mesocycles, created],
          }))
          setRoute({ name: 'mesocycle', cycleId: cycle.id, mesocycleId: created.id })
        }}
        onOpenMesocycle={(mesocycleId) =>
          setRoute({ name: 'mesocycle', cycleId: cycle.id, mesocycleId })
        }
        onDeleteMesocycle={(mesocycleId) => {
          const target = cycle.mesocycles.find((item) => item.id === mesocycleId)
          if (!target || !window.confirm(`Excluir o mesociclo "${target.name}"?`)) return
          updateCycle(cycle.id, (current) => ({
            ...current,
            mesocycles: current.mesocycles.filter((item) => item.id !== mesocycleId),
          }))
        }}
        onOpenDeload={() => setRoute({ name: 'deload', cycleId: cycle.id })}
        onDone={() => {
          updateCycle(cycle.id, (current) => ({ ...current, name: current.name.trim() || 'MAX' }))
          setRoute({ name: 'start' })
        }}
      />
    )
  }

  return (
    <StartScreen
      cycles={data.cycles}
      message={message}
      onCreate={() => setRoute({ name: 'cycle-form' })}
      onOpenCycle={(cycleId) => setRoute({ name: 'cycle', cycleId })}
    />
  )
}
