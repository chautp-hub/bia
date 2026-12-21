import { useState } from 'react'
import type { EditLog, Session } from '../data/types'
import { titleHasDate, viDate } from '../lib/dates'
import { fullTime, hhmm, logText, logTitle, logWho, shortTime } from '../lib/logs'
import { Card, Empty, Section } from '../ui'

/**
 * Tab Logs: mỗi lần có người sửa hoặc xoá kết quả đã lưu (ván Live, bảng giấy). Mới nhất trên cùng.
 * Bấm một dòng thì xem chi tiết dạng chữ. Ai trong nhóm cũng xem được; không ai xoá được.
 */
export function Logs({ s, clubName }: { s: Session; clubName: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const logs = (s.logs ?? []).map((l, i) => ({ l, i })).reverse()
  const session = [titleHasDate(s.title, s.date) ? s.title : `${s.title} (${viDate(s.date)})`, clubName].join(' · ')
  const cur = open === null ? undefined : s.logs?.[open]

  if (cur) {
    const copy = () => {
      void navigator.clipboard?.writeText(logText(cur, session)).then(() => setCopied(true))
    }
    return (
      <>
        <h1 className="display m-0 text-[1.6471rem] leading-tight font-bold">{logTitle(cur)}</h1>
        <Card className="flex flex-col gap-2.5 p-4 text-[0.9412rem]">
          <Item k="Buổi">{session}</Item>
          <Item k="Việc">
            {cur.act === 'edit' ? 'Sửa kết quả' : 'Xoá'} {cur.kind === 'live' ? `ván ${cur.no} (Chơi Live)` : `bảng giấy ${cur.no} (Ghi giấy)`}
            {cur.made ? `, ${cur.kind === 'live' ? 'ván nhập' : 'bảng tạo'} lúc ${hhmm(cur.made)}` : ''}
          </Item>
          <Item k={cur.act === 'edit' ? 'Người sửa' : 'Người xoá'}>{logWho(cur)}</Item>
          <Item k="Thời gian">{fullTime(cur.at)}</Item>
          <Item k={cur.act === 'edit' ? 'Trước khi sửa' : 'Trước khi xoá'}>
            <Lines text={cur.before} />
          </Item>
          {cur.act === 'edit' && (
            <Item k="Sau khi sửa">
              <Lines text={cur.after ?? ''} />
            </Item>
          )}
        </Card>
        <div className="flex gap-2">
          <button className="btn-secondary flex-1" onClick={copy}>
            {copied ? 'Đã chép' : 'Chép nội dung'}
          </button>
          <button
            className="btn-primary flex-1"
            onClick={() => {
              setOpen(null)
              setCopied(false)
            }}
          >
            Đóng
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <h1 className="display m-0 text-[1.6471rem] leading-tight font-bold">Logs</h1>
      {!logs.length ? (
        <Empty title="Chưa có ai sửa, xoá kết quả">Mỗi lần có người sửa hoặc xoá kết quả một ván Live hay một bảng giấy đã lưu, app ghi lại ở đây.</Empty>
      ) : (
        <Section title="Các lần sửa, xoá" right={`${logs.length} lần · mới nhất trên cùng`}>
          <Card className="overflow-hidden">
            {logs.map(({ l, i }) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setOpen(i)
                  scrollTo(0, 0)
                }}
                className="flex min-h-14 w-full items-center gap-3 border-b border-hairline px-4 py-2.5 text-left last:border-b-0"
              >
                <Badge l={l} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[0.9412rem] font-medium">{l.kind === 'live' ? `Ván ${l.no} (Live)` : `Bảng giấy ${l.no}`}</span>
                  <span className="truncate text-[0.7647rem] text-muted">
                    {shortTime(l.at)} · {l.who}
                    {l.boss ? ' (chủ nhóm)' : ''}
                  </span>
                </span>
                <span className="text-muted" aria-hidden>
                  ›
                </span>
              </button>
            ))}
          </Card>
          <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Chỉ ghi khi có người sửa hoặc xoá kết quả đã lưu (Chơi Live và Ghi giấy). Lưu ván mới không ghi. Không ai xoá được logs.</p>
        </Section>
      )}
    </>
  )
}

function Badge({ l }: { l: EditLog }) {
  return l.act === 'edit' ? (
    <span className="shrink-0 rounded-md bg-amber-soft px-1.5 py-0.5 text-[0.7059rem] font-semibold text-amber-ink">Sửa</span>
  ) : (
    <span className="shrink-0 rounded-md bg-danger/15 px-1.5 py-0.5 text-[0.7059rem] font-semibold text-danger">Xoá</span>
  )
}

function Item({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-[0.7647rem] text-muted">{k}</span>
      <span>{children}</span>
    </div>
  )
}

function Lines({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((x, i) => (
        <span key={i} className="block">
          {x}
        </span>
      ))}
    </>
  )
}
