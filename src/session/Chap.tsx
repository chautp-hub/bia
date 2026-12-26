import { useState } from 'react'
import type { Chap, ChapKind, ChapRule, Player } from '../data/types'
import { addChap, addChapRule, chapTaken, MAX_CHAP, setChapN } from '../lib/bia'
import { Avatar, Card, Field, inputCls, Section, Stepper } from '../ui'

/**
 * Thẻ Luật chấp lỗ 10: "A chấp B n lỗ 10". Mỗi cặp người chỉ có một chiều; muốn đổi chiều thì xoá cặp cũ.
 * `players` là người đang chơi (theo thứ tự đánh). `readOnly`: chỉ xem (không phải người tạo buổi, hoặc buổi đã xong). `right`: ghi chú góc phải tiêu đề.
 */
export function ChapCard({ players, value, onChange, readOnly, right }: { players: Player[]; value: Chap[]; onChange: (v: Chap[]) => void; readOnly?: boolean; right?: string }) {
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [n, setN] = useState(1)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const ids = players.map((p) => p.id)
  const who = (id: string) => players.find((p) => p.id === id) ?? { id, name: '?', color: '#888' }
  // Người chấp mặc định là người đầu tiên còn chấp được ai đó; người được chấp là người đầu tiên chưa có cặp.
  const a = ids.includes(from) ? from : (ids.find((x) => ids.some((y) => y !== x && !chapTaken(value, x, y))) ?? ids[0])
  const free = (y: string) => y !== a && !chapTaken(value, a, y)
  const b = ids.includes(to) && free(to) ? to : (ids.find(free) ?? '')

  const add = () => {
    if (!b) return setMsg({ ok: false, text: `${who(a).name} đã có luật chấp với mọi người. Xoá cặp cũ nếu muốn đổi.` })
    onChange(addChap(value, a, b, n))
    setMsg({ ok: true, text: `Đã thêm: ${who(a).name} chấp ${who(b).name} ${n} lỗ 10.` })
    setTo('')
    setN(1)
  }

  return (
    <Section title="Luật chấp lỗ 10" right={right ?? (value.length ? `${value.length} cặp` : 'chưa có')}>
      {value.length > 0 && (
        <Card className="overflow-hidden">
          {value.map((x, i) => (
            <div key={`${x.from}-${x.to}`} className="flex items-center gap-2 border-b border-hairline py-2 pr-2 pl-3 last:border-b-0">
              <Avatar p={who(x.from)} size={26} />
              <span className="min-w-0 flex-1 text-[0.9412rem] leading-snug">
                <b className="font-semibold">{who(x.from).name}</b> chấp <b className="font-semibold">{who(x.to).name}</b>
                <span className="block text-[0.7647rem] text-muted">lỗ 10</span>
              </span>
              {readOnly ? (
                <b className="shrink-0 px-2 text-[0.9412rem] tabular-nums">{x.n} lỗ 10</b>
              ) : (
              <>
              <div className="w-[6.4rem] shrink-0">
                <Stepper compact label={`số lỗ 10 ${who(x.from).name} chấp ${who(x.to).name}`} min={1} max={MAX_CHAP} value={x.n} onChange={(v) => onChange(setChapN(value, i, v ?? 1))} />
              </div>
              <button
                type="button"
                className="h-11 shrink-0 px-1.5 text-[0.8235rem] font-semibold text-danger"
                aria-label={`Xoá luật ${who(x.from).name} chấp ${who(x.to).name}`}
                onClick={() => {
                  onChange(value.filter((_, j) => j !== i))
                  setMsg(null)
                }}
              >
                Xoá
              </button>
              </>
              )}
            </div>
          ))}
        </Card>
      )}
      {readOnly && !value.length && <Card className="px-4 py-3 text-[0.8824rem] text-muted">Chưa có luật chấp lỗ 10.</Card>}
      {!readOnly && players.length >= 2 && !open && (
        <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
          + Thêm luật chấp lỗ 10
        </button>
      )}
      {!readOnly && players.length >= 2 && open && (
      <>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
          <Field label="Người chấp">
            <select
              className={`${inputCls} min-w-0 px-2.5`}
              value={a}
              onChange={(e) => {
                setFrom(e.target.value)
                setMsg(null)
              }}
            >
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          </div>
          <span aria-hidden="true" className="pb-3.5 text-muted">
            →
          </span>
          <div className="min-w-0 flex-1">
          <Field label="Người được chấp">
            <select
              className={`${inputCls} min-w-0 px-2.5`}
              value={b}
              onChange={(e) => {
                setTo(e.target.value)
                setMsg(null)
              }}
            >
              {!b && <option value="">Không còn ai</option>}
              {players
                .filter((p) => p.id !== a)
                .map((p) => (
                  <option key={p.id} value={p.id} disabled={!free(p.id)}>
                    {p.name}
                    {free(p.id) ? '' : ' (đã có cặp)'}
                  </option>
                ))}
            </select>
          </Field>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[0.9412rem]">Chấp mấy lỗ 10?</span>
          <div className="w-[8.5rem] shrink-0">
            <Stepper label="số lỗ 10 chấp" min={1} max={MAX_CHAP} value={n} onChange={(v) => setN(v ?? 1)} />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary flex-1"
            onClick={() => {
              setOpen(false)
              setMsg(null)
            }}
          >
            Xong
          </button>
          <button type="button" className="btn-primary flex-1" onClick={add}>
            + Thêm
          </button>
        </div>
        {msg && (
          <p role="status" className={`m-0 text-[0.8235rem] ${msg.ok ? 'text-go' : 'text-danger'}`}>
            {msg.text}
          </p>
        )}
      </Card>
      <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Mỗi cặp chỉ có một chiều: đã đặt A chấp B thì không đặt B chấp A được nữa; muốn đổi chiều thì xoá cặp cũ. Bỏ người khỏi danh sách chơi thì các cặp của người đó cũng bỏ.</p>
      </>
      )}
    </Section>
  )
}

