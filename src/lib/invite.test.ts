import { describe, expect, it } from 'vitest'
import { invitePath, inviteText, linkPath, newInviteKey } from './invite'

describe('mã mời', () => {
  it('mã mới: 10 ký tự dễ đọc, gõ lại được kiểu nào cũng nhận', () => {
    for (let i = 0; i < 200; i++) {
      const k = newInviteKey()
      expect(k).toMatch(/^[A-HJ-NP-Z2-9]{10}$/)
      expect(invitePath(inviteText(k))).toBe(`/moi/${k}`)
      expect(invitePath(` ${k.toLowerCase()} `)).toBe(`/moi/${k}`)
    }
  })
  it('mã 6 số của nhóm cũ vẫn vào bằng mã nhóm; sai dạng thì không nhận', () => {
    expect(invitePath('550011')).toBe('/g/550011')
    expect(inviteText('550011')).toBe('550011')
    for (const bad of ['', '55001', '5500111', 'ABCDE-FGHI0', 'ABCDE']) expect(invitePath(bad)).toBeNull()
  })
  it('dán link mời: lấy ra đường dẫn vào nhóm; chỉ nhận link, không nhận mã gõ tay', () => {
    expect(linkPath('https://bia-ga.web.app/moi/ABCDEFGHJK')).toBe('/moi/ABCDEFGHJK')
    expect(linkPath('Vào nhóm nhé: https://bia-ga.web.app/moi/abcdefghjk ')).toBe('/moi/ABCDEFGHJK')
    expect(linkPath('https://bia-ga.web.app/g/550011')).toBe('/g/550011')
    for (const bad of ['', 'ABCDEFGHJK', '550011', 'https://bia-ga.web.app/', 'https://bia-ga.web.app/moi/ABC', 'https://bia-ga.web.app/moi/ABCDEFGHJ0']) expect(linkPath(bad)).toBeNull()
  })
})
