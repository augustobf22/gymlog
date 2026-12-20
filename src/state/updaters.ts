import type { AppData, Block, Mesocycle, TrainingCycle } from '../domain'

/* Atualizadores imutáveis por id. Se o id não existir, devolvem o objeto sem mudar. */

export function mapCycle(
  data: AppData,
  cycleId: string,
  update: (cycle: TrainingCycle) => TrainingCycle,
): AppData {
  return {
    ...data,
    cycles: data.cycles.map((cycle) => (cycle.id === cycleId ? update(cycle) : cycle)),
  }
}

export function mapMesocycle(
  cycle: TrainingCycle,
  mesocycleId: string,
  update: (mesocycle: Mesocycle) => Mesocycle,
): TrainingCycle {
  return {
    ...cycle,
    mesocycles: cycle.mesocycles.map((mesocycle) =>
      mesocycle.id === mesocycleId ? update(mesocycle) : mesocycle,
    ),
  }
}

export function mapBlock(
  cycle: TrainingCycle,
  mesocycleId: string,
  blockId: string,
  update: (block: Block) => Block,
): TrainingCycle {
  return mapMesocycle(cycle, mesocycleId, (mesocycle) => ({
    ...mesocycle,
    blocks: mesocycle.blocks.map((block) => (block.id === blockId ? update(block) : block)),
  }))
}
