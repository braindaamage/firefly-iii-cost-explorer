import type { ActiveReminder, ProjectionResult, Warning } from 'firefly-cashflow-engine'

export const CASH_CODES = ['shortCashBeforeIncome', 'insufficientFunds']
export const TOTAL_CODES = ['shortBeforeIncome', 'negativeBalance', 'negativeBalanceAtMax']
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

/** Warnings not covered by the two derived groups, deduped by message. */
export function toCheckWarnings(warnings: Warning[]): Warning[] {
  const seen = new Set<string>()
  const out: Warning[] = []
  for (const w of warnings) {
    if (DERIVED_CODES.has(w.code) || seen.has(w.message)) continue
    seen.add(w.message)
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
