import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AccountPill } from '../AccountCard'
import { useAccount } from '../data/account'
import { recentClubs } from '../data/store'
import { InstallRow } from '../InstallGuide'
import { firebaseEnabled } from '../lib/firebase'
import { Avatar, Card, Empty, inputCls, PlayingCard, Section } from '../ui'

/** Hai lá bài xoè và hai viên bi trên mặt nỉ. */
function HeaderArt() {
  return (
    <div className="relative h-[78px] w-[104px] shrink-0" aria-hidden="true">
      <span className="absolute top-0 left-1 origin-bottom -rotate-12">
        <PlayingCard value={10} size={40} />
      </span>
      <span className="absolute top-1 left-8 origin-bottom rotate-6">
        <PlayingCard value={2} size={40} />
      </span>
      <span className="absolute right-0 bottom-0">
        <Avatar p={{ name: '1', color: '#f2c21b' }} size={28} />
      </span>
      <span className="absolute right-6 bottom-[-4px]">
        <Avatar p={{ name: '3', color: '#c8202f' }} size={24} />
      </span>
    </div>
  )
}

/** Màn đầu: các nhóm đã vào trên máy này, vào nhóm bằng mã mời, nút tạo nhóm mới. */
export function Home() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const recent = recentClubs()
  const acc = useAccount()

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="felt flex flex-col gap-2 px-5 pt-[max(env(safe-area-inset-top),0.75rem)] pb-5 text-white">
        <div className="flex justify-start pt-2">
          <AccountPill />
        </div>
        <div className="flex items-end gap-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="display m-0 text-[2.2rem] leading-none font-bold">Sổ bi-a Gà</h1>
            <p className="m-0 mt-1.5 text-[0.8824rem] text-[#cfe3d7]">Tự xếp thứ tự đánh, tự cộng lá cho cả nhóm.</p>
          </div>
          <HeaderArt />
        </div>
      </header>
      <div className="rail" />
      <main className="flex flex-col gap-5 px-5 pt-5 pb-10">
        <Section title="Nhóm của bạn">
          {recent.length > 0 ? (
            <Card className="overflow-hidden">
              {recent.map((r) => (
                <Link key={r.id} to={`/g/${r.id}`} className="flex min-h-[3.5294rem] items-center gap-3 border-b border-hairline px-4 py-2 text-ink no-underline last:border-b-0">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[0.9412rem] font-semibold">{r.name}</span>
                    <span className="text-[0.7941rem] text-muted">mã {r.id}</span>
                  </span>
                  <span className="text-muted">›</span>
                </Link>
              ))}
            </Card>
          ) : (
            <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Máy này chưa vào nhóm nào. Nhập mã mời bạn bè gửi ở bên dưới.</p>
          )}
          {acc?.google ? (
            <Link to="/tao-nhom" className="btn-secondary no-underline">
              + Tạo nhóm mới
            </Link>
          ) : (
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Muốn tạo nhóm riêng thì bấm Đăng nhập ở góc trái phía trên. Vào nhóm của người khác chỉ cần mã mời.</p>
          )}
        </Section>

        <Section title="Vào nhóm bằng mã mời">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (/^\d{6}$/.test(code)) nav(`/g/${code}`)
            }}
          >
            <input className={inputCls} inputMode="numeric" maxLength={6} placeholder="Mã mời 6 số" aria-label="Mã mời" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button className="btn-primary w-28! shrink-0" disabled={code.length !== 6}>
              Vào
            </button>
          </form>
        </Section>

        <InstallRow />
        {!firebaseEnabled && <Empty title="Đang chạy trên máy này">Chưa cấu hình Firebase nên dữ liệu chỉ lưu trên máy này, chưa chia sẻ mã mời cho máy khác được.</Empty>}
      </main>
    </div>
  )
}
