import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { backend } from '../data/store'
import { Empty } from '../ui'

/** Link mời /moi/{mã mời}: vào nhóm rồi chuyển sang trang nhóm (mã mời không nằm lại trên đường dẫn). */
export function Moi() {
  const { key = '' } = useParams()
  const nav = useNavigate()
  const [err, setErr] = useState('')
  useEffect(() => {
    let alive = true
    backend
      .joinByInvite(key.toUpperCase())
      .then((id) => {
        if (!alive) return
        if (id) void nav(`/g/${id}`, { replace: true })
        else setErr('Link đã cũ (chủ nhóm đã đổi mã), chép thiếu, hoặc máy này bị chủ nhóm chặn. Nhờ chủ nhóm gửi lại link mời mới nhất.')
      })
      .catch((e: Error) => alive && setErr(e.message))
    return () => {
      alive = false
    }
  }, [key, nav])
  if (!err) return null
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5">
      <Empty title="Link mời không dùng được">{err}</Empty>
      <Link to="/" className="btn-secondary no-underline">
        Về trang đầu
      </Link>
    </main>
  )
}
