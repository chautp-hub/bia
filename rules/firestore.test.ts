/**
 * Test luật firestore.rules trên trình giả lập Firestore (cần Java):
 *   npm run test:rules
 * GitHub Actions chạy file này cho mọi PR.
 */
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, runTransaction, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import type { DraftResult, Rules, Session } from '../src/data/types'
import { changeRules, emptyDraft, finishGame, flipExempt, newGroup, toggleClear, toggleMom, toResults } from '../src/lib/bia'

let env: RulesTestEnvironment
const CODE = '123456'
const club = (uid: string) => ({ name: 'Bi-a Thứ Sáu', members: [{ id: 'm1', name: 'Tùng', color: '#000' }], createdBy: uid, admins: [uid], uids: [uid], updatedAt: 1 })
const session = (uid: string, extra: object = {}) => ({
  club: CODE,
  title: 'Buổi 09/12/2026',
  place: '',
  date: '2026-12-09',
  rules: { cards: 9, momFirst: true, momDouble: false },
  groups: [{ id: 'A', name: 'Bàn', players: [], games: [{ order: [], res: null }] }],
  ended: false,
  createdBy: uid,
  updatedAt: 1,
  ...extra,
})
const db = (uid: string | null) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore()
/** Tài khoản đã gắn Google. */
const gdb = (uid: string) => env.authenticatedContext(uid, { email: uid + '@gmail.com', firebase: { sign_in_provider: 'google.com', identities: { 'google.com': [uid + '-g'] } } }).firestore()

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-bia', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'clubs', CODE), club('admin'))
    await setDoc(doc(c.firestore(), 'clubs', CODE, 'sessions', 's1'), session('admin'))
  })
})

describe('nhóm chơi', () => {
  it('tạo nhóm: phải đăng nhập Google; mình là chủ nhóm và thành viên duy nhất', async () => {
    await assertSucceeds(setDoc(doc(gdb('u1'), 'clubs', '654321'), { ...club('u1'), ownerName: 'Tùng' }))
    await assertFails(setDoc(doc(gdb('u1'), 'clubs', '654322'), { ...club('u1'), admins: ['u1', 'u2'] }))
    await assertFails(setDoc(doc(gdb('u1'), 'clubs', 'abc'), club('u1')))
    await assertFails(setDoc(doc(db(null), 'clubs', '654323'), club('u1')))
  })
  it('tài khoản ẩn danh (chỉ có mã mời) không tạo được nhóm', async () => {
    await assertFails(setDoc(doc(db('u1'), 'clubs', '654324'), club('u1')))
    const anon = env.authenticatedContext('u2', { firebase: { sign_in_provider: 'anonymous', identities: {} } }).firestore()
    await assertFails(setDoc(doc(anon, 'clubs', '654325'), club('u2')))
  })
  it('có mã thì đọc được nhóm và tự vào nhóm, nhưng không liệt kê được các nhóm', async () => {
    await assertSucceeds(getDoc(doc(db('khach'), 'clubs', CODE)))
    await assertSucceeds(updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') }))
    await assertFails(updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('nguoi-khac') }))
    // Không chèn lặp uid để làm đầy danh sách.
    await assertFails(updateDoc(doc(db('k2'), 'clubs', CODE), { uids: ['admin', 'khach', 'k2', ...Array(300).fill('admin')] }))
    await assertFails(updateDoc(doc(db('k2'), 'clubs', CODE), { uids: ['admin', 'khach', 'k2', 'k2'] }))
    await assertFails(getDocs(collection(db('khach'), 'clubs')))
  })
  it('chỉ quản trị sửa danh sách thành viên', async () => {
    const add = { members: [...club('admin').members, { id: 'm2', name: 'Hải', color: '#111' }] }
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE), add))
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    await assertFails(updateDoc(doc(db('khach'), 'clubs', CODE), add))
    await assertFails(updateDoc(doc(db('khach'), 'clubs', CODE), { members: [], uids: arrayUnion('khach') }))
  })
  it('luật mặc định của nhóm: chỉ quản trị sửa, giá trị phải hợp lệ', async () => {
    const ok = { defaults: { rules: { cards: 9, momFirst: true, momDouble: false }, rate: 10000, split: 'games', mode: 'la' } }
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE), ok))
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE), { defaults: { ...ok.defaults, rules: { cards: 50, momFirst: true, momDouble: false } } }))
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE), { defaults: { ...ok.defaults, split: 'abc' } }))
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE), { defaults: { ...ok.defaults, rules: { ...ok.defaults.rules, momMul: 3, clearMul: 4 } } }))
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE), { defaults: { ...ok.defaults, rules: { ...ok.defaults.rules, momMul: 0 } } }))
    // Thắng ván cộng mấy: 0 đến 20 lá.
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE), { defaults: { ...ok.defaults, rules: { ...ok.defaults.rules, winBonus: 2 } } }))
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE), { defaults: { ...ok.defaults, rules: { ...ok.defaults.rules, winBonus: -1 } } }))
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE), { defaults: { ...ok.defaults, rules: { ...ok.defaults.rules, winBonus: 21 } } }))
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    await assertFails(updateDoc(doc(db('khach'), 'clubs', CODE), ok))
  })
})

