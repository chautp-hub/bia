import { useState } from 'react'
import { ownsEntry, useAccount, useOwnsClub } from '../data/account'
import { updateSession, useCanPlay, useEditor } from '../data/store'
import type { Club, Group, Session } from '../data/types'
import { chapCuts, chapMoreNotes, clearsTable, gameRules, lossOf, scoreGame, victimOf, winBonusFrom, winnerOf, winNote } from '../lib/bia'
import { deleteGameLogged, hhmm, isLatest } from '../lib/logs'
import { Balance, Card, Section } from '../ui'

/** Hai ván cùng kết quả từng người: thường là bấm Lưu nhiều lần (thứ tự đánh có thể khác vì app tự xếp ván sau). */
const key = (res: NonNullable<Group['games'][number]['res']>) => JSON.stringify(Object.keys(res).sort().map((id) => [id, res[id]]))
const same = (a: Group['games'][number] | undefined, b: Group['games'][number]) => !!a?.res && !!b.res && key(a.res) === key(b.res)

/** Số ván mới nhất hiện sẵn; các ván cũ hơn bấm "Xem cả" mới hiện, cho màn Chơi Live khỏi dài. */
const SHOWN = 3

/**
 * Các ván đã lưu, ván mới nhất trên cùng. Nằm dưới tab Chơi Live.
 * Chỉ sửa được ván gần nhất (người ghi ván đó hoặc người tạo buổi), không ai xoá được.
 * Chủ nhóm sửa, xoá được mọi ván, kể cả khi buổi đã kết thúc. Mỗi lần sửa, xoá đều ghi vào tab Logs.
 */
export function GameList({ s, g, club, onEdit }: { s: Session; g: Group; club: Club; onEdit: (i: number) => void }) {
  const [asking, setAsking] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [all, setAll] = useState(false)
  // Buổi đã chơi xong thì không sửa ván; muốn sửa phải mở lại buổi. Chủ nhóm sửa lúc nào cũng được.
  const boss = useOwnsClub(club)
  const play = (useCanPlay(s) && !s.ended) || boss
  const acc = useAccount()
  const ed = useEditor(club)
  const done = g.games.map((x, i) => ({ x, i })).filter(({ x }) => x.res).reverse()
  if (!done.length) return null
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?'
  const remove = (i: number) => {
    const key = JSON.stringify(g.games[i])
    setAsking(null)
    setErr('')
    // Chỉ xoá nếu ván ở vị trí đó vẫn đúng là ván đang xem (máy khác có thể vừa thêm, xoá ván).
    updateSession(s, (x) => deleteGameLogged(x, g.id, i, key, ed ?? { uid: '', who: 'Không rõ tên' }, Date.now())).catch((e: Error) => setErr(e.message))
  }
  return (
    <Section title="Các ván đã chơi" right={`${done.length} ván · mới nhất trên cùng`}>
      {err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-danger">Không xoá được ván: {err}</p>}
      {(all ? done : done.slice(0, SHOWN)).map(({ x, i }) => {
        const res = x.res!
        const rules = gameRules(s, x)
        const d = scoreGame(x.order, res, rules)
        const w = winnerOf(x.order, res)
        const clear = clearsTable(res, w, rules)
        const dup = same(g.games[i - 1], x)
        // Ván gần nhất: người ghi ván đó hoặc người tạo buổi sửa được. Chủ nhóm sửa, xoá được mọi ván.
        const latest = isLatest(g, i)
        const own = play && (boss || (latest && ownsEntry(acc, s, x.by)))
        return (
          <Card key={i} className="overflow-hidden pb-1.5">
            <div className="flex items-center gap-2 px-4 pt-2.5 pb-1">
              <span className="display text-[1.1765rem] font-semibold">Ván {i + 1}</span>
              {x.at ? <span className="text-[0.8235rem] text-muted tabular-nums">· {hhmm(x.at)}</span> : null}
              {dup && <span className="rounded-md bg-amber-soft px-1.5 py-0.5 text-[0.7059rem] font-semibold text-amber-ink">giống hệt ván {i}</span>}
              <span className="display ml-auto text-[1.1765rem] font-semibold text-go">
                {name(w)} {clear ? `dọn bàn ×${rules.clearMul ?? 1}` : 'thắng'}
              </span>
            </div>
            {x.order.map((id, k) => {
              const r = res[id]
              const notes = [r.n === 0 ? winNote(x.order, rules, w) : r.m ? `móm, mất ${lossOf(r, rules, clear, id, w)}` : clear ? `${r.n} lá, mất ${lossOf(r, rules, true, id, w)}` : `${r.n} lá`, r.n !== 0 && winBonusFrom(rules, w, id) ? `thắng ván −${winBonusFrom(rules, w, id)}` : '', ...(r.n !== 0 ? chapMoreNotes(rules, w, id, r, clear, name) : []), r.c ? `lỗ 10 chung ×${r.c}` : '', r.r ? `đền ${name(victimOf(x.order, id))} ×${r.r}` : '', ...Object.entries(chapCuts(x.order, res, rules, id)).map(([q, k]) => `chấp ${name(q)} ${[k.c ? `−${k.c} chung` : '', k.r ? `−${k.r} riêng` : ''].filter(Boolean).join(', ')}`)].filter(Boolean)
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
            {!play ? null : !own ? (
              <p className="m-0 px-4 pt-1 pb-1.5 text-[0.7059rem] text-muted">
                {latest ? 'Ván do người khác ghi: chỉ người ghi, người tạo buổi hoặc chủ nhóm sửa được.' : '🔒 Chỉ sửa được ván gần nhất. Cần sửa ván này thì nhờ chủ nhóm.'}
              </p>
            ) : asking === i ? (
              <div className="mx-4 mt-1.5 mb-1 flex flex-col gap-2 rounded-xl bg-amber-soft p-3">
                <span className="text-[0.8235rem] text-amber-ink">Xoá ván {i + 1}? Lá của ván này bị trừ khỏi bảng lá, không lấy lại được. Các ván sau giữ nguyên. Việc xoá được ghi vào tab Logs.</span>
                <div className="flex gap-2">
                  <button className="btn-secondary flex-1" onClick={() => setAsking(null)}>
                    Không xoá
                  </button>
                  <button className="btn-primary flex-1 bg-danger!" onClick={() => remove(i)}>
                    Xoá ván {i + 1}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end gap-4 px-1">
                <button onClick={() => onEdit(i)} className="h-11 px-2 text-[0.7647rem] font-semibold text-chalk">
                  Sửa ván này
                </button>
                {boss && (
                  <button onClick={() => setAsking(i)} className="h-11 px-2 text-[0.7647rem] font-semibold text-danger">
                    Xoá ván này
                  </button>
                )}
              </div>
            )}
          </Card>
        )
      })}
      {!all && done.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className="btn-secondary">
          Xem cả {done.length} ván
        </button>
      )}
    </Section>
  )
}