const KIND_TITLE: Record<ChapKind, (bonus: number) => string> = {
  mom: () => 'Luật chấp móm',
  clear: () => 'Luật chấp dọn bàn',
  win: (bonus) => `Luật chấp thắng cộng ${bonus} lá`,
}
const KIND_SHORT: Record<ChapKind, (bonus: number) => string> = {
  mom: () => 'móm',
  clear: () => 'dọn bàn',
  win: (bonus) => `thắng cộng ${bonus} lá`,
}
/** Ghi chú dưới mỗi cặp: luật có tác dụng thế nào. */
const KIND_HINT: Record<ChapKind, (a: string, b: string, bonus: number) => string> = {
  mom: (a, b) => `${a} thắng: ${b} móm không nhân hệ số móm`,
  clear: (a, b) => `${a} thắng dọn bàn: lá của ${b} không nhân hệ số dọn bàn`,
  win: (a, b, bonus) => `${a} thắng: ${b} không trả ${bonus} lá thắng ván`,
}

/**
 * Thẻ một luật chấp móm / dọn bàn / thắng cộng lá: "A chấp B", có tác dụng khi A thắng ván. Đặt được cả hai chiều;
 * hai người chấp qua lại thì giữa hai người không tính luật đó. `value` là cả danh sách (mọi loại), thẻ chỉ sửa loại `kind`.
 * `bonus`: số lá thắng ván cộng (luật thắng cộng lá cần lớn hơn 0 mới có tác dụng).
 */
