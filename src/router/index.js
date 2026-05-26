import { createRouter, createWebHistory } from 'vue-router'
import { auth, db } from '@/firebase.js'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'

const SpaceLoginPage = () => import('@/views/SpaceLoginPage.vue')
const SpaceSignupPage = () => import('@/views/SpaceSignupPage.vue')
const SpaceOnboardingPage = () => import('@/views/SpaceOnboardingPage.vue')
const SpaceApp = () => import('@/views/SpaceApp.vue')

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/login', name: 'login', component: SpaceLoginPage },
    { path: '/signup', name: 'signup', component: SpaceSignupPage },
    { path: '/onboarding', name: 'onboarding', component: SpaceOnboardingPage },
    { path: '/', name: 'space', component: SpaceApp },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

function getCurrentUser() {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub()
      resolve(user)
    })
  })
}

const PUBLIC_ROUTES = ['/login', '/signup']

router.beforeEach(async (to) => {
  const user = await getCurrentUser()

  // Unauthenticated → login
  if (!user && !PUBLIC_ROUTES.includes(to.path)) {
    return '/login'
  }

  // Auth pages — if already logged in, check Space profile
  if (user && PUBLIC_ROUTES.includes(to.path)) {
    const snap = await getDoc(doc(db, 'spaceUsers', user.uid))
    return snap.exists() ? '/' : '/onboarding'
  }

  // Onboarding guard
  if (to.path === '/onboarding') {
    if (!user) return '/login'
    const snap = await getDoc(doc(db, 'spaceUsers', user.uid))
    if (snap.exists()) return '/'
    return true
  }

  // Main app — needs Space profile
  if (user && to.path === '/') {
    const snap = await getDoc(doc(db, 'spaceUsers', user.uid))
    if (!snap.exists()) return '/onboarding'
  }

  return true
})

export default router