describe('buổi chơi', () => {
  it('người chưa vào nhóm không xem, không ghi được', async () => {
    await assertFails(getDoc(doc(db('la'), 'clubs', CODE, 'sessions', 's1')))
    await assertFails(getDocs(collection(db('la'), 'clubs', CODE, 'sessions')))
    await assertFails(setDoc(doc(db('la'), 'clubs', CODE, 'sessions', 's2'), session('la')))
  })
  it('chỉ có mã mời (chưa đăng nhập Google): xem được, không tạo, không ghi', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    await assertSucceeds(getDocs(collection(db('khach'), 'clubs', CODE, 'sessions')))
    await assertSucceeds(getDoc(doc(db('khach'), 'clubs', CODE, 'sessions', 's1')))
    await assertFails(setDoc(doc(db('khach'), 'clubs', CODE, 'sessions', 's2'), session('khach')))
    await assertFails(setDoc(doc(db('khach'), 'clubs', CODE, 'sessions', 's1'), session('admin', { ended: true })))
    await assertFails(deleteDoc(doc(db('khach'), 'clubs', CODE, 'sessions', 's1')))
  })
  it('đăng nhập Google và đã vào nhóm: tạo buổi, ghi buổi của mình; buổi người khác chỉ xem', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    await assertSucceeds(setDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's2'), session('khach')))
    await assertSucceeds(setDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's2'), session('khach', { ended: true })))
    // Không đổi được người tạo buổi.
    await assertFails(setDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's2'), session('admin')))
    // Buổi do chủ nhóm tạo: xem được, không sửa, không xoá được.
    await assertSucceeds(getDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's1')))
    await assertFails(setDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's1'), session('admin', { ended: true })))
    await assertFails(deleteDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's1')))
    // Chủ nhóm sửa được buổi người khác tạo (toàn quyền), nhưng không đổi người tạo buổi.
    await assertSucceeds(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's2'), session('khach')))
    await assertFails(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's2'), session('admin')))
    // Đăng nhập Google nhưng chưa vào nhóm: không tạo được.
    await assertFails(setDoc(doc(gdb('la'), 'clubs', CODE, 'sessions', 's9'), session('la')))
  })
  it('người đang chơi trong buổi (Google, đã chọn Tôi là ai): ghi ván, tiền bàn, thanh toán, kết thúc; không sửa luật, không xoá buổi', async () => {
    const j = (uid: string, member: string, extra: object = {}) => ({ uid, google: true, device: 'iPhone', joinedAt: 1, seenAt: 1, member, ...extra })
    await env.withSecurityRulesDisabled(async (c) => {
      const f = c.firestore()
      await updateDoc(doc(f, 'clubs', CODE), { uids: ['admin', 'p1', 'p2', 'p3'] })
      await setDoc(doc(f, 'clubs', CODE, 'sessions', 's3'), session('admin', { who: ['m1'] }))
      await setDoc(doc(f, 'clubs', CODE, 'joins', 'p1'), j('p1', 'm1'))
      await setDoc(doc(f, 'clubs', CODE, 'joins', 'p2'), j('p2', 'm2'))
      await setDoc(doc(f, 'clubs', CODE, 'joins', 'p3'), j('p3', 'm1', { removedAt: 5 }))
    })
    const ref = (d: ReturnType<typeof db>) => doc(d, 'clubs', CODE, 'sessions', 's3')
    const groups = [{ id: 'A', name: 'Bàn', players: [{ id: 'm1', name: 'Tùng', color: '#000' }], games: [{ order: ['m1'], res: null }] }]
    // Có trong buổi: thêm bớt người, ghi ván, kết thúc, mở lại.
    await assertSucceeds(updateDoc(ref(gdb('p1')), { groups, who: ['m1'], updatedAt: 2 }))
    await assertSucceeds(updateDoc(ref(gdb('p1')), { ended: true }))
    await assertSucceeds(updateDoc(ref(gdb('p1')), { ended: false }))
    // Tiền bàn, kế toán, thanh toán được.
    await assertSucceeds(updateDoc(ref(gdb('p1')), { fee: { amount: 1000, payer: null, split: 'equal' }, accountant: 'm1' }))
    await assertSucceeds(updateDoc(ref(gdb('p1')), { paid: ['m1'] }))
    // Không sửa luật, giá lá, tên buổi; không xoá buổi.
    await assertFails(updateDoc(ref(gdb('p1')), { rules: { cards: 5, momFirst: true, momDouble: false } }))
    await assertFails(updateDoc(ref(gdb('p1')), { rate: 5000 }))
    await assertFails(updateDoc(ref(gdb('p1')), { title: 'Đổi tên' }))
    await assertFails(deleteDoc(ref(gdb('p1'))))
    // Không có trong buổi, bị chủ nhóm xoá, hoặc chưa đăng nhập Google: không ghi được.
    await assertFails(updateDoc(ref(gdb('p2')), { ended: true }))
    await assertFails(updateDoc(ref(gdb('p3')), { ended: true }))
    await assertFails(updateDoc(ref(env.authenticatedContext('p1', { firebase: { sign_in_provider: 'anonymous', identities: {} } }).firestore()), { ended: true }))
  })
  it('đánh dấu thanh toán: danh sách người, sai dạng bị chặn', async () => {
    await assertSucceeds(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1'), session('admin', { ended: true, paid: ['t', 'h'] })))
    await assertFails(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1'), session('admin', { ended: true, paid: 'tất cả' })))
  })
  it('luật chấp: danh sách cặp, sai dạng hay quá nhiều thì bị chặn', async () => {
    const ref = doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1')
    const rules = { cards: 9, momFirst: true, momDouble: false }
    await assertSucceeds(setDoc(ref, session('admin', { rules: { ...rules, chap: [{ from: 'c', to: 'j', n: 2 }] } })))
    await assertFails(setDoc(ref, session('admin', { rules: { ...rules, chap: 'c chấp j' } })))
    await assertFails(setDoc(ref, session('admin', { rules: { ...rules, chap: Array.from({ length: 16 }, (_, i) => ({ from: 'a' + i, to: 'b', n: 1 })) } })))
    // Chấp móm, dọn bàn, thắng cộng lá.
    await assertSucceeds(setDoc(ref, session('admin', { rules: { ...rules, chapMore: [{ from: 'c', to: 'j', kind: 'mom' }, { from: 'j', to: 'c', kind: 'mom' }] } })))
    await assertFails(setDoc(ref, session('admin', { rules: { ...rules, chapMore: 'c chấp j móm' } })))
    await assertFails(setDoc(ref, session('admin', { rules: { ...rules, chapMore: Array.from({ length: 91 }, (_, i) => ({ from: 'a' + i, to: 'b', kind: 'win' })) } })))
  })
  it('tiền bàn: số tiền nguyên, cách chia hợp lệ', async () => {
    const ok = { amount: 200000, payer: 't', split: 'equal' }
    const ref = doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1')
    await assertSucceeds(setDoc(ref, session('admin', { fee: ok })))
    await assertSucceeds(setDoc(ref, session('admin', { fee: { ...ok, payer: null, split: 'games' } })))
    await assertFails(setDoc(ref, session('admin', { fee: { ...ok, amount: -1 } })))
    await assertFails(setDoc(ref, session('admin', { fee: { ...ok, split: 'ngẫu nhiên' } })))
  })
  it('mỗi buổi đúng một bàn, dữ liệu sai dạng bị chặn', async () => {
    const g = session('admin').groups[0]
    await assertFails(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's3'), session('admin', { groups: [g, { ...g, id: 'B' }] })))
    await assertFails(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's3'), session('admin', { date: '9/12' })))
    await assertFails(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's3'), session('admin', { club: '999999' })))
    await assertFails(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's3'), session('admin', { rules: { cards: 0, momFirst: true, momDouble: false } })))
  })
  it('quy đổi lá, cách góp tiền bàn, kế toán: đúng dạng mới lưu được', async () => {
    const ref = doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1')
    const fee = { amount: 200000, payer: 't', split: 'equal', mode: 'la' }
    await assertSucceeds(setDoc(ref, session('admin', { rate: 10000, fee, accountant: 'h' })))
    await assertSucceeds(setDoc(ref, session('admin', { rate: 0, fee: { ...fee, mode: 'cash' }, accountant: null })))
    await assertFails(setDoc(ref, session('admin', { rate: -5 })))
    await assertFails(setDoc(ref, session('admin', { rate: '10k' })))
    await assertFails(setDoc(ref, session('admin', { fee: { ...fee, mode: 'vàng' } })))
    await assertFails(setDoc(ref, session('admin', { accountant: 5 })))
  })
  it('ghi ván như app: ngoại lệ, luật theo ván, sửa luật giữa buổi, cả bàn móm', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    const kdb = gdb('khach')
    const ref = doc(kdb, 'clubs', CODE, 'sessions', 's5')
    const P = (id: string, name: string) => ({ id, name, color: '#000' })
    const rules: Rules = { cards: 9, momFirst: true, momDouble: true, momMul: 2, clearMul: 3, exempt: { toan: { clear: true } } }
    const g0 = newGroup('A', 'Bàn', [P('chau', 'Châu'), P('jack', 'Jack'), P('toan', 'Toàn'), P('tom', 'Tôm')])
    await assertSucceeds(setDoc(ref, session('khach', { rules, groups: [g0] })))
    // Giống store.mutateSession: đọc, sửa, ghi lại trong transaction.
    const mutate = (fn: (s: Session) => Session) =>
      runTransaction(kdb, async (tx) => {
        const snap = await tx.get(ref)
        const { id: _id, ...rest } = fn({ ...(snap.data() as Omit<Session, 'id'>), id: 's5' })
        tx.set(ref, { ...rest, updatedAt: Date.now() })
      })
    const save = (draft: (d: Record<string, DraftResult>, r: Rules) => Record<string, DraftResult>) =>
      mutate((s) => {
        const g = s.groups[0]
        const game = g.games[g.games.length - 1]
        const r = game.rules ?? s.rules
        return { ...s, groups: [finishGame(g, toResults(draft(emptyDraft(game.order), r)), r)] }
      })
    // Ván 1: Châu thắng, ba người còn lại móm (như ảnh chụp).
    await assertSucceeds(save((d, r) => ({ ...d, chau: { ...d.chau, n: 0 }, jack: toggleMom(d.jack, r), toan: toggleMom(d.toan, r), tom: toggleMom(d.tom, r) })))
    // Sửa luật và ngoại lệ giữa buổi, rồi lưu ván 2 có dọn bàn.
    await assertSucceeds(mutate((s) => changeRules(s, flipExempt({ ...s.rules, momMul: 3 }, 'jack', 'mom'))))
    await assertSucceeds(save((d) => ({ ...d, jack: toggleClear({ ...d.jack, n: 0 }), chau: { ...d.chau, n: 3 }, toan: { ...d.toan, n: 2 }, tom: { ...d.tom, n: 1 } })))
  })
  it('người tạo buổi (gmail): chỉ ghi đúng email của mình, đã có thì không đổi; buổi cũ thì người tạo tự điền', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    const me = { name: 'Khách', email: 'khach@gmail.com' }
    const ref = doc(gdb('khach'), 'clubs', CODE, 'sessions', 's2')
    await assertFails(setDoc(ref, session('khach', { creator: { name: 'Khách', email: 'admin@gmail.com' } })))
    await assertFails(setDoc(ref, session('khach', { creator: { ...me, x: 1 } })))
    await assertSucceeds(setDoc(ref, session('khach', { creator: me })))
    await assertSucceeds(setDoc(ref, session('khach', { creator: me, ended: true })))
    await assertFails(setDoc(ref, session('khach', { creator: { ...me, name: 'Tên khác' } })))
    await assertFails(setDoc(ref, session('khach')))
    // Buổi cũ s1 (chủ nhóm tạo, chưa có creator): chủ nhóm điền được, người khác không.
    await assertSucceeds(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1'), session('admin', { creator: { name: 'Chủ', email: 'admin@gmail.com' } })))
  })
  it('xoá buổi: chỉ người tạo buổi', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    await setDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's2'), session('khach'))
    await assertFails(deleteDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's2')))
    await assertSucceeds(deleteDoc(doc(gdb('khach'), 'clubs', CODE, 'sessions', 's2')))
    await assertSucceeds(deleteDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1')))
  })
  it('người đã bị xoá khỏi nhóm không xoá được buổi mình tạo', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    const ref = doc(gdb('khach'), 'clubs', CODE, 'sessions', 's2')
    await setDoc(ref, session('khach'))
    await updateDoc(doc(db('admin'), 'clubs', CODE), { uids: ['admin'], blocked: ['khach'] })
    await assertFails(deleteDoc(ref))
  })
  it('một buổi tối đa 40 người', async () => {
    const ref = doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1')
    const g = session('admin').groups[0]
    const many = (n: number) => [{ ...g, players: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'A', color: '#000' })) }]
    await assertSucceeds(setDoc(ref, session('admin', { groups: many(40) })))
    await assertFails(setDoc(ref, session('admin', { groups: many(41) })))
  })
  it('đã có người được đánh dấu thanh toán thì không xoá buổi được', async () => {
    const ref = doc(gdb('admin'), 'clubs', CODE, 'sessions', 's1')
    await assertSucceeds(setDoc(ref, session('admin', { ended: true, paid: ['t'] })))
    await assertFails(deleteDoc(ref))
    await assertSucceeds(setDoc(ref, session('admin', { ended: true, paid: [] })))
    await assertSucceeds(deleteDoc(ref))
  })
  it('buổi đã chơi xong: người tạo buổi không sửa ván, bảng chơi giấy; mở lại buổi thì sửa được; chủ nhóm sửa lúc nào cũng được', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    const ref = doc(gdb('khach'), 'clubs', CODE, 'sessions', 's5')
    const g = newGroup('A', 'Bàn', [{ id: 't', name: 'Tùng', color: '#000' }, { id: 'h', name: 'Hải', color: '#111' }])
    await assertSucceeds(setDoc(ref, session('khach', { groups: [g], ended: true })))
    const played = finishGame(g, { t: { n: 0, m: false, c: 0, r: 0 }, h: { n: 3, m: false, c: 0, r: 0 } }, { cards: 9, momFirst: true, momDouble: false })
    await assertFails(setDoc(ref, session('khach', { groups: [played], ended: true })))
    await assertFails(setDoc(ref, session('khach', { groups: [g], ended: true, paper: { t: 5, h: -5 } })))
    // Bảng giấy cũng vậy, kể cả khi tổng không đổi (xoá một bảng toàn số 0).
    await assertFails(setDoc(ref, session('khach', { groups: [g], ended: true, papers: [{ id: 'a', players: ['t', 'h'], values: {}, at: 1 }] })))
    // Vẫn thanh toán, sửa tiền bàn được khi buổi đã xong.
    await assertSucceeds(setDoc(ref, session('khach', { groups: [g], ended: true, paid: ['h'] })))
    await assertFails(updateDoc(ref, { fee: { amount: 100000, payer: 't', split: 'equal' } }))
    await assertFails(updateDoc(ref, { accountant: 't' }))
    // Chủ nhóm sửa được ván, bảng giấy khi buổi đã xong, không cần mở lại.
    await assertSucceeds(setDoc(doc(gdb('admin'), 'clubs', CODE, 'sessions', 's5'), session('khach', { groups: [played], ended: true, paper: { t: 5, h: -5 } })))
    await assertSucceeds(setDoc(ref, session('khach', { groups: [played], ended: false })))
    // Mở lại rồi mới sửa.
    await assertSucceeds(setDoc(ref, session('khach', { groups: [played], ended: false, paper: { t: 5, h: -5 } })))
  })
  it('ván đã lưu: chỉ sửa ván gần nhất, không xoá được; chủ nhóm sửa, xoá mọi ván; nhật ký chỉ thêm', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    const R = (n: number) => ({ n, m: false, c: 0, r: 0 })
    const rules = { cards: 9, momFirst: true, momDouble: false }
    let g = newGroup('A', 'Bàn', [{ id: 't', name: 'Tùng', color: '#000' }, { id: 'h', name: 'Hải', color: '#111' }])
    g = finishGame(g, { t: R(0), h: R(3) }, rules)
    g = finishGame(g, { t: R(0), h: R(2) }, rules)
    g = finishGame(g, { t: R(0), h: R(1) }, rules)
    const ref = doc(gdb('khach'), 'clubs', CODE, 'sessions', 's6')
    const log = { at: 1, uid: 'khach', who: 'Hải', act: 'edit', kind: 'live', no: 3, before: 'a', after: 'b' }
    await assertSucceeds(setDoc(ref, session('khach', { groups: [g] })))
    const set = (i: number, n: number) => ({ ...g, games: g.games.map((x, k) => (k === i ? { ...x, res: { t: R(0), h: R(n) } } : x)) })
    // Sửa ván gần nhất mà không ghi nhật ký, ghi tên tài khoản khác hay tự nhận là chủ nhóm: không được.
    await assertFails(updateDoc(ref, { groups: [set(2, 5)] }))
    await assertFails(updateDoc(ref, { groups: [set(2, 5)], logs: [{ ...log, uid: 'admin' }] }))
    await assertFails(updateDoc(ref, { groups: [set(2, 5)], logs: [{ ...log, boss: true }] }))
    // Sửa ván gần nhất (ván 3) kèm nhật ký: được.
    await assertSucceeds(updateDoc(ref, { groups: [set(2, 5)], logs: [log] }))
    // Sửa ván cũ (ván 1): không được.
    await assertFails(updateDoc(ref, { groups: [set(0, 5)], logs: [log, { ...log, at: 2 }] }))
    // Xoá ván: không được.
    const cut = { ...g, games: g.games.slice(1) }
    await assertFails(updateDoc(ref, { groups: [cut], logs: [log, { ...log, at: 2 }] }))
    // Đổi luật trong cùng lần ghi cũng không xoá ván được.
    await assertFails(updateDoc(ref, { groups: [cut], rules: { ...rules, cards: 10 } }))
    // Lưu ván mới: được.
    await assertSucceeds(updateDoc(ref, { groups: [finishGame(set(2, 5), { t: R(0), h: R(4) }, rules)] }))
    // Nhật ký: thêm được, không xoá, không sửa được.
    await assertSucceeds(updateDoc(ref, { logs: [log, { ...log, at: 2 }] }))
    await assertFails(updateDoc(ref, { logs: [log] }))
    await assertFails(updateDoc(ref, { logs: [{ ...log, who: 'Khác' }, { ...log, at: 2 }] }))
    // Chủ nhóm: sửa ván cũ, xoá ván được; nhật ký vẫn không xoá được.
    const boss = doc(gdb('admin'), 'clubs', CODE, 'sessions', 's6')
    const logs = [log, { ...log, at: 2 }]
    const own = { ...log, uid: 'admin', who: 'Tùng', boss: true }
    await assertFails(updateDoc(boss, { groups: [set(0, 6)] }))
    await assertSucceeds(updateDoc(boss, { groups: [set(0, 6)], logs: [...logs, own] }))
    await assertSucceeds(updateDoc(boss, { groups: [cut], logs: [...logs, own, own] }))
    await assertFails(updateDoc(boss, { logs: [] }))
  })
})

