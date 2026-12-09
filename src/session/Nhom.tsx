import { useState } from 'react'
import { backend, updateGroup } from '../data/store'
import type { Group, Session } from '../data/types'
import { addPlayer, MAX_GROUPS, MAX_PLAYERS, newGroup, removePlayer, rulesLocked, started } from '../lib/bia'
import { Avatar, Card, inputCls, Row, Section } from '../ui'
import { RulesForm } from './RulesForm'

export function Nhom({ s, g, onGroup }: { s: Session; g: Group; onGroup: (id: string) => void }) {
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const locked = started(g)
  const rLocked = rulesLocked(s.groups)
  const catchErr = (p: Promise<unknown>) => p.catch((e: Error) => setErr(e.message))

  return (
    <>
      <h1 className="display m-0 text-[1.6471rem] leading-tight font-bold">Nhóm & luật</h1>

      <Section title={`Người chơi ${g.name}`} right={`${g.players.length}/${MAX_PLAYERS}`}>
        <Card className="overflow-hidden">
          {g.players.map((p) => (
            <Row key={p.id}>
              <Avatar p={p} size={28} />
              <span className="flex-1 font-medium">{p.name}</span>
              {!locked && (
                <button onClick={() => catchErr(updateGroup(s.id, g.id, (x) => removePlayer(x, p.id)))} className="text-[0.8235rem] font-semibold text-danger">
                  Bỏ
                </button>
              )}
            </Row>
          ))}
        </Card>
        {locked ? (
          <p className="m-0 text-[0.7647rem] text-muted">Đã lưu ván nên khoá danh sách để số lá không lệch.</p>
        ) : (
          g.players.length < MAX_PLAYERS && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const n = name.trim()
                if (!n) return
                setName('')
                catchErr(updateGroup(s.id, g.id, (x) => addPlayer(x, n, `${x.id}${Date.now().toString(36)}`)))
              }}
            >
              <input className={inputCls} value={name} maxLength={20} placeholder="Tên người chơi" aria-label="Tên người chơi" onChange={(e) => setName(e.target.value)} />
              <button className="btn-primary w-24! shrink-0">Thêm</button>
            </form>
          )
        )}
      </Section>

      {s.groups.length < MAX_GROUPS && (
        <button
          className="btn-secondary"
          onClick={() =>
            catchErr(
              backend.mutate(s.id, (x) => ({ ...x, groups: [...x.groups, newGroup('B', 'Nhóm B', [])] })).then(() => onGroup('B')),
            )
          }
        >
          Thêm nhóm B
        </button>
      )}

      <Section title="Luật chơi" right={rLocked ? 'đã khoá' : 'sửa được tới khi lưu ván đầu'}>
        <Card className="p-4">
          <RulesForm value={s.rules} disabled={rLocked} onChange={(rules) => catchErr(backend.mutate(s.id, (x) => (rulesLocked(x.groups) ? x : { ...x, rules })))} />
        </Card>
        <Card className="flex flex-col gap-1 p-4 text-[0.8235rem] text-muted">
          <span>Hết ván: còn bao nhiêu lá thì âm bấy nhiêu, người thắng cộng tổng số đó.</span>
          <span>Lỗ 10 chung: mỗi lỗ ăn 1 lá của từng người còn lại.</span>
          <span>Lỗ 10 riêng (đền): mỗi lỗ ăn số lá bằng số người của ván, của người đánh ngay trước.</span>
        </Card>
      </Section>
      {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
    </>
  )
}
