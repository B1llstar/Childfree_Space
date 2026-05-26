import { ref, watch, computed } from 'vue'
import { db, auth } from '../firebase.js'
import { doc, getDoc, onSnapshot } from 'firebase/firestore'

/**
 * Calculate relative luminance of a color
 * Returns a value between 0 (black) and 1 (white)
 */
function getLuminance(hexColor) {
  // Remove # if present
  const hex = hexColor.replace('#', '')

  // Parse RGB values
  const r = parseInt(hex.substr(0, 2), 16) / 255
  const g = parseInt(hex.substr(2, 2), 16) / 255
  const b = parseInt(hex.substr(4, 2), 16) / 255

  // Apply gamma correction
  const rLinear = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4)
  const gLinear = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4)
  const bLinear = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4)

  // Calculate luminance
  return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear
}

/**
 * Determine if a color is "light" (needs dark text) or "dark" (needs light text)
 */
function isLightColor(hexColor) {
  try {
    return getLuminance(hexColor) > 0.4
  } catch {
    return false // Default to dark if parsing fails
  }
}

/**
 * Get appropriate text color for a given background
 */
function getTextColorForBackground(bgColor) {
  return isLightColor(bgColor) ? '#1a1a1a' : '#ffffff'
}

/**
 * Get appropriate text color for buttons/elements with primary color background
 */
function getButtonTextColor(primaryColor) {
  return isLightColor(primaryColor) ? '#1a1a1a' : '#ffffff'
}

// Shared global theme state (singleton pattern)
const globalTheme = ref({
  primaryColor: '#9677FC',
  secondaryColor: '#8B5CF6',
  accentColor: '#EC4899',
  cardBackground: 'rgba(150, 119, 252, 0.1)',
  backgroundStart: '#0f0f14',
  backgroundEnd: '#1f1f2e',
  useGradientBackground: true
})

const globalThemeEnabled = ref(false)
let firestoreUnsubscribe = null
let isInitialized = false

/**
 * Composable for managing global app-wide theme
 * Theme is stored in Firestore at users/{uid}/settings/globalTheme
 * and applied via CSS custom properties on the document root
 */