describe('người vào nhóm bằng mã mời', () => {
  /** Tài khoản ẩn danh (chỉ có mã mời), giống trên điện thoại thật. */
  const anon = (uid: string) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous', identities: {} } }).firestore()
  const join = (uid: string, extra: object = {}) => ({ uid, google: false, device: 'iPhone', joinedAt: 1, seenAt: 1, member: null, ...extra })
  const enter = async (uid: string) => {
    await updateDoc(doc(anon(uid), 'clubs', CODE), { uids: arrayUnion(uid) })
    await setDoc(doc(anon(uid), 'clubs', CODE, 'joins', uid), join(uid))
  }

  it('vào nhóm thì tự ghi thông tin máy mình; không ghi hộ người khác, không tự chọn sẵn', async () => {
    await assertFails(setDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), join('k1')))
    await updateDoc(doc(anon('k1'), 'clubs', CODE), { uids: arrayUnion('k1') })
    await assertFails(setDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k2'), join('k2')))
    await assertFails(setDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), join('k1', { member: 'm1' })))
    await assertFails(setDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), join('k1', { google: true })))
    await assertSucceeds(setDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), join('k1')))
    await assertSucceeds(updateDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), { seenAt: 5, device: 'Android' }))
  })

  it('chỉ chủ nhóm và chính người đó đọc được thông tin máy', async () => {
    await enter('k1')
    await enter('k2')
    await assertSucceeds(getDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1')))
    await assertFails(getDoc(doc(anon('k2'), 'clubs', CODE, 'joins', 'k1')))
    await assertFails(getDocs(collection(anon('k2'), 'clubs', CODE, 'joins')))
    await assertSucceeds(getDocs(collection(db('admin'), 'clubs', CODE, 'joins')))
  })

  it('chọn "tôi là ai" một lần; chọn nhầm thì chỉ chủ nhóm đổi được', async () => {
    await enter('k1')
    await assertSucceeds(updateDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), { member: 'm1' }))
    await assertFails(updateDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), { member: 'm2' }))
    await assertFails(updateDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), { member: null }))
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE, 'joins', 'k1'), { member: null }))
    await assertSucceeds(updateDoc(doc(anon('k1'), 'clubs', CODE, 'joins', 'k1'), { member: 'm2' }))
    // Chủ nhóm chỉ sửa thành viên đã chọn và trạng thái xoá, không sửa thông tin máy.
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE, 'joins', 'k1'), { device: 'Khác' }))
  })

  it('tự thêm tên mình: chỉ khi đồng thời chọn đúng tên đó cho máy mình, thêm đúng một người vào cuối danh sách', async () => {
    await enter('k1')
    const m1 = club('admin').members
    const me = { id: 'k1x', name: 'Hùng Béo', color: '#123' }
    const claim = (club: object, member: string) => {
      const f = anon('k1')
      const b = writeBatch(f)
      b.update(doc(f, 'clubs', CODE), club)
      b.update(doc(f, 'clubs', CODE, 'joins', 'k1'), { member })
      return b.commit()
    }
    // Thêm người mà không chọn là mình: bị chặn.
    await assertFails(updateDoc(doc(anon('k1'), 'clubs', CODE), { members: [...m1, me], claimed: ['k1x'] }))
    // Thêm một người nhưng chọn tên khác, thêm hai người, tên rỗng, sửa tên nhóm: bị chặn.
    await assertFails(claim({ members: [...m1, me], claimed: ['k1x'] }, 'm1'))
    await assertFails(claim({ members: [...m1, me, { ...me, id: 'k1y' }], claimed: ['k1x'] }, 'k1x'))
    await assertFails(claim({ members: [...m1, { ...me, name: '' }], claimed: ['k1x'] }, 'k1x'))
    await assertFails(claim({ members: [...m1, me], claimed: ['k1x'], name: 'Đổi tên nhóm' }, 'k1x'))
    await assertFails(claim({ members: [me], claimed: ['k1x'] }, 'k1x'))
    await assertSucceeds(claim({ members: [...m1, me], claimed: ['k1x'] }, 'k1x'))
    // Đã chọn rồi thì không tự chọn / đánh dấu thêm được nữa.
    await assertFails(claim({ claimed: ['k1x', 'm1'] }, 'm1'))
    // Máy khác chọn một thành viên có sẵn.
    await enter('k2')
    const f2 = anon('k2')
    const b = writeBatch(f2)
    b.update(doc(f2, 'clubs', CODE), { claimed: ['k1x', 'm1'] })
    b.update(doc(f2, 'clubs', CODE, 'joins', 'k2'), { member: 'm1' })
    await assertSucceeds(b.commit())
    // Tên đã có máy khác chọn: máy thứ ba không tự nhận được, chủ nhóm gán thì được.
    await enter('k3')
    await assertFails(updateDoc(doc(anon('k3'), 'clubs', CODE, 'joins', 'k3'), { member: 'm1' }))
    await assertSucceeds(updateDoc(doc(anon('k3'), 'clubs', CODE, 'joins', 'k3'), { seenAt: 7 }))
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE, 'joins', 'k3'), { member: 'm1' }))
    await assertSucceeds(updateDoc(doc(anon('k3'), 'clubs', CODE, 'joins', 'k3'), { seenAt: 8 }))
  })

  it('chủ nhóm xoá thì tài khoản bị chặn, không tự vào lại được; bỏ chặn thì vào lại được', async () => {
    await enter('k1')
    await assertFails(updateDoc(doc(anon('k2'), 'clubs', CODE), { blocked: ['k1'] }))
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE), { uids: ['admin'], blocked: ['k1'] }))
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE, 'joins', 'k1'), { removedAt: 9 }))
    await assertFails(updateDoc(doc(anon('k1'), 'clubs', CODE), { uids: arrayUnion('k1') }))
    await assertFails(getDoc(doc(anon('k1'), 'clubs', CODE, 'sessions', 's1')))
    // Không xoá được chủ nhóm, không thêm người vào uids thay họ.
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE), { uids: [] }))
    await assertFails(updateDoc(doc(db('admin'), 'clubs', CODE), { uids: ['admin', 'k5'] }))
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE), { blocked: [] }))
    await assertSucceeds(updateDoc(doc(anon('k1'), 'clubs', CODE), { uids: arrayUnion('k1') }))
  })
})

