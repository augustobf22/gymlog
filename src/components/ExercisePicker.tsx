import { useEffect, useState } from 'react'
import type { Exercise, NewExercise } from '../domain'

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/**
 * Painel que sobe de baixo para escolher um exercício da biblioteca (ou criar um novo).
 * Os exercícios do grupo muscular da vaga aparecem primeiro.
 */
export function ExercisePicker({
  muscleGroup,
  exercises,
  selectedId,
  onPick,
  onCreate,
  onClose,
}: {
  muscleGroup: string
  exercises: Exercise[]
  selectedId: string | null
  onPick: (exercise: Exercise) => void
  /** Cria (ou reaproveita) o exercício na biblioteca e devolve o resultado. */
  onCreate: (input: NewExercise) => Exercise
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [newName, setNewName] = useState('')
  const [newEquipment, setNewEquipment] = useState('')

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const group = normalize(muscleGroup)
  const search = normalize(query)
  const visible = exercises
    .filter((exercise) => !exercise.archived)
    .filter((exercise) => normalize(`${exercise.name} ${exercise.muscleGroup}`).includes(search))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  const sameGroup = group ? visible.filter((item) => normalize(item.muscleGroup) === group) : []
  const others = visible.filter((item) => !sameGroup.includes(item))

  const renderItem = (exercise: Exercise) => (
    <li key={exercise.id}>
      <button
        type="button"
        className={`picker-item${exercise.id === selectedId ? ' selected' : ''}`}
        onClick={() => onPick(exercise)}
      >
        <strong>{exercise.name}</strong>
        <small>{[exercise.muscleGroup, exercise.equipment].filter(Boolean).join(' · ')}</small>
      </button>
    </li>
  )

  const create = () => {
    if (!newName.trim()) return
    onPick(onCreate({ name: newName, muscleGroup, equipment: newEquipment }))
  }

  return (
    <div className="sheet-overlay" role="presentation" onClick={onClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Escolher exercício"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sheet-header">
          <div>
            <span className="cycle-label">Exercício</span>
            <h2>{muscleGroup.trim() || 'Escolher exercício'}</h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </header>

        <input
          className="sheet-search"
          type="search"
          placeholder="Buscar exercício"
          aria-label="Buscar exercício"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        <div className="sheet-list">
          {sameGroup.length > 0 && (
            <>
              <h3>{muscleGroup}</h3>
              <ul>{sameGroup.map(renderItem)}</ul>
            </>
          )}
          {others.length > 0 && (
            <>
              <h3>{sameGroup.length > 0 ? 'Outros' : 'Todos'}</h3>
              <ul>{others.map(renderItem)}</ul>
            </>
          )}
          {visible.length === 0 && (
            <p className="sheet-empty">Nenhum exercício encontrado. Crie um novo abaixo.</p>
          )}
        </div>

        <div className="sheet-create">
          <h3>Novo exercício</h3>
          <input
            type="text"
            placeholder="Nome do exercício"
            aria-label="Nome do novo exercício"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
          />
          <input
            type="text"
            placeholder="Equipamento (opcional)"
            aria-label="Equipamento do novo exercício"
            value={newEquipment}
            onChange={(event) => setNewEquipment(event.target.value)}
          />
          <button
            type="button"
            className="primary-action"
            disabled={!newName.trim()}
            onClick={create}
          >
            Criar e usar
          </button>
        </div>
      </section>
    </div>
  )
}
