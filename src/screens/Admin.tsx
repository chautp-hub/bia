import { Navigate, useParams } from 'react-router'

/** Link cũ /quan-tri: nay là tab Thành viên của trang nhóm. */
export function Admin() {
  const { code = '' } = useParams()
  return <Navigate to={`/g/${code}/thanh-vien`} replace />
}