describe('mã mời riêng', () => {
  const KEY = 'ABCDEFGHJK'
  const KEY2 = 'MNPQRSTUVW'
  /** Chủ nhóm tạo mã mời mới, như store.newInvite. */
  const lock = (uid: string, key: string, old?: string, code = CODE) => {
    const f = gdb(uid)
    const b = writeBatch(f)
    if (old) b.delete(doc(f, 'invites', old))
    b.set(doc(f, 'invites', key), { club: code })
    b.set(doc(f, 'clubs', code, 'private', 'invite'), { key })
    b.update(doc(f, 'clubs', code), { locked: true })
    return b.commit()
  }
  /** Máy vào nhóm bằng mã mời, như store.joinByInvite. */
  const enter = (uid: string, key: string) => {
    const f = db(uid)
    const b = writeBatch(f)
    b.set(doc(f, 'clubs', CODE, 'keys', uid), { key })
    b.update(doc(f, 'clubs', CODE), { uids: arrayUnion(uid) })
    return b.commit()
  }

  it('nhóm có mã riêng: biết mã nhóm 6 số không đọc, không vào được; đúng mã mời thì vào được', async () => {
    await updateDoc(doc(db('cu'), 'clubs', CODE), { uids: arrayUnion('cu') })
    await assertSucceeds(lock('admin', KEY))
    await assertFails(getDoc(doc(db('khach'), 'clubs', CODE)))
    await assertFails(updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') }))
    await assertFails(enter('khach', KEY2))
    await assertSucceeds(getDoc(doc(db('khach'), 'invites', KEY)))
    await assertFails(getDocs(collection(db('khach'), 'invites')))
    await assertSucceeds(enter('khach', KEY))
    await assertSucceeds(getDoc(doc(db('khach'), 'clubs', CODE)))
    await assertSucceeds(getDocs(collection(db('khach'), 'clubs', CODE, 'sessions')))
    // Người đã vào từ trước không bị ảnh hưởng.
    await assertSucceeds(getDoc(doc(db('cu'), 'clubs', CODE)))
  })
  it('đổi mã mời: mã cũ hết dùng được; người bị chặn có mã cũng không vào được', async () => {
    await assertSucceeds(lock('admin', KEY))
    await assertSucceeds(lock('admin', KEY2, KEY))
    await assertFails(enter('khach', KEY))
    await assertSucceeds(updateDoc(doc(db('admin'), 'clubs', CODE), { blocked: ['xau'] }))
    await assertFails(enter('xau', KEY2))
    await assertSucceeds(enter('khach', KEY2))
  })
  it('chỉ chủ nhóm xem, tạo, xoá mã mời; mã của nhóm khác không dùng được', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    await assertFails(lock('khach', KEY))
    await assertFails(setDoc(doc(db('khach'), 'invites', KEY), { club: CODE }))
    await assertSucceeds(lock('admin', KEY))
    await assertSucceeds(getDoc(doc(db('admin'), 'clubs', CODE, 'private', 'invite')))
    await assertFails(getDoc(doc(db('khach'), 'clubs', CODE, 'private', 'invite')))
    await assertFails(getDoc(doc(db('khach'), 'clubs', CODE, 'keys', 'khach')))
    await assertFails(deleteDoc(doc(db('khach'), 'invites', KEY)))
    await assertFails(setDoc(doc(db('admin'), 'invites', 'abc'), { club: CODE }))
    // Kẻ lạ lập nhóm riêng có mã riêng: mã đó không vào được nhóm này, cũng không trỏ lại sang nhóm này được.
    await setDoc(doc(gdb('la'), 'clubs', '654321'), club('la'))
    await assertSucceeds(lock('la', KEY2, undefined, '654321'))
    await assertFails(enter('la', KEY2))
    await assertFails(setDoc(doc(gdb('la'), 'invites', KEY2), { club: CODE }))
  })
  it('tạo nhóm mới kèm mã mời riêng trong một lần ghi, như app', async () => {
    const f = gdb('u1')
    await assertSucceeds(
      runTransaction(f, async (tx) => {
        await tx.get(doc(f, 'clubs', '654321'))
        tx.set(doc(f, 'clubs', '654321'), { ...club('u1'), locked: true })
        tx.set(doc(f, 'invites', KEY), { club: '654321' })
        tx.set(doc(f, 'clubs', '654321', 'private', 'invite'), { key: KEY })
      }),
    )
  })
})

