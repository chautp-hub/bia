import { useState } from 'react'
import { useOwnsSession } from '../data/account'
import { updateSession } from '../data/store'
import type { Group, Session } from '../data/types'
import { formatLa, paperOf } from '../lib/bia'
import { Avatar, Card, Row, SaveBar, Section } from '../ui'

type Cell = { neg: boolean; n: string }

const toCells = (g: Group, paper: Record<string, number>): Record<string, Cell> =>
  Object.fromEntries(g.players.map((p) => [p.id, { neg: (paper[p.id] ?? 0) < 0, n: paper[p.id] ? String(Math.abs(paper[p.id])) : '' }]))

const valueOf = (c: Cell | undefined) => (c && c.n ? (c.neg ? -1 : 1) * Number(c.n) : 0)

/** Bỏ người bằng 0 và xếp theo id để so bảng đang nhập với bảng đã lưu. */
const tidy = (x: Record<string, number>) => JSON.stringify(Object.entries(x).filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b)))

/**
 * Tab Chơi giấy: bảng số lá cuối cùng của từng người khi ghi bằng giấy.
 * Không nhập là 0; số đã lưu được cộng vào tab Kết quả (cùng thanh toán, thống kê).
 */
export function Giay({ s, g }: { s: Session; g: Group }) {
  // Buổi đã chơi xong thì chỉ xem; muốn nhập, sửa phải mở lại buổi.
  const own = useOwnsSession(s) && !s.ended
  const saved = paperOf(s)
  const [cells, setCells] = useState(() => toCells(g, saved))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const draft = Object.fromEntries(g.players.map((p) => [p.id, valueOf(cells[p.id])]))
  const sum = Object.values(draft).reduce((a, b) => a + b, 0)
  const dirty = tidy(draft) !== tidy(saved)
  const any = Object.values(draft).some(Boolean)
  const set = (id: string, c: Partial<Cell>) => setCells((x) => ({ ...x, [id]: { ...(x[id] ?? { neg: false, n: '' }), ...c } }))

  const save = async () => {
    setBusy(true)
    setErr('')
    try {
      const paper = Object.fromEntries(Object.entries(draft).filter(([, v]) => v))
      await updateSession(s, (x) => ({ ...x, paper }))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Section title="Bảng kết quả chơi giấy" right="lá cuối buổi">
        <p className="m-0 px-0.5 text-[0.8235rem] text-muted">
          Ghi số lá cuối cùng của từng người. Thắng để dấu +, thua bấm nút dấu để đổi thành −. Ai không nhập là 0. Bảng đã lưu được cộng vào tab Kết quả.
        </p>
        {s.ended && (
          <p role="status" className="m-0 rounded-lg bg-amber-soft px-3.5 py-2.5 text-[0.8235rem] text-amber-ink">
            Buổi đã chơi xong nên chỉ xem. Muốn nhập, sửa bảng thì mở lại buổi ở tab Kết quả.
          </p>
        )}
        <fieldset disabled={!own || busy} className="min-w-0">
          <Card className="overflow-hidden">
            {g.players.map((p) => {
              const c = cells[p.id] ?? { neg: false, n: '' }
              const v = valueOf(c)
              const tone = v > 0 ? 'text-go' : v < 0 ? 'text-amber-ink' : 'text-ink'
              return (
                <Row key={p.id}>
                  <Avatar p={p} size={28} />
                  <span className="min-w-0 flex-1 truncate text-[0.9412rem] font-medium">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => set(p.id, { neg: !c.neg })}
                    aria-label={`${p.name}: đang ${c.neg ? 'thua' : 'thắng'}, bấm để đổi`}
                    className={`h-11 w-11 shrink-0 rounded-lg border text-[1.2rem] font-bold ${c.neg ? 'border-amber-ink/40 bg-amber-soft text-amber-ink' : 'border-go/40 bg-go-soft text-go'}`}
                  >
                    {c.neg ? '−' : '+'}
                  </button>
                  <input
                    inputMode="numeric"
                    aria-label={`Số lá của ${p.name}`}
                    title="Số lá"
                    value={c.n}
                    placeholder="0"
                    onChange={(e) => set(p.id, { n: e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 4) })}
                    className={`h-11 w-[4.2rem] shrink-0 rounded-lg border border-field bg-card px-2.5 text-right text-[1rem] font-semibold tabular-nums outline-none placeholder:text-muted focus:border-felt focus:ring-2 focus:ring-felt-soft ${tone}`}
                  />
                </Row>
              )
            })}
          </Card>
        </fieldset>
        {sum !== 0 ? (
          <p role="status" className="m-0 rounded-lg bg-amber-soft px-3.5 py-2.5 text-[0.8235rem] text-amber-ink">
            Tổng thắng và thua phải bằng 0, đang lệch <b>{formatLa(sum)}</b>. Sửa lại cho khớp rồi mới lưu được.
          </p>
        ) : (
          any && <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Tổng thắng và thua đã khớp (bằng 0).</p>
        )}
        {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
      </Section>

      {own && (
        <SaveBar>
          <button className="btn-secondary w-1/3!" disabled={!any || busy} onClick={() => setCells(toCells(g, {}))}>
            Về 0
          </button>
          <button className="btn-primary" disabled={!dirty || sum !== 0 || busy} onClick={() => void save()}>
            {dirty ? 'Lưu bảng kết quả' : 'Đã lưu'}
          </button>
        </SaveBar>
      )}
    </>
  )
}
