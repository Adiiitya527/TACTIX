/**
 * Hungarian algorithm (Kuhn–Munkres) with potentials, for a rectangular cost
 * matrix with rows ≤ columns: assigns every row a distinct column so the total
 * cost is minimal. O(rows² · cols); our matrices are at most 5 × 10.
 *
 * Deterministic: iteration order is fixed and ties are broken by the first
 * (lowest-index) column, so equal inputs always give equal assignments.
 *
 * @returns rowToCol[r] = column assigned to row r
 */
export function hungarian(cost: readonly (readonly number[])[]): number[] {
  const n = cost.length
  if (n === 0) return []
  const m = cost[0]?.length ?? 0
  if (m < n) throw new RangeError(`hungarian: needs rows (${n}) <= cols (${m})`)
  for (const row of cost) {
    if (row.length !== m) throw new RangeError('hungarian: ragged cost matrix')
    for (const c of row) if (!Number.isFinite(c)) throw new RangeError('hungarian: costs must be finite')
  }

  // 1-indexed arrays as in the classic formulation; column 0 is a virtual start.
  const u = new Array<number>(n + 1).fill(0)
  const v = new Array<number>(m + 1).fill(0)
  const p = new Array<number>(m + 1).fill(0) // p[j] = row matched to column j
  const way = new Array<number>(m + 1).fill(0)
  const at = (i: number, j: number) => (cost[i - 1] as readonly number[])[j - 1] as number

  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    const minv = new Array<number>(m + 1).fill(Infinity)
    const used = new Array<boolean>(m + 1).fill(false)
    do {
      used[j0] = true
      const i0 = p[j0] as number
      let delta = Infinity
      let j1 = 0
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const cur = at(i0, j) - (u[i0] as number) - (v[j] as number)
        if (cur < (minv[j] as number)) {
          minv[j] = cur
          way[j] = j0
        }
        if ((minv[j] as number) < delta) {
          delta = minv[j] as number
          j1 = j
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          const r = p[j] as number
          u[r] = (u[r] as number) + delta
          v[j] = (v[j] as number) - delta
        } else {
          minv[j] = (minv[j] as number) - delta
        }
      }
      j0 = j1
    } while (p[j0] !== 0)
    do {
      const j1 = way[j0] as number
      p[j0] = p[j1] as number
      j0 = j1
    } while (j0 !== 0)
  }

  const rowToCol = new Array<number>(n).fill(-1)
  for (let j = 1; j <= m; j++) {
    const r = p[j] as number
    if (r > 0) rowToCol[r - 1] = j - 1
  }
  return rowToCol
}

/** Total cost of an assignment (tests, debugging). */
export function assignmentCost(cost: readonly (readonly number[])[], rowToCol: readonly number[]): number {
  return rowToCol.reduce((sum, j, i) => sum + ((cost[i] as readonly number[])[j] as number), 0)
}
