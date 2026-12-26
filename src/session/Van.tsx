import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { currentAccount, useOwnsClub } from '../data/account'
import { updateGroup, updateSession, useCanPlay, useEditor } from '../data/store'
import type { Club, DraftResult, Group, Session } from '../data/types'
import { AlreadySaved, chapCuts, chapMoreNotes, hasChap, winBonusFrom, winNote, chapOf, chapSplit, checkDraft, clearsTable, emptyDraft, exemptText, GameChanged, MAX_MOM_CARDS, finishGame, lossOf, MIN_PLAYERS, scoreGame, setCards, swap, tieGroups, tidyChap, toggleClear, toggleMom, toResults, victimOf, withChapLa } from '../lib/bia'
import { Avatar, Balance, Card, Chip, Empty, Row, SaveBar, Section, Stepper, Title } from '../ui'
import { editGameLogged } from '../lib/logs'
import { GameList } from './GameList'
import { LiveTotal } from './LiveTotal'

/** Lỗi ghi dữ liệu, nói dễ hiểu. */
function saveError(e: Error & { code?: string }) {
  if (e.code === 'permission-denied') return 'tài khoản trên máy này không có quyền ghi buổi này, hoặc ván này không còn là ván gần nhất. Cần sửa ván cũ thì nhờ chủ nhóm.'
  if (e.code === 'unavailable' || /offline/i.test(e.message)) return 'máy đang mất mạng. Có mạng lại thì bấm Lưu lần nữa.'
  return e.message
}