describe('Super Admin', () => {
  /** Tài khoản Google của Super Admin (email đã xác minh). */
  const sa = (verified = true, email = 'chautp@gmail.com') =>
    env.authenticatedContext('sa', { email, email_verified: verified, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['sa-g'] } } }).firestore()
  const lockClub = () =>
    env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'clubs', CODE), { ...club('admin'), locked: true })
      await setDoc(doc(c.firestore(), 'clubs', CODE, 'private', 'invite'), { key: 'ABCDEFGHJK' })
      await setDoc(doc(c.firestore(), 'invites', 'ABCDEFGHJK'), { club: CODE })
      await setDoc(doc(c.firestore(), 'clubs', CODE, 'keys', 'khach'), { key: 'ABCDEFGHJK' })
      await setDoc(doc(c.firestore(), 'clubs', CODE, 'joins', 'khach'), { uid: 'khach', google: false, device: 'iPhone', joinedAt: 1, seenAt: 1, member: null })
    })

  it('xem, sửa mọi nhóm kể cả nhóm có mã riêng mình chưa vào; liệt kê được mọi nhóm', async () => {
    await lockClub()
    await assertSucceeds(getDoc(doc(sa(), 'clubs', CODE)))
    await assertSucceeds(getDocs(collection(sa(), 'clubs')))
    await assertSucceeds(updateDoc(doc(sa(), 'clubs', CODE), { name: 'Đổi tên' }))
    await assertSucceeds(getDoc(doc(sa(), 'clubs', CODE, 'private', 'invite')))
    await assertSucceeds(getDocs(collection(sa(), 'clubs', CODE, 'joins')))
    await assertSucceeds(getDocs(collection(sa(), 'clubs', CODE, 'sessions')))
    await assertFails(updateDoc(doc(sa(), 'clubs', CODE), { createdBy: 'sa' }))
  })
  it('email chưa xác minh hay email khác thì không phải Super Admin', async () => {
    await lockClub()
    await assertFails(getDoc(doc(sa(false), 'clubs', CODE)))
    await assertFails(getDocs(collection(sa(true, 'chautp@gmail.co'), 'clubs')))
    await assertFails(getDocs(collection(gdb('u1'), 'clubs')))
  })
  it('sửa, xoá ván và buổi của mọi nhóm như chủ nhóm', async () => {
    let g = newGroup('A', 'Bàn', [{ id: 'm1', name: 'Tùng', color: '#000' }, { id: 'm2', name: 'Hải', color: '#111' }])
    const r = { cards: 9, momFirst: true, momDouble: false }
    g = finishGame(g, { m1: { n: 0, m: false, c: 0, r: 0 }, m2: { n: 3, m: false, c: 0, r: 0 } }, r)
    g = finishGame(g, { m1: { n: 2, m: false, c: 0, r: 0 }, m2: { n: 0, m: false, c: 0, r: 0 } }, r)
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'clubs', CODE, 'sessions', 's2'), session('admin', { groups: [g], ended: true, paid: ['m1'] })))
    const log = { uid: 'sa', who: 'Châu', boss: true, at: 1, act: 'delete', kind: 'live', no: 1, before: 'x' }
    await assertSucceeds(updateDoc(doc(sa(), 'clubs', CODE, 'sessions', 's2'), { groups: [{ ...g, games: g.games.slice(1) }], logs: [log] }))
    await assertSucceeds(deleteDoc(doc(sa(), 'clubs', CODE, 'sessions', 's2')))
  })
  it('xoá nhóm: chủ nhóm chỉ đánh dấu xoá; nhóm ẩn với mọi người; chỉ Super Admin khôi phục hoặc xoá hẳn', async () => {
    await updateDoc(doc(db('khach'), 'clubs', CODE), { uids: arrayUnion('khach') })
    await assertFails(deleteDoc(doc(gdb('admin'), 'clubs', CODE)))
    await assertFails(updateDoc(doc(db('khach'), 'clubs', CODE), { deletedAt: 5, deletedBy: 'khach' }))
    await assertFails(updateDoc(doc(gdb('admin'), 'clubs', CODE), { deletedAt: 5, deletedBy: 'nguoi-khac' }))
    await assertSucceeds(updateDoc(doc(gdb('admin'), 'clubs', CODE), { deletedAt: 5, deletedBy: 'admin' }))
    // Đã xoá: thành viên, chủ nhóm không đọc, không ghi, không khôi phục được; không ai vào thêm được.
    await assertFails(getDoc(doc(db('khach'), 'clubs', CODE)))
    await assertFails(getDoc(doc(gdb('admin'), 'clubs', CODE)))
    await assertFails(getDocs(collection(db('khach'), 'clubs', CODE, 'sessions')))
    await assertFails(updateDoc(doc(gdb('admin'), 'clubs', CODE), { deletedAt: deleteField(), deletedBy: deleteField() }))
    await assertFails(updateDoc(doc(db('moi'), 'clubs', CODE), { uids: arrayUnion('moi') }))
    // Super Admin vẫn thấy, khôi phục được.
    await assertSucceeds(getDoc(doc(sa(), 'clubs', CODE)))
    await assertSucceeds(updateDoc(doc(sa(), 'clubs', CODE), { deletedAt: deleteField(), deletedBy: deleteField() }))
    await assertSucceeds(getDoc(doc(db('khach'), 'clubs', CODE)))
  })
  it('xoá hẳn nhóm: chỉ Super Admin, xoá được cả mã mời, máy đã vào, buổi chơi', async () => {
    await lockClub()
    await assertFails(getDocs(collection(gdb('admin'), 'clubs', CODE, 'keys')))
    const f = sa()
    for (const sub of ['sessions', 'joins', 'keys']) for (const d of (await assertSucceeds(getDocs(collection(f, 'clubs', CODE, sub)))).docs) await assertSucceeds(deleteDoc(d.ref))
    await assertSucceeds(deleteDoc(doc(f, 'clubs', CODE, 'private', 'invite')))
    await assertSucceeds(deleteDoc(doc(f, 'invites', 'ABCDEFGHJK')))
    await assertSucceeds(deleteDoc(doc(f, 'clubs', CODE)))
  })
  it('cấu hình chung (theme Tết): ai cũng đọc, chỉ Super Admin sửa, đúng dạng', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'config', 'app')))
    await assertFails(setDoc(doc(gdb('admin'), 'config', 'app'), { tet: true }))
    await assertSucceeds(setDoc(doc(sa(), 'config', 'app'), { tet: true }))
    await assertFails(setDoc(doc(sa(), 'config', 'app'), { tet: 'co' }))
    await assertFails(setDoc(doc(sa(), 'config', 'app'), { tet: true, khac: 1 }))
  })
})

