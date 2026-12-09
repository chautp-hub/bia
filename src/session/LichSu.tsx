import type { Group, Session } from '../data/types'
import { clearsTable, gameRules, lossOf, scoreGame, victimOf, winnerOf } from '../lib/bia'
import { Balance, Card, Empty } from '../ui'

export function LichSu({ s, g }: { s: Session; g: Group }) {
  const done = g.games.map((x, i) => ({ x, i })).filter(({ x }) => x.res).reverse()
  if (!done.length) return <Empty title="Chưa có ván nào">Ván đã lưu sẽ hiện ở đây.</Empty>
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?'
  return (
    <>
      <h1 className="display m-0 text-[1.6471rem] leading-tight font-bold">Lịch sử {g.name}</h1>
      {done.map(({ x, i }) => {
        const res = x.res!
        const rules = gameRules(s, x)
        const d = scoreGame(x.order, res, rules)
        const w = winnerOf(x.order, res)
        const clear = clearsTable(res, w, rules)
        return (
          <Card key={i} className="overflow-hidden pb-1.5">
            <div className="flex justify-between px-4 pt-2.5 pb-1">
              <span className="display text-[1.1765rem] font-semibold">Ván {i + 1}</span>
              <span className="display text-[1.1765rem] font-semibold text-go">
                {name(w)} {clear ? `dọn bàn ×${rules.clearMul ?? 1}` : 'thắng'}
              </span>
            </div>
            {x.order.map((id, k) => {
              const r = res[id]
              const notes = [r.n === 0 ? '' : r.m ? `móm, mất ${lossOf(r, rules, clear, id, w)}` : clear ? `${r.n} lá, mất ${lossOf(r, rules, true, id, w)}` : `${r.n} lá`, r.c ? `lỗ 10 chung ×${r.c}` : '', r.r ? `đền ${name(victimOf(x.order, id))} ×${r.r}` : ''].filter(Boolean)
              return (
                <div key={id} className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2.5 px-4 py-1 text-[0.8824rem]">
                  <span className="display font-bold text-muted">{k + 1}</span>
                  <span>
                    {name(id)} <span className="text-[0.7647rem] text-muted">{notes.join(' · ')}</span>
                  </span>
                  <Balance v={d[id]} />
                </div>
              )
            })}
          </Card>
        )
      })}
    </>
  )
}
