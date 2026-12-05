import { createDartHit } from '../board/dartsliveProtocol'
import type { DartHit } from '../board/types'
import type { InOutRule } from './types'

interface CandidateDart {
  label: string
  score: number
  isDouble: boolean
  isTriple: boolean
  isBull: boolean
  priority: number
}

function buildCandidates(fatBull: boolean): CandidateDart[] {
  const list: CandidateDart[] = []

  // Bulls (high priority for soft-tip)
  list.push({
    label: 'D-BULL',
    score: 50,
    isDouble: true,
    isTriple: false,
    isBull: true,
    priority: 100,
  })
  list.push({
    label: 'BULL',
    score: fatBull ? 50 : 25,
    isDouble: false,
    isTriple: false,
    isBull: true,
    priority: fatBull ? 99 : 60,
  })

  // Triples 20..1
  for (let n = 20; n >= 1; n--) {
    list.push({
      label: `T${n}`,
      score: n * 3,
      isDouble: false,
      isTriple: true,
      isBull: false,
      priority: 70 + n,
    })
  }

  // Doubles 20..1 (prefer classic finishing doubles D20, D16, D18, D12, D10, D8)
  const favDoubles = new Set([20, 16, 18, 12, 10, 8])
  for (let n = 20; n >= 1; n--) {
    list.push({
      label: `D${n}`,
      score: n * 2,
      isDouble: true,
      isTriple: false,
      isBull: false,
      priority: (favDoubles.has(n) ? 85 : 40) + n * 0.5,
    })
  }

  // Singles 20..1
  for (let n = 20; n >= 1; n--) {
    list.push({
      label: `${n}`,
      score: n,
      isDouble: false,
      isTriple: false,
      isBull: false,
      priority: 20 + n,
    })
  }

  // Sort highest priority first
  return list.sort((a, b) => b.priority - a.priority)
}

function isValidFinish(dart: CandidateDart, outRule: InOutRule): boolean {
  if (outRule === 'open') return true
  if (outRule === 'double') return dart.isDouble
  // Master Out: Double, Triple, or Bull
  return dart.isDouble || dart.isTriple || dart.isBull
}

/**
 * Computes a clean recommended checkout route for the remaining score and
 * remaining darts in the current turn (1..3), respecting Out rule & Bull mode.
 */
export function getCheckoutSuggestion(
  remainingScore: number,
  dartsLeft: number,
  outRule: InOutRule,
  fatBull: boolean,
): string[] | null {
  if (remainingScore <= 0 || remainingScore > 180 || dartsLeft <= 0) {
    return null
  }
  if ((outRule === 'double' || outRule === 'master') && remainingScore === 1) {
    return null
  }

  const all = buildCandidates(fatBull)
  // Deduplicate by (score, isDouble, isTriple, isBull) keeping highest priority label
  const unique: CandidateDart[] = []
  const seen = new Set<string>()
  for (const c of all) {
    const key = `${c.score}:${c.isDouble}:${c.isTriple}:${c.isBull}`
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(c)
    }
  }

  const finishers = unique.filter((d) => isValidFinish(d, outRule))

  // 1-dart checkout
  const oneDart = finishers.find((d) => d.score === remainingScore)
  if (oneDart) return [oneDart.label]
  if (dartsLeft < 2) return null

  // 2-dart checkout
  for (const d1 of unique) {
    const rem = remainingScore - d1.score
    if (rem <= 0) continue
    const d2 = finishers.find((f) => f.score === rem)
    if (d2) return [d1.label, d2.label]
  }
  if (dartsLeft < 3) return null

  // 3-dart checkout
  for (const d1 of unique) {
    if (d1.score >= remainingScore) continue
    const rem1 = remainingScore - d1.score
    for (const d2 of unique) {
      const rem2 = rem1 - d2.score
      if (rem2 <= 0) continue
      const d3 = finishers.find((f) => f.score === rem2)
      if (d3) return [d1.label, d2.label, d3.label]
    }
  }

  return null
}

/**
 * Converts a checkout label (e.g. "T20", "D16", "10", "BULL", "D-BULL") into a
 * DartHit so the zoomed dartboard target preview can highlight & focus on the
 * exact segment to aim for.
 */
export function parseCheckoutTargetToHit(label: string): DartHit | null {
  const trimmed = label.trim().toUpperCase()
  if (trimmed === 'D-BULL' || trimmed === 'DBULL') {
    return createDartHit(25, 'INNER_BULL')
  }
  if (trimmed === 'BULL' || trimmed === 'S-BULL' || trimmed === 'SBULL') {
    return createDartHit(25, 'OUTER_BULL')
  }

  const tripleMatch = /^T(\d{1,2})$/.exec(trimmed)
  if (tripleMatch) {
    const n = Number(tripleMatch[1])
    if (n >= 1 && n <= 20) return createDartHit(n, 'TRIPLE')
  }

  const doubleMatch = /^D(\d{1,2})$/.exec(trimmed)
  if (doubleMatch) {
    const n = Number(doubleMatch[1])
    if (n >= 1 && n <= 20) return createDartHit(n, 'DOUBLE')
  }

  const singleMatch = /^S?(\d{1,2})$/.exec(trimmed)
  if (singleMatch) {
    const n = Number(singleMatch[1])
    if (n >= 1 && n <= 20) return createDartHit(n, 'OUTER_SINGLE')
  }

  return null
}

/**
 * Short readable zone subtitle for a checkout step (e.g. "T20" -> "20 三倍區").
 */
export function getCheckoutTargetSubtitle(
  label: string,
  fatBull: boolean,
): string {
  const trimmed = label.trim().toUpperCase()
  if (trimmed === 'D-BULL' || trimmed === 'DBULL') return '內紅心'
  if (trimmed === 'BULL' || trimmed === 'S-BULL' || trimmed === 'SBULL') {
    return fatBull ? '紅心 (50)' : '外紅心 (25)'
  }
  if (trimmed.startsWith('T')) return `${trimmed.slice(1)} 三倍`
  if (trimmed.startsWith('D')) return `${trimmed.slice(1)} 雙倍`
  return `${trimmed.replace(/^S/, '')} 單倍`
}
