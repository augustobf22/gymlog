import { describe, expect, it } from 'vitest'
import { planMove, type Route } from './routes'

const home: Route = { name: 'home' }
const start: Route = { name: 'start' }
const cycle: Route = { name: 'cycle', cycleId: 'c1' }

describe('planMove', () => {
  it('empilha uma tela nova', () => {
    expect(planMove([home], start)).toEqual({ type: 'push', trail: [home, start] })
  })

  it('volta no histórico quando a tela já está no caminho', () => {
    expect(planMove([home, start, cycle], home)).toEqual({ type: 'back', delta: -2, trail: [home] })
  })

  it('não duplica a tela atual', () => {
    expect(planMove([home, start], start)).toEqual({ type: 'replace', trail: [home, start] })
  })

  it('substitui a tela atual quando pedido', () => {
    const form: Route = { name: 'cycle-form' }
    expect(planMove([start, form], cycle, true)).toEqual({ type: 'replace', trail: [start, cycle] })
  })
})
