import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth'
import { auth } from '@/firebase.js'

const googleProvider = new GoogleAuthProvider()

class AuthService {
  constructor() {
    this.user = null
    this.isAuthenticated = false
    onAuthStateChanged(auth, (user) => {
      this.user = user
      this.isAuthenticated = !!user
    })
  }

  async signInWithEmail(email, password) {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password)
      return { success: true, user: result.user }
    } catch (error) {
      return { success: false, error: error.message, code: error.code }
    }
  }

  async createUserWithEmail(email, password) {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password)
      return { success: true, user: result.user }
    } catch (error) {
      return { success: false, error: error.message, code: error.code }
    }
  }

  async signInWithGoogle() {
    try {
      const result = await signInWithPopup(auth, googleProvider)
      return { success: true, user: result.user }
    } catch (error) {
      return { success: false, error: error.message, code: error.code }
    }
  }

  async handleGoogleRedirectResult() {
    return { success: false, error: 'redirect not used' }
  }

  async sendPasswordResetEmail(email) {
    try {
      await sendPasswordResetEmail(auth, email)
      return { success: true }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  async signOut() {
    await signOut(auth)
  }
}

export default new AuthService()
