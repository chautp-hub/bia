import { initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore'

/**
 * Bật Firebase khi có cấu hình trong .env.local (hoặc VITE_USE_EMULATORS=true).
 * Không có cấu hình thì app chạy chế độ "trên máy này": dữ liệu nằm trong localStorage, không chia sẻ được.
 */
const env = import.meta.env
const useEmulators = env.VITE_USE_EMULATORS === 'true'
export const firebaseEnabled = Boolean(env.VITE_FIREBASE_API_KEY) || useEmulators

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null

if (firebaseEnabled) {
  app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY || 'demo-key',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-bia-bai',
    appId: env.VITE_FIREBASE_APP_ID,
    // Mã người gửi thông báo đẩy (bằng số hiệu project, chính là số giữa trong appId).
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  })
  auth = getAuth(app)
  // Cache trên máy: mạng yếu ở quán vẫn ghi được, có mạng lại thì tự đồng bộ.
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  if (useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
}

export { app, auth, db }
