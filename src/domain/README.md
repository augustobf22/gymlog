# Modelo de dados (versão 2)

Tudo aqui é TypeScript puro, sem React. O app lê e grava este formato em `gymlog:data`
(`src/state/useAppData.ts`); os dados do formato antigo são migrados automaticamente na primeira abertura.

## Hierarquia

```
Ciclo (TrainingCycle)
├── deload: DeloadTemplate | null     ← único por ciclo, compartilhado por todos os blocos
└── Mesociclo
    └── Bloco
        ├── workouts: Workout[]       ← treinos da semana, definidos UMA vez
        │   └── slots: Slot[]         ← vagas: grupo muscular + (livre | fixa)
        ├── weeks: Prescription[]     ← progressão: 1 prescrição por semana de trabalho
        └── deload: boolean           ← se termina com a semana de deload do ciclo
```

- **Prescrição** (`reps[]`, `reserveReps[]`, `restSeconds`) pertence à **semana** e vale para todos os
  exercícios de todos os treinos dela. O tamanho de `reps` é o número de séries.
- **Vaga livre**: o exercício é escolhido na hora do treino; `exerciseId` guarda a última escolha.
  **Vaga fixa**: sempre o mesmo exercício.
- **Duração e frequência são calculadas** (`blockWeekCount`, `cycleWeekCount`, `workouts.length`), não digitadas.

## O que foi executado fica separado do plano

`Run` (uma execução do ciclo) → `WorkoutSession` (um treino feito, pulado ou em andamento) →
`LoggedExercise` → `LoggedSet`. A sessão guarda uma cópia do nome do treino e aponta para o
exercício da biblioteca (`Exercise`), que é arquivado, nunca apagado.

## Arquivos

| Arquivo | Função |
| --- | --- |
| `types.ts` | Todos os tipos. |
| `factories.ts` | `newId`, `createBlock`, `createDeloadTemplate`, etc. |
| `edit.ts` | Edição pura do plano: `resizeWeeks`, `resizeWorkouts`, `resizeSeries`, `moveItem`, `findOrCreateExercise`. |
| `text.ts` | `slug`: normaliza texto (sem acentos/maiúsculas) para comparar nomes. |
| `plan.ts` | Contagem de semanas, `flattenPlan`, `getPlanProgress` (próximo treino e barra de progresso), `planIssues`. |
| `validate.ts` | Guardas de tipo para validar o que vem do `localStorage`. |
| `legacy.ts` | Tipos e leitura do formato antigo. |
| `migrate.ts` | Formato antigo → modelo novo (determinística, sem perda de duração). |
| `storage.ts` | `loadAppData` / `saveAppData` (`gymlog:data`), com migração automática. |

## Migração do formato antigo

- Cada mesociclo antigo vira **um bloco** com as mesmas semanas (a duração total não muda). Sem deload.
- Exercício com nome vira vaga **fixa**; sem nome vira vaga **livre**.
- Se as semanas tinham treinos diferentes, vale a estrutura da primeira semana com exercícios e o
  `MigrationReport` traz um aviso.
- Carga e "concluído" dos exercícios antigos não viram histórico: a primeira carga > 0 vira `initialWeight`.
- As chaves antigas **nunca são alteradas nem apagadas**, então dá para voltar atrás.

## Testes

`npm test` (vitest). Os dados de exemplo no formato antigo estão em `fixtures.ts`.