function ChapKindCard({ kind, players, value, onChange, readOnly, right, bonus }: { kind: ChapKind; players: Player[]; value: ChapRule[]; onChange: (v: ChapRule[]) => void; readOnly?: boolean; right?: string; bonus: number }) {
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const ids = players.map((p) => p.id)
  const who = (id: string) => players.find((p) => p.id === id) ?? { id, name: '?', color: '#888' }
  const mine = value.filter((x) => x.kind === kind)
  const has = (a: string, b: string) => mine.some((x) => x.from === a && x.to === b)
  const a = ids.includes(from) ? from : (ids.find((x) => ids.some((y) => y !== x && !has(x, y))) ?? ids[0])
  const free = (y: string) => y !== a && !has(a, y)
  const b = ids.includes(to) && free(to) ? to : (ids.find(free) ?? '')
  const off = kind === 'win' && !bonus
  const title = KIND_TITLE[kind](bonus)

  const add = () => {
    if (!b) return setMsg({ ok: false, text: `${who(a).name} đã chấp ${KIND_SHORT[kind](bonus)} mọi người.` })
    onChange(addChapRule(value, a, b, kind))
    setMsg({ ok: true, text: `Đã thêm: ${who(a).name} chấp ${who(b).name} ${KIND_SHORT[kind](bonus)}.` })
    setTo('')
  }

  return (
    <Section title={title} right={right ?? (mine.length ? `${mine.length} cặp` : 'chưa có')}>
      {mine.length > 0 && (
        <Card className="overflow-hidden">
          {mine.map((x) => (
            <div key={`${x.from}-${x.to}`} className="flex items-center gap-2 border-b border-hairline py-2 pr-2 pl-3 last:border-b-0">
              <Avatar p={who(x.from)} size={26} />
              <span className="min-w-0 flex-1 text-[0.9412rem] leading-snug">
                <b className="font-semibold">{who(x.from).name}</b> chấp <b className="font-semibold">{who(x.to).name}</b>
                <span className="block text-[0.7647rem] text-muted">
                  {has(x.to, x.from) ? 'Hai người chấp qua lại: giữa hai người không tính luật này' : KIND_HINT[kind](who(x.from).name, who(x.to).name, bonus)}
                </span>
              </span>
              {!readOnly && (
                <button
                  type="button"
                  className="h-11 shrink-0 px-1.5 text-[0.8235rem] font-semibold text-danger"
                  aria-label={`Xoá luật ${who(x.from).name} chấp ${who(x.to).name} ${KIND_SHORT[kind](bonus)}`}
                  onClick={() => {
                    onChange(value.filter((y) => !(y.kind === kind && y.from === x.from && y.to === x.to)))
                    setMsg(null)
                  }}
                >
                  Xoá
                </button>
              )}
            </div>
          ))}
        </Card>
      )}
      {readOnly && !mine.length && <Card className="px-4 py-3 text-[0.8824rem] text-muted">Chưa có {title.toLowerCase()}.</Card>}
      {off && !readOnly && <p className="m-0 px-0.5 text-[0.7647rem] text-amber-ink">Đặt ô "Thắng ván cộng mấy" ở mục Luật chơi lớn hơn 0 thì luật này mới có tác dụng.</p>}
      {!readOnly && !off && players.length >= 2 && (!open ? (
        <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
          + Thêm {title.toLowerCase()}
        </button>
      ) : (
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Field label="Người chấp">
                <select className={`${inputCls} min-w-0 px-2.5`} value={a} onChange={(e) => {
                    setFrom(e.target.value)
                    setMsg(null)
                  }}>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <span aria-hidden="true" className="pb-3.5 text-muted">
              →
            </span>
            <div className="min-w-0 flex-1">
              <Field label="Người được chấp">
                <select className={`${inputCls} min-w-0 px-2.5`} value={b} onChange={(e) => {
                    setTo(e.target.value)
                    setMsg(null)
                  }}>
                  {!b && <option value="">Không còn ai</option>}
                  {players
                    .filter((p) => p.id !== a)
                    .map((p) => (
                      <option key={p.id} value={p.id} disabled={!free(p.id)}>
                        {p.name}
                        {free(p.id) ? '' : ' (đã có)'}
                      </option>
                    ))}
                </select>
              </Field>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => {
                setOpen(false)
                setMsg(null)
              }}>
              Xong
            </button>
            <button type="button" className="btn-primary flex-1" onClick={add}>
              + Thêm
            </button>
          </div>
          {msg && (
            <p role="status" className={`m-0 text-[0.8235rem] ${msg.ok ? 'text-go' : 'text-danger'}`}>
              {msg.text}
            </p>
          )}
        </Card>
      ))}
    </Section>
  )
}

/** Ba thẻ luật chấp móm, dọn bàn, thắng cộng lá, đặt dưới thẻ luật chấp lỗ 10. */
export function ChapMoreCards(props: { players: Player[]; value: ChapRule[]; onChange: (v: ChapRule[]) => void; readOnly?: boolean; right?: string; bonus: number }) {
  return (
    <>
      {(['mom', 'clear', 'win'] as const).map((k) => (
        <ChapKindCard key={k} kind={k} {...props} />
      ))}
      {!props.readOnly && props.players.length >= 2 && (
        <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Luật chấp móm, dọn bàn, thắng cộng lá chỉ tính khi người chấp thắng ván. Đặt được cả hai chiều: hai người chấp qua lại thì giữa hai người tính lá bình thường.</p>
      )}
    </>
  )
}
