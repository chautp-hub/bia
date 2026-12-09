import { useState } from 'react'
import { Link } from 'react-router'
import { updateGroup, updateSession } from '../data/store'
import type { Club, Group, Session } from '../data/types'
import { addPlayer, MAX_PLAYERS, removePlayer, rulesLocked, started } from '../lib/bia'
import { Avatar, Card, Chip, Row, Section } from '../ui'
import { RulesForm } from './RulesForm'

/** Tab "Người & luật": người chơi của buổi (chọn từ thành viên nhóm), luật, kết thúc buổi. */
export function Nhom({ s, g, club }: { s: Session; g: Group; club: Club }) {
  const [err, setErr] = useState('')
  const locked = started(g)
  const rLocked = rulesLocked(s.groups)
  const catchErr = (p: Promise<unknown>) => p.catch((e: Error) => setErr(e.message))
  const free = club.members.filter((m) => !g.players.some((p) => p.id === m.id))

  return (
    <>
      <h1 className="display m-0 text-[1.6471rem] leading-tight font-bold">Người & luật</h1>

      <Section title="Người chơi" right={`${g.players.length}/${MAX_PLAYERS}`}>
        <Card className="overflow-hidden">
          {g.players.map((p) => (
            <Row key={p.id}>
              <Avatar p={p} size={28} />
              <span className="flex-1 font-medium">{p.name}</span>
              {!locked && (
                <button onClick={() => catchErr(updateGroup(s, g.id, (x) => removePlayer(x, p.id)))} className="text-[0.8235rem] font-semibold text-danger">
                  Bỏ
                </button>
              )}
            </Row>
          ))}
          {g.players.length === 0 && <Row className="text-[0.8235rem] text-muted">Chưa có ai chơi.</Row>}
        </Card>
        {locked ? (
          <p className="m-0 text-[0.7647rem] text-muted">Đã lưu ván nên khoá danh sách để số lá không lệch.</p>
        ) : (
          g.players.length < MAX_PLAYERS && (
            <>
              {free.length > 0 ? (
                <div className="flex flex-wrap gap-1.5" aria-label="Thêm thành viên vào buổi">
                  {free.map((m) => (
                    <Chip key={m.id} active={false} onClick={() => catchErr(updateGroup(s, g.id, (x) => addPlayer(x, m)))}>
                      + {m.name}
                    </Chip>
                  ))}
                </div>
              ) : (
                <p className="m-0 text-[0.7647rem] text-muted">
                  Mọi thành viên đã vào buổi. Thêm thành viên mới ở <Link to={`/g/${club.id}/quan-tri`}>Quản trị</Link>.
                </p>
              )}
            </>
          )
        )}
      </Section>

      <Section title="Luật chơi" right={rLocked ? 'đã khoá' : 'sửa được tới khi lưu ván đầu'}>
        <Card className="p-4">
          <RulesForm value={s.rules} disabled={rLocked} onChange={(rules) => catchErr(updateSession(s, (x) => (rulesLocked(x.groups) ? x : { ...x, rules })))} />
        </Card>
        <Card className="flex flex-col gap-1 p-4 text-[0.8235rem] text-muted">
          <span>Hết ván: còn bao nhiêu lá thì âm bấy nhiêu, người thắng cộng tổng số đó.</span>
          <span>Lỗ 10 chung: mỗi lỗ ăn 1 lá của từng người còn lại.</span>
          <span>Lỗ 10 riêng (đền): mỗi lỗ ăn số lá bằng số người của ván, của người đánh ngay trước.</span>
        </Card>
      </Section>

      <Section title="Buổi chơi">
        {s.ended ? (
          <button className="btn-secondary" onClick={() => catchErr(updateSession(s, (x) => ({ ...x, ended: false })))}>
            Mở lại buổi để chơi tiếp
          </button>
        ) : (
          <button
            className="btn-secondary text-danger!"
            onClick={() => {
              if (confirm('Kết thúc buổi? Buổi chuyển sang mục "Đã chơi xong", ván đang dở không được tính.')) catchErr(updateSession(s, (x) => ({ ...x, ended: true })))
            }}
          >
            Kết thúc buổi chơi
          </button>
        )}
      </Section>
      {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
    </>
  )
}
