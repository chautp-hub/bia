import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { SavingOverlay } from './SavingOverlay'
import './index.css'
import './theme'
import './pwa'
import { Admin } from './screens/Admin'
import { ClubHome } from './screens/ClubHome'
import { CreateClub } from './screens/CreateClub'
import { Home } from './screens/Home'
import { Moi } from './screens/Moi'
import { NewSession } from './screens/NewSession'
import { SessionScreen } from './screens/SessionScreen'
import { AutoPush, ThongBaoScreen } from './screens/ThongBao'
import { MemberScreen } from './screens/MemberScreen'
import { SettleMany } from './screens/SettleMany'
import { TatCaNhom } from './screens/TatCaNhom'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/tao-nhom" element={<CreateClub />} />
        <Route path="/thong-bao" element={<ThongBaoScreen />} />
        <Route path="/tat-ca-nhom" element={<TatCaNhom />} />
        <Route path="/moi/:key" element={<Moi />} />
        <Route path="/g/:code" element={<ClubHome />} />
        <Route path="/g/:code/them" element={<NewSession />} />
        <Route path="/g/:code/quan-tri" element={<Admin />} />
        <Route path="/g/:code/thanh-toan" element={<SettleMany />} />
        <Route path="/g/:code/b/:sid/:tab?" element={<SessionScreen />} />
        <Route path="/g/:code/thanh-vien/:mid" element={<MemberScreen />} />
        <Route path="/g/:code/:tab" element={<ClubHome />} />
        <Route path="*" element={<Home />} />
      </Routes>
      <SavingOverlay />
      <AutoPush />
    </BrowserRouter>
  </StrictMode>,
)
