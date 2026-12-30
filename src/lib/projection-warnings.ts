import type { ActiveReminder, ProjectionResult, Warning } from 'firefly-cashflow-engine'
import { monthLabel } from './projection-rows'

export const CASH_CODES = ['shortCashBeforeIncome', 'insufficientFunds']
export const TOTAL_CODES = ['shortBeforeIncome', 'negativeBalance', 'negativeBalanceAtMax']
/** Listed one by one in the cash shortfall group: an account can be short even when the total cash is not. */
const TRANSFER_SHORT_CODE = 'transferShort'
const DERIVED_CODES = new Set([...CASH_CODES, ...TOTAL_CODES, 'overdraft', 'topUpNeeded'])

export interface NegativeRun {
  from: string
  to: string
  /** Worst (lowest) value of the run. */
  worst: number
  worstMonth: string
  /** Indexes into `result.months`. */
  indexes: number[]
  /** Original engine messages that fall within the run. */
  messages: string[]
  accounts: string[]
}

/** Runs of consecutive months where `values[i] < 0`. */
function runsOf(months: string[], values: number[]): { idx: number[] }[] {
  const runs: { idx: number[] }[] = []
  let cur: number[] | null = null
  for (let i = 0; i < months.length; i++) {
    if ((values[i] ?? 0) < 0) {
      if (!cur) {
        cur = []
        runs.push({ idx: cur })
      }
      cur.push(i)
    } else {
      cur = null
    }
  }
  return runs
}

function buildRuns(
  result: ProjectionResult,
  values: number[],
  codes: string[],
  accountsOf: (idx: number[], months: Set<string>) => string[],
): NegativeRun[] {
  return runsOf(result.months, values).map(({ idx }) => {
    const monthSet = new Set(idx.map((i) => result.months[i]))
    let worstI = idx[0]
    for (const i of idx) if (values[i] < values[worstI]) worstI = i
    const messages = [
      ...new Set(
        result.warnings.filter((w) => codes.includes(w.code) && w.month && monthSet.has(w.month)).map((w) => w.message),
      ),
    ]
    return {
      from: result.months[idx[0]],
      to: result.months[idx[idx.length - 1]],
      worst: values[worstI],
      worstMonth: result.months[worstI],
      indexes: idx,
      messages,
      accounts: accountsOf(idx, monthSet),
    }
  })
}

export function cashShortfallRuns(result: ProjectionResult): NegativeRun[] {
  const rows = result.accountBalances?.rows ?? []
  return buildRuns(result, result.cashBeforeIncome.value, CASH_CODES, (idx, months) => {
    const names = rows
      .filter((a) => a.kind !== 'card' && idx.some((i) => (a.minBeforeIncomePrimary[i] ?? 0) < 0))
      .map((a) => a.name)
    if (names.length > 0) return names
    const fallback = result.warnings
      .filter((w) => w.code === 'insufficientFunds' && w.accountId && w.month && months.has(w.month))
      .map((w) => rows.find((a) => a.id === w.accountId)?.name ?? (w.accountId as string))
    return [...new Set(fallback)]
  })
}

export function totalBelowZeroRuns(result: ProjectionResult): NegativeRun[] {
  return buildRuns(result, result.minBeforeIncome.value, TOTAL_CODES, () => [])
}