export function Van({ s, g, club }: { s: Session; g: Group; club: Club }) {
  const [rawDraft, setDraft] = useState<Record<string, DraftResult> | null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  /** Đang sửa ván đã lưu nào (null: đang nhập ván đang chơi) và kết quả lúc mở form để biết máy khác có sửa chen không. */
  const [editing, setEditing] = useState<{ i: number; before: string } | null>(null)
  // Người tạo buổi, hoặc người đang chơi trong buổi (đăng nhập Google, đã chọn Tôi là ai). Chủ nhóm luôn được.
  const boss = useOwnsClub(club)
  const own = useCanPlay(s) || boss
  const ed = useEditor(club)
  const gi = g.games.length - 1
  const game = g.games[gi]
  // Ván đang nhập trong form: ván đang chơi, hoặc ván đã lưu đang sửa (tính theo luật lúc chơi ván đó).
  const ti = editing?.i ?? gi
  const tgame = g.games[ti] ?? game
  // Ván mới ghi thì trừ lá chấp (chapLa); ván lưu trước khi có tính năng này giữ luật cũ.
  const trules = tgame.rules ?? withChapLa(s.rules)
  /**
   * Ván đang nhập kết quả (lúc bấm "Kết thúc ván"). Máy khác lưu ván đó trước thì ván đang chơi nhảy sang ván sau:
   * đóng ô nhập và báo, không để số đang gõ thành kết quả ván sau. Lúc chính máy này đang lưu thì bỏ qua.
   */
  const [openGi, setOpenGi] = useState<number | null>(null)
  const savingHere = useRef(false)
  const stale = !!rawDraft && !editing && openGi !== null && openGi !== gi && !savingHere.current
  useEffect(() => {
    if (!stale || openGi === null) return
    setDraft(null)
    setOpenGi(null)
    setErr(`Ván ${openGi + 1} vừa được lưu ở máy khác nên số bạn đang nhập chưa lưu. Xem kết quả ván ${openGi + 1} ở danh sách bên dưới; giờ đang chơi ván ${gi + 1}.`)
  }, [stale, openGi, gi])
  const close = () => {
    setDraft(null)
    setEditing(null)
    setOpenGi(null)
  }
  const startEdit = (i: number) => {
    const x = g.games[i]
    if (!x?.res) return
    setErr('')
    setEditing({ i, before: JSON.stringify(x.res) })
    setDraft(Object.fromEntries(Object.entries(x.res).map(([k, r]) => [k, { ...r }])))
    scrollTo(0, 0)
  }
  const prev = g.games[gi - 1]
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?'
  const player = (id: string) => g.players.find((p) => p.id === id) ?? { name: '?', color: '#888' }
  const run = (fn: (g: Group) => Group) => updateGroup(s, g.id, fn).catch((e: Error) => setErr(saveError(e)))

  // Tổng hợp các ván live, đặt trên danh sách ván: lúc đang chơi và khi buổi đã chơi xong.
  const list = (
    <>
      <LiveTotal s={s} g={g} />
      <GameList s={s} g={g} club={club} onEdit={startEdit} />
    </>
  )
  const errBox = err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-danger">{err}</p>
  const ended = (
    <>
      <Empty title="Buổi đã chơi xong">
        {gi} ván đã lưu. Muốn chơi tiếp hay sửa ván gần nhất thì mở lại buổi ở tab Kết quả.
      </Empty>
      {errBox}
      {list}
    </>
  )
  const short = (
    <>
      <Empty title={`Ván ${gi + 1} chưa đủ người`}>
        Cần ít nhất {MIN_PLAYERS} người. Thêm người hoặc cho người đang nghỉ vào lại ở <Link to={`/g/${s.club}/b/${s.id}/ban`}>tab Người & luật</Link>.
      </Empty>
      {errBox}
      {list}
    </>
  )

  // Buổi đã kết thúc thì chỉ chủ nhóm mở được form sửa ván.
  if (rawDraft && !stale && own && (!s.ended || (!!editing && boss)) && (editing || game.order.length >= MIN_PLAYERS)) {
    const order = tgame.order
    const rules = trules
    // Máy khác vừa thêm người vào ván khi đang nhập: người mới có ô trống, người đã nghỉ thì bỏ qua.
    const draft: Record<string, DraftResult> = { ...emptyDraft(order), ...Object.fromEntries(Object.entries(rawDraft).filter(([k]) => order.includes(k))) }
    const problem = checkDraft(order, draft, rules, name)
    const score = problem ? null : scoreGame(order, toResults(draft), rules)
    const set = (id: string, r: DraftResult) => setDraft({ ...draft, [id]: r })
    /** "chấp Hải 3 · Minh 1": người này chấp ai trong ván (chỉ ván có trừ lá chấp). */
    const chapText = (id: string) => {
      const l = order.filter((q) => chapOf(rules, order, id, q)).map((q) => `${name(q)} ${chapOf(rules, order, id, q)}`)
      return l.length ? `chấp ${l.join(' · ')} lỗ 10` : ''
    }
    return (
      <>
        <Title no={ti + 1} title={editing ? 'Sửa kết quả' : 'Nhập kết quả'} sub={editing ? `Sửa ván ${ti + 1} đã lưu · chia ${rules.cards} lá` : `Chia ${rules.cards} lá · móm thì bấm nút Móm`} />
        <Card className="overflow-hidden">
          {order.map((id, i) => {
            const r = draft[id]
            return (
              <div key={id} className="border-b border-hairline px-4 py-3 last:border-b-0">
                <div className="mb-2.5 flex items-center gap-2.5">
                  <span className="display w-4 text-center text-[1.1rem] font-bold text-muted">{i + 1}</span>
                  <Avatar p={player(id)} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{name(id)}</span>
                    {exemptText(rules, id) && <span className="text-[0.7059rem] text-amber-ink">{exemptText(rules, id)}</span>}
                  </span>
                  {r.n === 0 && <span className="rounded-sm bg-go-soft px-2 py-0.5 text-[0.7647rem] font-bold text-go">Thắng</span>}
                  {r.n === 0 && !rules.exempt?.[id]?.clear && (
                    <Chip active={!!r.d} onClick={() => set(id, toggleClear(r))}>
                      Dọn bàn
                    </Chip>
                  )}
                  <Chip active={r.m} onClick={() => set(id, toggleMom(r, rules))}>
                    Móm
                  </Chip>
                </div>
                {chapText(id) && <p className="-mt-1 mb-2.5 ml-[1.625rem] text-[0.7647rem] font-medium text-amber-ink">{chapText(id)}</p>}
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                    Số lá còn
                    {r.m ? (
                      // Móm: bắt đầu từ số lá chia, chỉ bấm tăng thêm (không giảm dưới số lá chia).
                      <Stepper compact label={`số lá còn của ${name(id)}`} value={r.n} min={rules.cards} max={MAX_MOM_CARDS} onChange={(n) => set(id, setCards(r, n, rules))} />
                    ) : (
                      <Stepper compact typed label={`số lá còn của ${name(id)}`} value={r.n} max={MAX_MOM_CARDS} onChange={(n) => set(id, setCards(r, n, rules))} />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                    Lỗ 10 chung
                    {/* Móm thì không có lỗ 10: khoá hai ô lỗ 10 (đã tự về 0). */}
                    <fieldset disabled={r.m} className="m-0 min-w-0 border-0 p-0 disabled:opacity-40">
                      <Stepper compact label={`lỗ 10 chung của ${name(id)}`} value={r.c} onChange={(c) => set(id, { ...r, c: c ?? 0 })} />
                    </fieldset>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                    Lỗ 10 riêng
                    <fieldset disabled={r.m} className="m-0 min-w-0 border-0 p-0 disabled:opacity-40">
                      <Stepper compact label={`lỗ 10 riêng của ${name(id)}`} value={r.r} onChange={(x) => set(id, { ...r, r: x ?? 0 })} />
                    </fieldset>
                  </div>
                </div>
                {(() => {
                  const sp = chapSplit(order, draft, rules, id)
                  if (!sp || sp.minC === sp.maxC) return null
                  const pc = r.chap?.c ?? 0
                  const pr = r.chap?.r ?? 0
                  const left = sp.need - pc - pr
                  const pick = (c: number, x: number) => set(id, { ...r, chap: { c, r: x } })
                  return (
                    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-amber-ink/40 bg-amber-soft/60 p-3">
                      <span className="text-[0.8235rem]">
                        {name(id)} chấp <b>{name(sp.to)}</b> {sp.k} lỗ 10. {name(sp.to)} đánh ngay trước {name(id)}: tính lỗ chấp vào đâu?
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                          Lỗ 10 chung (tối đa {Math.min(r.c, sp.need)})
                          <Stepper compact label={`lỗ chấp tính vào lỗ 10 chung của ${name(id)}`} value={pc} max={Math.max(pc, Math.min(r.c, sp.need - pr))} onChange={(v) => pick(v ?? 0, pr)} />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                          Lỗ 10 riêng (tối đa {Math.min(r.r, sp.need)})
                          <Stepper compact label={`lỗ chấp tính vào lỗ 10 riêng của ${name(id)}`} value={pr} max={Math.max(pr, Math.min(r.r, sp.need - pc))} onChange={(v) => pick(pc, v ?? 0)} />
                        </div>
                      </div>
                      <span role="status" className={`text-[0.7647rem] font-semibold ${sp.pick ? 'text-go' : 'text-amber-ink'}`}>
                        {sp.pick
                          ? `Đã chia đủ ${sp.need} lỗ: ${name(sp.to)} trả ${r.c - sp.pick.c} lá chung + ${(r.r - sp.pick.r) * order.length} lá đền.`
                          : left > 0
                            ? `Còn ${left} lỗ chấp chưa chia (phải chia hết ${sp.need} lỗ mới lưu được ván).`
                            : `Chia quá: chỉ chia đúng ${sp.need} lỗ, lỗ chung không quá ${r.c}, lỗ riêng không quá ${r.r}.`}
                      </span>
                    </div>
                  )
                })()}
              </div>
            )
          })}
        </Card>
        <Section title="Lá ván này" right="xem trước">
          {problem || !score ? (
            <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{problem}</p>
          ) : (
            <Card className="overflow-hidden">
              {order.map((id) => {
                const all = toResults(draft)
                const r = all[id]
                const w = order.find((x) => all[x].n === 0) ?? ''
                const clear = clearsTable(all, w, rules)
                const k = rules.clearMul ?? 1
                const notes = [
                  r.n === 0 ? (clear ? `thắng, dọn bàn ×${k}` : 'thắng') + (winNote(order, rules, w) ? `, ${winNote(order, rules, w)}` : '') : r.m ? `móm, mất ${lossOf(r, rules, clear, id, w)} lá` : clear && (rules.exempt?.[id]?.clear || hasChap(rules, 'clear', w, id)) ? `${r.n} lá, không nhân dọn bàn` : clear ? `${r.n} lá ×${k} = ${lossOf(r, rules, true, id, w)} lá` : `${r.n} lá`, r.n !== 0 && winBonusFrom(rules, w, id) ? `thắng ván −${winBonusFrom(rules, w, id)}` : '', ...(r.n !== 0 && w ? chapMoreNotes(rules, w, id, r, clear, name) : []), r.c ? `ăn ${r.c} lỗ 10 chung` : '', r.r ? `đền ${name(victimOf(order, id))} ×${r.r}` : '', ...Object.entries(chapCuts(order, all, rules, id)).map(([q, x]) => `chấp ${name(q)} ${[x.c ? `−${x.c} lỗ chung` : '', x.r ? `−${x.r} lỗ riêng` : ''].filter(Boolean).join(', ')}`)].filter(Boolean)
                return (
                  <Row key={id}>
                    <Avatar p={player(id)} size={28} />
                    <span className="flex flex-1 flex-col">
                      <span className="text-[0.8824rem] font-medium">{name(id)}</span>
                      <span className="text-[0.7059rem] text-muted">{notes.join(' · ')}</span>
                    </span>
                    <Balance v={score[id]} />
                  </Row>
                )
              })}
            </Card>
          )}
        </Section>
        {err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-danger">Chưa lưu được ván: {err}</p>}
        <SaveBar>
          <button className="btn-secondary w-1/3!" onClick={close}>
            Hủy
          </button>
          <button
            className="btn-primary"
            disabled={!!problem || saving}
            onClick={async () => {
              // Ghi xong mới đóng form: ghi lỗi thì giữ nguyên số đã nhập và báo lỗi ngay trên nút.
              const res = tidyChap(order, toResults(draft), rules)
              setSaving(true)
              savingHere.current = true
              setErr('')
              try {
                // Sửa ván đã lưu: ghi kèm log. Người không phải chủ nhóm chỉ sửa được ván gần nhất.
                if (editing) await updateSession(s, (x) => editGameLogged(x, g.id, editing.i, res, rules, editing.before, ed ?? { uid: '', who: 'Không rõ tên' }, Date.now()))
                // Lưu đúng ván đã mở; máy khác đã lưu ván đó thì finishGame báo AlreadySaved, không lưu thành ván sau.
                else await updateGroup(s, g.id, (x) => finishGame(x, res, rules, openGi ?? gi, currentAccount()?.uid, Date.now()))
                close()
                scrollTo(0, 0)
              } catch (e) {
                // Ván này đã lưu từ lần bấm trước: đóng form, không lưu thêm ván lặp.
                // Ván đang sửa vừa bị máy khác sửa / xoá: đóng form, không ghi đè.
                if (e instanceof AlreadySaved || e instanceof GameChanged) {
                  close()
                  setErr(`Chưa lưu: ${(e as Error).message}${e instanceof AlreadySaved ? ' Không lưu thêm lần nữa.' : ''}`)
                } else setErr(saveError(e as Error))
              } finally {
                savingHere.current = false
                setSaving(false)
              }
            }}
          >
            {saving ? 'Đang lưu…' : editing ? `Lưu sửa ván ${ti + 1}` : `Lưu & tạo ván ${gi + 2}`}
          </button>
        </SaveBar>
      </>
    )
  }

  if (s.ended) return ended
  if (game.order.length < MIN_PLAYERS) return short

  const ties = tieGroups(game.order, prev?.res ?? null)
  const tied = new Set(ties.flat())
  const why = (id: string) => {
    if (!prev?.res) return 'Thứ tự tự quy ước'
    const r = prev.res[id]
    if (!r) return 'Mới vào, đánh cuối'
    return r.n === 0 ? 'Thắng ván trước' : r.m ? 'Móm ván trước' : `Còn ${r.n} lá ván trước`
  }
  return (
    <>
      <Title no={gi + 1} title="Thứ tự đánh" sub={gi ? `App tự xếp theo kết quả ván ${gi}` : own ? 'Ván đầu: cả nhóm tự quy ước, xếp bằng ↑↓' : 'Ván đầu: cả nhóm tự quy ước'} />
      {own && ties.map((t) => (
        <Empty key={t.join()} title={`${t.map(name).join(' và ')} bằng nhau`}>
          Tự thỏa thuận ai đánh trước rồi bấm ↑↓ để đổi tay.
        </Empty>
      ))}
      <Card className="overflow-hidden">
        {game.order.map((id, i) => (
          <Row key={id} className={tied.has(id) ? 'bg-amber-soft' : ''}>
            <span className={`display w-4 text-center text-[1.4rem] font-bold ${i === 0 ? 'text-suit' : 'text-muted'}`}>{i + 1}</span>
            <Avatar p={player(id)} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{name(id)}</span>
              <span className="text-[0.7647rem] text-muted">{why(id)}</span>
            </span>
            {own && (
            <span className="flex gap-1">
              <button aria-label={`Đưa ${name(id)} lên`} disabled={i === 0} onClick={() => run((x) => swap(x, i, i - 1))} className="size-11 rounded-md border border-edge-strong bg-card text-[0.8235rem] disabled:opacity-35">
                ▲
              </button>
              <button aria-label={`Đưa ${name(id)} xuống`} disabled={i === game.order.length - 1} onClick={() => run((x) => swap(x, i, i + 1))} className="size-11 rounded-md border border-edge-strong bg-card text-[0.8235rem] disabled:opacity-35">
                ▼
              </button>
            </span>
            )}
          </Row>
        ))}
      </Card>
      {own && (
      <Link to={`/g/${s.club}/b/${s.id}/ban`} className="self-start px-0.5 text-[0.8235rem] font-semibold text-chalk">
        + Thêm người / cho nghỉ
      </Link>
      )}
      {errBox}
      {own && (
      <button
        className="btn-primary"
        onClick={() => {
          setErr('')
          setOpenGi(gi)
          setDraft(emptyDraft(game.order))
        }}
      >
        Kết thúc ván {gi + 1} · nhập kết quả
      </button>
      )}
      {list}
    </>
  )
}