describe('thông báo đẩy', () => {
  const anonDb = (uid: string) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous', identities: {} } }).firestore()
  const prefs = { newSession: true, added: true, ended: true, paid: true, accountant: true, debt: true, newMember: true, rules: false }

  it('chỉ chính tài khoản đó lưu cài đặt và máy nhận (cả tài khoản không đăng nhập)', async () => {
    await assertSucceeds(setDoc(doc(gdb('g1'), 'users', 'g1'), { prefs, debtHours: [9, 12, 15] }))
    await assertSucceeds(setDoc(doc(gdb('g1'), 'users', 'g1', 'devices', 'd1'), { token: 'abc', device: 'iPhone', at: 1 }))
    await assertSucceeds(getDoc(doc(gdb('g1'), 'users', 'g1', 'devices', 'd1')))
    // Người khác không đọc, không ghi được.
    await assertFails(getDoc(doc(gdb('g2'), 'users', 'g1')))
    await assertFails(getDoc(doc(gdb('g2'), 'users', 'g1', 'devices', 'd1')))
    await assertFails(setDoc(doc(gdb('g2'), 'users', 'g1', 'devices', 'd2'), { token: 'x', device: 'iPhone', at: 1 }))
    // Tài khoản không đăng nhập (chỉ có mã mời) cũng bật được cho chính mình, không ghi hộ người khác được.
    await assertSucceeds(setDoc(doc(anonDb('a1'), 'users', 'a1'), {}, { merge: true }))
    await assertSucceeds(setDoc(doc(anonDb('a1'), 'users', 'a1', 'devices', 'd1'), { token: 'x', device: 'iPhone', at: 1 }))
    await assertFails(setDoc(doc(anonDb('a1'), 'users', 'g1', 'devices', 'd9'), { token: 'x', device: 'iPhone', at: 1 }))
    await assertFails(setDoc(doc(db(null), 'users', 'a1', 'devices', 'd2'), { token: 'x', device: 'iPhone', at: 1 }))
  })

  it('cài đặt sai dạng bị chặn; app không sửa được ngày nhắc nợ của máy chủ', async () => {
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { prefs: { ...prefs, la: true } }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { prefs: { ...prefs, debt: 'yes' } }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { debtEvery: 2 }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { debtHours: [5] }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { debtHours: [] }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { debtHours: [6, 7, 8, 9, 10, 11, 12] }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { debtHours: '9' }))
    await assertSucceeds(setDoc(doc(gdb('g1'), 'users', 'g1'), { prefs, debtHours: [7, 20] }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1'), { prefs, lastDebt: '2026-12-11' }))
    await assertSucceeds(setDoc(doc(gdb('g1'), 'users', 'g1'), { prefs, debtEvery: 7 }))
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'users', 'g1'), { lastDebt: '2026-12-10' }))
    await assertSucceeds(setDoc(doc(gdb('g1'), 'users', 'g1'), { prefs: { ...prefs, rules: true } }, { merge: true }))
    await assertFails(updateDoc(doc(gdb('g1'), 'users', 'g1'), { lastDebt: '2026-12-11' }))
    await assertFails(setDoc(doc(gdb('g1'), 'users', 'g1', 'devices', 'd1'), { token: 'x', device: 'iPhone', at: 1, extra: 1 }))
  })
})