/** Text of a warning: the budget warnings (engine 0.19.0) in Spanish, any other keeps the engine's message. */
export function warningMessage(w: Warning): string {
  const b = w.budget ?? '?'
  const c = w.category ?? '?'
  const item = w.itemId ? ` ${w.itemId}` : ''
  switch (w.code) {
    case 'budgetWithoutLimit':
      return `El presupuesto ${b} no tiene límite ni auto-presupuesto mensual${w.month ? ` en ${monthLabel(w.month)}` : ''}: su plan es 0`
    case 'budgetPeriodUnsupported':
      return `El presupuesto ${b} tiene un auto-presupuesto que no es mensual: solo se admite el mensual, se trata como si no lo tuviera`
    case 'memberWithoutBudget':
      return `${w.count ?? '?'} movimiento(s) de ${c} este mes no tienen presupuesto: se cuentan en ${b}`
    case 'memberOtherBudget':
      return `${w.count ?? '?'} movimiento(s) de ${c} este mes llevan el presupuesto ${b}: se cuentan allí`
    case 'memberOverrideIgnored':
      return `El ajuste${item} sobre la categoría ${c} se ignora porque pertenece al presupuesto ${b}: sobrescribe el presupuesto`
    case 'memberAmbiguous':
      return `${c}: ${w.count ?? '?'} de ${w.total ?? '?'} movimientos con ${b}; no se agrupa`
    case 'memberByVotesOnly':
      return `${c} entró en el grupo ${b} solo por sus movimientos, sin regla set_budget ni entrada en budgetGroups que lo respalde: ya no se proyecta por separado`
    case 'inactiveBudget':
      return `${w.count ?? '?'} movimiento(s) de ${c} este mes llevan el presupuesto ${b}, que no es un presupuesto activo de Firefly (inactivo o borrado): se cuentan en su grupo o en la categoría`
    case 'budgetsUnavailable':
      return 'No se pudieron cargar los presupuestos, sus límites o las reglas de Firefly: el gasto variable se proyecta solo por categoría'
    case 'unknownBudget':
      return `El ajuste${item} nombra el presupuesto ${b}, que no es un presupuesto activo de Firefly: se ignora`
    default:
      return w.message
  }
}

/** Scheduled transfers whose source account does not have enough money, deduped by message. */
export function transferShortWarnings(warnings: Warning[]): Warning[] {
  return [...new Map(warnings.filter((w) => w.code === TRANSFER_SHORT_CODE).map((w) => [w.message, w])).values()]
}

/** Warnings not covered by the cash shortfall and below-zero groups, deduped by message. */
export function toCheckWarnings(warnings: Warning[]): Warning[] {
  const seen = new Set<string>()
  const out: Warning[] = []
  for (const w of warnings) {
    const text = warningMessage(w)
    if (DERIVED_CODES.has(w.code) || w.code === TRANSFER_SHORT_CODE || seen.has(text)) continue
    seen.add(text)
    out.push(w)
  }
  return out
}

/** Reminders due within this many days (or overdue) are shown without folding. */
export const URGENT_REMINDER_DAYS = 3

export function isUrgentReminder(r: ActiveReminder): boolean {
  return r.overdue || r.daysLeft <= URGENT_REMINDER_DAYS
}

/** True when at least one reminder is overdue or due within `URGENT_REMINDER_DAYS` days. */
export function hasUrgentReminder(reminders: ActiveReminder[]): boolean {
  return reminders.some(isUrgentReminder)
}

/** Relative due date: "overdue 2 days", "today", "in 5 days". */
export function reminderWhen(r: ActiveReminder): string {
  const plural = (n: number) => `${n} day${n === 1 ? '' : 's'}`
  if (r.overdue) return `overdue ${plural(Math.abs(r.daysLeft))}`
  if (r.daysLeft === 0) return 'today'
  return `in ${plural(r.daysLeft)}`
}

/** Number of items the warnings section can show (urgent reminders, reminders, shortfalls, below-zero runs and to-check warnings). */
export function warningsCount(result: ProjectionResult): number {
  return (
    result.reminders.length +
    cashShortfallRuns(result).length +
    transferShortWarnings(result.warnings).length +
    totalBelowZeroRuns(result).length +
    toCheckWarnings(result.warnings).length
  )
}

/** «1 reminder · 2 cash shortfalls · …»; the urgent reminders are left out when they are shown apart (desktop), kept in when everything shares one list. */
export function warningsSummary(result: ProjectionResult, includeUrgent = false): string {
  const cash = cashShortfallRuns(result).length + transferShortWarnings(result.warnings).length
  const total = totalBelowZeroRuns(result).length
  const check = toCheckWarnings(result.warnings).length
  const reminders = result.reminders.length
  return [
    (includeUrgent || !hasUrgentReminder(result.reminders)) && reminders > 0 && `${reminders} reminder${reminders === 1 ? '' : 's'}`,
    cash > 0 && `${cash} cash shortfall${cash === 1 ? '' : 's'}`,
    total > 0 && `${total} below zero`,
    check > 0 && `${check} to check`,
  ]
    .filter(Boolean)
    .join(' · ')
}