export function useGlobalTheme() {
  /**
   * Set the global theme object
   */
  const setGlobalTheme = (theme) => {
    globalTheme.value = {
      primaryColor: theme.primaryColor || '#9677FC',
      secondaryColor: theme.secondaryColor || '#8B5CF6',
      accentColor: theme.accentColor || '#EC4899',
      cardBackground: theme.cardBackground || 'rgba(150, 119, 252, 0.1)',
      backgroundStart: theme.backgroundStart || '#0f0f14',
      backgroundEnd: theme.backgroundEnd || '#1f1f2e',
      useGradientBackground: theme.useGradientBackground ?? true
    }
  }

  /**
   * Set whether global theme is enabled
   */
  const setGlobalThemeEnabled = (enabled) => {
    globalThemeEnabled.value = enabled
  }

  /**
   * Apply the global theme to the document via CSS custom properties
   * This overrides the core CSS variables so all pages use the theme
   */
  const applyGlobalTheme = () => {
    const root = document.documentElement
    const body = document.body

    if (!globalThemeEnabled.value) {
      // Remove all global theme properties
      root.style.removeProperty('--global-theme-primary')
      root.style.removeProperty('--global-theme-secondary')
      root.style.removeProperty('--global-theme-accent')
      root.style.removeProperty('--global-theme-card-bg')
      root.style.removeProperty('--global-theme-bg-start')
      root.style.removeProperty('--global-theme-bg-end')
      root.style.removeProperty('--global-theme-bg')

      // Remove overrides of core CSS variables
      root.style.removeProperty('--brand-primary')
      root.style.removeProperty('--brand-secondary')
      root.style.removeProperty('--brand-tertiary')
      root.style.removeProperty('--bg-primary')
      root.style.removeProperty('--bg-secondary')
      root.style.removeProperty('--bg-tertiary')

      body.classList.remove('global-theme-active')
      body.style.removeProperty('background')
      body.style.removeProperty('backgroundAttachment')

      console.log('Global theme cleared')
      return
    }

    const theme = globalTheme.value

    // Calculate text colors based on background/primary brightness
    const primaryTextColor = getButtonTextColor(theme.primaryColor)
    const secondaryTextColor = getButtonTextColor(theme.secondaryColor)
    const accentTextColor = getButtonTextColor(theme.accentColor)

    // Set global theme CSS custom properties
    root.style.setProperty('--global-theme-primary', theme.primaryColor)
    root.style.setProperty('--global-theme-secondary', theme.secondaryColor)
    root.style.setProperty('--global-theme-accent', theme.accentColor)
    root.style.setProperty('--global-theme-card-bg', theme.cardBackground)
    root.style.setProperty('--global-theme-bg-start', theme.backgroundStart)
    root.style.setProperty('--global-theme-bg-end', theme.backgroundEnd)

    // Set text colors for elements with themed backgrounds
    root.style.setProperty('--global-theme-primary-text', primaryTextColor)
    root.style.setProperty('--global-theme-secondary-text', secondaryTextColor)
    root.style.setProperty('--global-theme-accent-text', accentTextColor)

    // IMPORTANT: Override the core CSS variables that the app actually uses
    // This ensures all existing components pick up the theme colors
    root.style.setProperty('--brand-primary', theme.primaryColor)
    root.style.setProperty('--brand-secondary', theme.secondaryColor)
    root.style.setProperty('--brand-tertiary', theme.accentColor)
    root.style.setProperty('--bg-primary', theme.backgroundStart)
    root.style.setProperty('--bg-secondary', theme.cardBackground)
    root.style.setProperty('--bg-tertiary', theme.backgroundEnd)

    // Set background gradient or solid
    const bgStyle = theme.useGradientBackground
      ? `linear-gradient(135deg, ${theme.backgroundStart} 0%, ${theme.backgroundEnd} 100%)`
      : theme.backgroundStart

    root.style.setProperty('--global-theme-bg', bgStyle)

    // Apply background to body for full page coverage
    body.classList.add('global-theme-active')
    body.style.background = bgStyle
    body.style.backgroundAttachment = 'fixed'
    body.style.minHeight = '100vh'

    console.log('🎨 Global theme applied:', theme)
  }

  /**
   * Initialize global theme from Firestore
   * Sets up real-time listener for theme changes
   */
  const initGlobalTheme = async () => {
    if (isInitialized) return

    const userId = auth.currentUser?.uid
    if (!userId) {
      console.log('No user logged in, skipping global theme init')
      return
    }

    try {
      // First, load current state from Firestore
      const themeRef = doc(db, 'users', userId, 'settings', 'globalTheme')
      const themeSnap = await getDoc(themeRef)

      if (themeSnap.exists()) {
        const data = themeSnap.data()
        globalThemeEnabled.value = data.enabled ?? false

        if (data.enabled) {
          globalTheme.value = {
            primaryColor: data.primaryColor || '#9677FC',
            secondaryColor: data.secondaryColor || '#8B5CF6',
            accentColor: data.accentColor || '#EC4899',
            cardBackground: data.cardBackground || 'rgba(150, 119, 252, 0.1)',
            backgroundStart: data.backgroundStart || '#0f0f14',
            backgroundEnd: data.backgroundEnd || '#1f1f2e',
            useGradientBackground: data.useGradientBackground ?? true
          }
          applyGlobalTheme()
        }

        console.log('Global theme loaded from Firestore:', data.enabled ? 'ENABLED' : 'DISABLED')
      }

      // Set up real-time listener for future changes
      firestoreUnsubscribe = onSnapshot(themeRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data()
          globalThemeEnabled.value = data.enabled ?? false

          if (data.enabled) {
            globalTheme.value = {
              primaryColor: data.primaryColor || '#9677FC',
              secondaryColor: data.secondaryColor || '#8B5CF6',
              accentColor: data.accentColor || '#EC4899',
              cardBackground: data.cardBackground || 'rgba(150, 119, 252, 0.1)',
              backgroundStart: data.backgroundStart || '#0f0f14',
              backgroundEnd: data.backgroundEnd || '#1f1f2e',
              useGradientBackground: data.useGradientBackground ?? true
            }
          }
          applyGlobalTheme()
        } else {
          // Theme doc doesn't exist, clear theme
          globalThemeEnabled.value = false
          applyGlobalTheme()
        }
      }, (error) => {
        console.error('Error listening to global theme:', error)
      })

      isInitialized = true
    } catch (error) {
      console.error('Error initializing global theme:', error)
    }
  }

  /**
   * Cleanup Firestore listener
   */
  const cleanupGlobalTheme = () => {
    if (firestoreUnsubscribe) {
      firestoreUnsubscribe()
      firestoreUnsubscribe = null
    }
    isInitialized = false
    globalThemeEnabled.value = false
    applyGlobalTheme() // Clear theme
  }

  /**
   * Get computed CSS variable string for inline styles
   */
  const themeVars = computed(() => {
    if (!globalThemeEnabled.value) return {}

    const theme = globalTheme.value
    return {
      '--primary-color': theme.primaryColor,
      '--secondary-color': theme.secondaryColor,
      '--accent-color': theme.accentColor,
      '--card-bg': theme.cardBackground,
      '--bg-start': theme.backgroundStart,
      '--bg-end': theme.backgroundEnd
    }
  })

  return {
    globalTheme,
    globalThemeEnabled,
    setGlobalTheme,
    setGlobalThemeEnabled,
    applyGlobalTheme,
    initGlobalTheme,
    cleanupGlobalTheme,
    themeVars
  }
}
