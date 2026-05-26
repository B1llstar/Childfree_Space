<template>
  <div class="space-login-page">
    <!-- Animated Background -->
    <div class="animated-bg">
      <div class="bg-gradient-1"></div>
      <div class="bg-gradient-2"></div>
      <div class="bg-gradient-3"></div>
    </div>

    <div class="content-wrapper">
      <!-- Left: Branding -->
      <div class="showcase-section">
        <div class="showcase-inner">
          <div class="brand-header">
            <div class="logo-container">
              <div class="space-logo">
                <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
                  <circle cx="36" cy="36" r="36" fill="url(#space-bg)"/>
                  <circle cx="36" cy="36" r="18" fill="none" stroke="url(#space-ring)" stroke-width="3" opacity="0.7"/>
                  <circle cx="36" cy="36" r="10" fill="url(#space-core)"/>
                  <circle cx="52" cy="22" r="4" fill="#a78bfa" opacity="0.8"/>
                  <circle cx="20" cy="50" r="3" fill="#ec4899" opacity="0.6"/>
                  <circle cx="55" cy="48" r="2" fill="#60a5fa" opacity="0.5"/>
                  <defs>
                    <linearGradient id="space-bg" x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stop-color="#1e1040"/>
                      <stop offset="100%" stop-color="#0f172a"/>
                    </linearGradient>
                    <linearGradient id="space-ring" x1="18" y1="18" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stop-color="#9677fc"/>
                      <stop offset="100%" stop-color="#ec4899"/>
                    </linearGradient>
                    <linearGradient id="space-core" x1="26" y1="26" x2="46" y2="46" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stop-color="#9677fc"/>
                      <stop offset="100%" stop-color="#7c3aed"/>
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>
            <h1 class="brand-name">
              <span class="brand-childfree">Childfree</span>
              <span class="brand-space">Space</span>
            </h1>
            <p class="brand-tagline">Your community. Your voice. Your people.</p>
          </div>

          <div class="features-container">
            <transition name="fade-slide" mode="out-in">
              <div :key="currentFeature" class="feature-spotlight">
                <div class="feature-icon-wrap" :class="`feature-${currentFeature}`">
                  <component :is="features[currentFeature].icon" :size="48" :stroke-width="2" />
                </div>
                <h3 class="feature-heading">{{ features[currentFeature].title }}</h3>
                <p class="feature-desc">{{ features[currentFeature].description }}</p>
              </div>
            </transition>
            <div class="feature-nav">
              <button
                v-for="(_, index) in features"
                :key="index"
                class="feature-dot"
                :class="{ active: currentFeature === index }"
                @click="goToFeature(index)"
              ></button>
            </div>
          </div>

          <div class="trust-badge">
            <Shield :size="20" :stroke-width="2" />
            <span>Verified CF Community • Anonymous by Default</span>
          </div>
        </div>
      </div>

      <!-- Right: Form -->
      <div class="form-section">
        <div class="form-container">
          <div class="mobile-brand-header">
            <div class="space-logo-sm">
              <svg width="48" height="48" viewBox="0 0 72 72" fill="none">
                <circle cx="36" cy="36" r="36" fill="url(#space-bg-sm)"/>
                <circle cx="36" cy="36" r="18" fill="none" stroke="url(#space-ring-sm)" stroke-width="3" opacity="0.7"/>
                <circle cx="36" cy="36" r="10" fill="url(#space-core-sm)"/>
                <circle cx="52" cy="22" r="4" fill="#a78bfa" opacity="0.8"/>
                <defs>
                  <linearGradient id="space-bg-sm" x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#1e1040"/>
                    <stop offset="100%" stop-color="#0f172a"/>
                  </linearGradient>
                  <linearGradient id="space-ring-sm" x1="18" y1="18" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#9677fc"/>
                    <stop offset="100%" stop-color="#ec4899"/>
                  </linearGradient>
                  <linearGradient id="space-core-sm" x1="26" y1="26" x2="46" y2="46" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#9677fc"/>
                    <stop offset="100%" stop-color="#7c3aed"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <h1 class="mobile-brand-name">
              <span class="mobile-brand-childfree">Childfree</span>
              <span class="mobile-brand-space">Space</span>
            </h1>
          </div>

          <div class="form-card">
            <h2 class="form-title">Welcome Back</h2>
            <p class="form-subtitle">Sign in to your Space</p>

            <form @submit.prevent="handleLogin" class="login-form">
              <div class="input-group">
                <label for="email" class="input-label">Email</label>
                <div class="input-wrap">
                  <Mail class="input-icon" :size="20" :stroke-width="2" />
                  <input
                    id="email"
                    type="email"
                    v-model="formData.email"
                    placeholder="your@email.com"
                    class="form-control"
                    :class="{ error: errors.email }"
                    @input="clearError('email')"
                    required
                  />
                </div>
                <span v-if="errors.email" class="error-text">{{ errors.email }}</span>
              </div>

              <div class="input-group">
                <label for="password" class="input-label">Password</label>
                <div class="input-wrap">
                  <Lock class="input-icon" :size="20" :stroke-width="2" />
                  <input
                    id="password"
                    :type="showPassword ? 'text' : 'password'"
                    v-model="formData.password"
                    placeholder="Enter your password"
                    class="form-control"
                    :class="{ error: errors.password }"
                    @input="clearError('password')"
                    required
                  />
                  <button type="button" class="password-toggle-btn" @click="showPassword = !showPassword" tabindex="-1">
                    <Eye v-if="!showPassword" :size="20" :stroke-width="2" />
                    <EyeOff v-else :size="20" :stroke-width="2" />
                  </button>
                </div>
                <span v-if="errors.password" class="error-text">{{ errors.password }}</span>
              </div>

              <div class="form-options-row">
                <label class="remember-me">
                  <input type="checkbox" v-model="formData.rememberMe" />
                  <span>Remember me</span>
                </label>
                <a href="#" class="forgot-link" @click.prevent="showPasswordResetDialog = true">
                  Forgot password?
                </a>
              </div>

              <transition name="fade">
                <div v-if="errors.general" class="alert-error">
                  <AlertCircle :size="20" :stroke-width="2" />
                  <span>{{ errors.general }}</span>
                </div>
              </transition>

              <button type="submit" class="btn-primary" :disabled="isLoading">
                <span v-if="!isLoading">Sign In to Space</span>
                <span v-else class="btn-loading">
                  <Loader2 :size="20" :stroke-width="2" class="spin" />
                  Signing in...
                </span>
              </button>
            </form>

            <div class="divider-line"><span>or continue with</span></div>

            <div class="social-btns">
              <button type="button" class="btn-social btn-google" @click="handleGoogleLogin">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Google
              </button>
            </div>

            <div class="signup-cta">
              <p>New to Childfree Space?</p>
              <button type="button" class="link-btn" @click="$router.push('/space-signup')">
                Create a Space account
              </button>
            </div>

            <div class="cfc-link">
              <span>Looking for the dating app?</span>
              <button type="button" class="cfc-link-btn" @click="$router.push('/login')">
                Childfree Connection
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Password Reset Modal -->
    <transition name="modal">
      <div v-if="showPasswordResetDialog" class="modal-overlay" @click="showPasswordResetDialog = false">
        <div class="modal-box" @click.stop>
          <h3 class="modal-title">Reset Password</h3>
          <p class="modal-desc">Enter your email and we'll send you a reset link.</p>
          <div v-if="!passwordResetSent" class="modal-content">
            <div class="input-group">
              <label class="input-label">Email Address</label>
              <div class="input-wrap">
                <Mail class="input-icon" :size="20" :stroke-width="2" />
                <input type="email" v-model="resetEmail" placeholder="your@email.com" class="form-control" :class="{ error: passwordResetError }" @input="passwordResetError = ''" />
              </div>
              <span v-if="passwordResetError" class="error-text">{{ passwordResetError }}</span>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" @click="showPasswordResetDialog = false">Cancel</button>
              <button type="button" class="btn-primary" @click="handlePasswordReset" :disabled="isResettingPassword">
                <span v-if="!isResettingPassword">Send Reset Link</span>
                <span v-else class="btn-loading"><Loader2 :size="20" :stroke-width="2" class="spin" /> Sending...</span>
              </button>
            </div>
          </div>
          <div v-else class="modal-success">
            <Check :size="48" :stroke-width="2" class="success-icon" />
            <p class="success-title">Email Sent!</p>
            <p class="success-subtitle">Check your inbox for the reset link.</p>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script>
import {
  Users, MessageSquare, Shield, Globe, Sparkles,
  Mail, Lock, Eye, EyeOff, AlertCircle, Loader2, Check
} from 'lucide-vue-next'
import authService from '@/services/authService.js'
import spaceUserService from '@/services/spaceUserService.js'

export default {
  name: 'SpaceLoginPage',
  components: {
    Users, MessageSquare, Shield, Globe, Sparkles,
    Mail, Lock, Eye, EyeOff, AlertCircle, Loader2, Check
  },
  data() {
    return {
      formData: { email: '', password: '', rememberMe: false },
      showPassword: false,
      isLoading: false,
      errors: { email: '', password: '', general: '' },
      currentFeature: 0,
      showPasswordResetDialog: false,
      resetEmail: '',
      isResettingPassword: false,
      passwordResetSent: false,
      passwordResetError: '',
      features: [
        {
          title: 'Anonymous by Default',
          description: 'Your Space username is completely separate from your dating profile. Be yourself without any filter.',
          icon: Shield
        },
        {
          title: 'Real Community',
          description: 'Servers, channels, and DMs built for childfree people who want to connect authentically.',
          icon: Users
        },
        {
          title: 'CF Verified Members',
          description: 'Verified childfree badges carry over — credibility without deanonymizing anyone.',
          icon: Sparkles
        },
        {
          title: 'Your People, Everywhere',
          description: 'Discover communities organized around shared interests, hobbies, and childfree life.',
          icon: Globe
        }
      ]
    }
  },
  async mounted() {
    this.startCarousel()
    await this.checkExistingSession()
    await this.checkGoogleRedirectResult()
  },
  beforeUnmount() {
    if (this.featureInterval) clearInterval(this.featureInterval)
  },
  methods: {
    startCarousel() {
      this.featureInterval = setInterval(() => {
        this.currentFeature = (this.currentFeature + 1) % this.features.length
      }, 5000)
    },
    goToFeature(index) {
      this.currentFeature = index
      if (this.featureInterval) clearInterval(this.featureInterval)
      this.startCarousel()
    },
    async checkExistingSession() {
      const user = authService.user
      if (!user) return
      await this.routeAfterAuth(user.uid)
    },
    async routeAfterAuth(uid) {
      const hasSpace = await spaceUserService.hasSpaceAccount(uid)
      if (hasSpace) {
        this.$router.replace('/messages-v3')
      } else {
        this.$router.replace('/space-onboarding')
      }
    },
    clearError(field) {
      this.errors[field] = ''
      this.errors.general = ''
    },
    validateForm() {
      let valid = true
      if (!this.formData.email) {
        this.errors.email = 'Email is required'
        valid = false
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.formData.email)) {
        this.errors.email = 'Please enter a valid email address'
        valid = false
      }
      if (!this.formData.password) {
        this.errors.password = 'Password is required'
        valid = false
      } else if (this.formData.password.length < 6) {
        this.errors.password = 'Password must be at least 6 characters'
        valid = false
      }
      return valid
    },
    async handleLogin() {
      this.errors = { email: '', password: '', general: '' }
      if (!this.validateForm()) return
      this.isLoading = true
      try {
        const result = await authService.signInWithEmail(this.formData.email, this.formData.password)
        if (result.success) {
          await this.routeAfterAuth(result.user.uid)
        } else {
          this.errors.general = result.message || 'Login failed. Please try again.'
        }
      } catch (err) {
        console.error('Space login error:', err)
        this.errors.general = 'An unexpected error occurred. Please try again.'
      } finally {
        this.isLoading = false
      }
    },
    async handleGoogleLogin() {
      this.isLoading = true
      this.errors.general = ''
      try {
        const result = await authService.signInWithGoogle()
        if (result.success) {
          await this.routeAfterAuth(result.user.uid)
        } else {
          this.errors.general = result.message || 'Failed to sign in with Google'
        }
      } catch (err) {
        console.error('Space Google login error:', err)
        this.errors.general = 'Failed to sign in with Google. Please try again.'
      } finally {
        this.isLoading = false
      }
    },
    async checkGoogleRedirectResult() {
      try {
        const result = await authService.handleGoogleRedirectResult()
        if (result && result.success) {
          await this.routeAfterAuth(result.user.uid)
        } else if (result && !result.success) {
          this.errors.general = result.message || 'Failed to sign in with Google'
        }
      } catch (err) {
        console.error('Space Google redirect error:', err)
      }
    },
    async handlePasswordReset() {
      if (!this.resetEmail) {
        this.passwordResetError = 'Please enter your email address'
        return
      }
      this.isResettingPassword = true
      this.passwordResetError = ''
      try {
        const result = await authService.sendPasswordResetEmail(this.resetEmail)
        if (result.success) {
          this.passwordResetSent = true
          setTimeout(() => { this.showPasswordResetDialog = false }, 3000)
        } else {
          this.passwordResetError = result.message || 'Failed to send password reset email'
        }
      } catch {
        this.passwordResetError = 'An error occurred. Please try again.'
      } finally {
        this.isResettingPassword = false
      }
    },
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Dancing+Script:wght@700&family=Quicksand:wght@600;700;800&display=swap');

* { margin: 0; padding: 0; box-sizing: border-box; }

.space-login-page {
  min-height: 100vh;
  width: 100%;
  background: linear-gradient(160deg, #05050f 0%, #0d0d1a 40%, #110f28 100%);
  position: relative;
  overflow: hidden;
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.animated-bg { position: absolute; inset: 0; z-index: 0; overflow: hidden; }

.bg-gradient-1, .bg-gradient-2, .bg-gradient-3 {
  position: absolute; border-radius: 50%; filter: blur(120px);
}
.bg-gradient-1 {
  width: 600px; height: 600px;
  background: radial-gradient(circle, rgba(124, 58, 237, 0.35) 0%, transparent 70%);
  top: -10%; left: -10%;
}
.bg-gradient-2 {
  width: 500px; height: 500px;
  background: radial-gradient(circle, rgba(236, 72, 153, 0.2) 0%, transparent 70%);
  bottom: -10%; right: -10%;
}
.bg-gradient-3 {
  width: 400px; height: 400px;
  background: radial-gradient(circle, rgba(150, 119, 252, 0.15) 0%, transparent 70%);
  top: 50%; left: 40%; transform: translate(-50%, -50%);
}

.content-wrapper {
  position: relative; z-index: 1;
  display: grid; grid-template-columns: 1fr 1fr;
  min-height: 100vh; gap: 60px; padding: 60px;
  max-width: 1600px; margin: 0 auto;
}

/* Showcase */
.showcase-section { display: flex; align-items: center; justify-content: center; }
.showcase-inner { max-width: 600px; width: 100%; }

.brand-header { text-align: center; margin-bottom: 60px; }
.logo-container { width: 120px; height: 120px; margin: 0 auto 24px; animation: logoFloat 3s ease-in-out infinite; }

@keyframes logoFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}

.space-logo { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 8px 24px rgba(124, 58, 237, 0.5)); }

.brand-name { font-size: 3rem; font-weight: 800; margin-bottom: 12px; line-height: 1.2; }
.brand-childfree { font-family: 'Dancing Script', cursive; color: #fff; display: block; }
.brand-space {
  font-family: 'Quicksand', sans-serif;
  background: linear-gradient(135deg, #9677fc 0%, #7c3aed 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
  display: block;
}
.brand-tagline { font-family: 'Inter', sans-serif; font-size: 1.25rem; font-weight: 500; color: rgba(255,255,255,0.7); }

.features-container {
  background: rgba(124, 58, 237, 0.05);
  border: 2px solid rgba(124, 58, 237, 0.2);
  border-radius: 24px; padding: 48px; backdrop-filter: blur(10px); margin-bottom: 32px;
}

.feature-spotlight {
  text-align: center; min-height: 280px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}

.feature-icon-wrap {
  width: 100px; height: 100px; border-radius: 24px;
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 24px; position: relative;
}
.feature-icon-wrap::before {
  content: ''; position: absolute; inset: 0; border-radius: 24px; padding: 2px;
  background: linear-gradient(135deg, #9677fc, #ec4899);
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
}
.feature-icon-wrap svg { color: #9677fc; position: relative; z-index: 1; }
.feature-0 .feature-icon-wrap { background: rgba(124, 58, 237, 0.1); }
.feature-1 .feature-icon-wrap { background: rgba(16, 185, 129, 0.1); }
.feature-2 .feature-icon-wrap { background: rgba(245, 158, 11, 0.1); }
.feature-3 .feature-icon-wrap { background: rgba(59, 130, 246, 0.1); }

.feature-heading { font-family: 'Inter', sans-serif; font-size: 1.75rem; font-weight: 700; color: #fff; margin-bottom: 12px; }
.feature-desc { font-family: 'Inter', sans-serif; font-size: 1rem; line-height: 1.6; color: rgba(255,255,255,0.7); }

.feature-nav { display: flex; justify-content: center; gap: 12px; margin-top: 32px; }
.feature-dot {
  width: 10px; height: 10px; border-radius: 50%;
  background: rgba(255,255,255,0.3); border: none; cursor: pointer; transition: all 0.3s ease; padding: 0;
}
.feature-dot:hover { background: rgba(255,255,255,0.5); transform: scale(1.2); }
.feature-dot.active { background: #9677fc; width: 32px; border-radius: 5px; }

.trust-badge {
  display: flex; align-items: center; justify-content: center; gap: 12px;
  padding: 16px 24px;
  background: rgba(124, 58, 237, 0.1); border: 1px solid rgba(124, 58, 237, 0.3);
  border-radius: 16px; color: #9677fc;
  font-family: 'Inter', sans-serif; font-size: 0.95rem; font-weight: 600;
}

/* Form */
.form-section { display: flex; align-items: center; justify-content: center; }
.form-container { width: 100%; max-width: 480px; }

.form-card {
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(124, 58, 237, 0.2);
  border-radius: 32px; padding: 48px; backdrop-filter: blur(20px);
  box-shadow: 0 24px 48px rgba(0,0,0,0.3), 0 0 0 1px rgba(124, 58, 237, 0.05) inset;
}

.form-title {
  font-family: 'Inter', sans-serif; font-size: 2.25rem; font-weight: 800;
  background: linear-gradient(135deg, #ffffff 0%, #9677fc 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
  margin-bottom: 8px; text-align: center;
}
.form-subtitle { font-family: 'Inter', sans-serif; font-size: 1rem; color: rgba(255,255,255,0.6); text-align: center; margin-bottom: 32px; }

.login-form { display: flex; flex-direction: column; gap: 24px; }
.input-group { display: flex; flex-direction: column; gap: 8px; }
.input-label { font-family: 'Inter', sans-serif; font-size: 0.875rem; font-weight: 600; color: rgba(255,255,255,0.9); margin-left: 4px; }
.input-wrap { position: relative; display: flex; align-items: center; }
.input-icon { position: absolute; left: 16px; color: rgba(255,255,255,0.4); pointer-events: none; z-index: 1; }

.form-control {
  width: 100%; font-family: 'Inter', sans-serif; font-size: 0.9375rem; color: #fff;
  background: rgba(255,255,255,0.05); border: 2px solid rgba(255,255,255,0.1);
  border-radius: 12px; padding: 14px 48px 14px 48px; transition: all 0.3s ease;
}
.form-control::placeholder { color: rgba(255,255,255,0.4); }
.form-control:focus { outline: none; border-color: #9677fc; background: rgba(255,255,255,0.08); box-shadow: 0 0 0 4px rgba(124, 58, 237, 0.1); }
.form-control.error { border-color: #e53e3e; }

.password-toggle-btn {
  position: absolute; right: 16px; background: none; border: none; cursor: pointer;
  padding: 4px; display: flex; align-items: center; color: rgba(255,255,255,0.5); transition: color 0.3s ease;
}
.password-toggle-btn:hover { color: rgba(255,255,255,0.8); }

.error-text { font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: #e53e3e; margin-left: 4px; }

.form-options-row { display: flex; justify-content: space-between; align-items: center; margin-top: -8px; }
.remember-me { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.remember-me input[type="checkbox"] { width: 18px; height: 18px; cursor: pointer; accent-color: #9677fc; }
.remember-me span { font-family: 'Inter', sans-serif; font-size: 0.875rem; color: rgba(255,255,255,0.7); }
.forgot-link { font-family: 'Inter', sans-serif; font-size: 0.875rem; font-weight: 600; color: #9677fc; text-decoration: none; transition: color 0.3s ease; }
.forgot-link:hover { color: #b8a4fc; }

.alert-error {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 16px; background: rgba(229,62,62,0.1); border: 2px solid rgba(229,62,62,0.3);
  border-radius: 12px; color: #e53e3e;
  font-family: 'Inter', sans-serif; font-size: 0.875rem; font-weight: 500;
}
.alert-error svg { flex-shrink: 0; }

.btn-primary {
  width: 100%; padding: 16px 24px;
  background: linear-gradient(135deg, #9677fc 0%, #7c3aed 100%);
  border: none; border-radius: 12px; color: #fff;
  font-family: 'Inter', sans-serif; font-size: 1rem; font-weight: 700;
  cursor: pointer; transition: all 0.3s ease; box-shadow: 0 8px 24px rgba(124, 58, 237, 0.4);
}
.btn-primary:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(124, 58, 237, 0.6); }
.btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

.btn-loading { display: flex; align-items: center; justify-content: center; gap: 8px; }
.spin { animation: spin 1s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

.divider-line { margin: 32px 0; text-align: center; position: relative; }
.divider-line::before { content: ''; position: absolute; left: 0; top: 50%; width: 100%; height: 1px; background: rgba(255,255,255,0.1); }
.divider-line span { position: relative; background: rgba(255,255,255,0.03); padding: 0 16px; font-family: 'Inter', sans-serif; font-size: 0.875rem; color: rgba(255,255,255,0.5); }

.social-btns { display: flex; justify-content: center; gap: 12px; margin-bottom: 32px; }
.btn-social {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 12px 20px; background: rgba(255,255,255,0.05); border: 2px solid rgba(255,255,255,0.1);
  border-radius: 12px; color: #fff; font-family: 'Inter', sans-serif; font-size: 0.875rem; font-weight: 600;
  cursor: pointer; transition: all 0.3s ease; width: 100%; max-width: 300px;
}
.btn-social:hover { background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.2); transform: translateY(-2px); }

.signup-cta { text-align: center; padding-top: 24px; border-top: 1px solid rgba(255,255,255,0.1); }
.signup-cta p { font-family: 'Inter', sans-serif; font-size: 0.875rem; color: rgba(255,255,255,0.6); margin-bottom: 8px; }
.link-btn { font-family: 'Inter', sans-serif; font-size: 0.9375rem; font-weight: 700; color: #9677fc; background: none; border: none; cursor: pointer; padding: 0; transition: color 0.3s ease; }
.link-btn:hover { color: #b8a4fc; }

.cfc-link {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  margin-top: 16px; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.06);
  font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: rgba(255,255,255,0.4);
}
.cfc-link-btn { background: none; border: none; cursor: pointer; color: rgba(255,255,255,0.5); font-family: 'Inter', sans-serif; font-size: 0.8125rem; font-weight: 600; text-decoration: underline; padding: 0; transition: color 0.3s ease; }
.cfc-link-btn:hover { color: rgba(255,255,255,0.8); }

/* Mobile brand header */
.mobile-brand-header { display: none; }

/* Modal */
.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.8);
  display: flex; align-items: center; justify-content: center;
  z-index: 9999; padding: 20px; backdrop-filter: blur(4px);
}
.modal-box {
  background: linear-gradient(135deg, rgba(30,16,64,0.98) 0%, rgba(15,23,42,0.98) 100%);
  border: 2px solid rgba(124, 58, 237, 0.3); border-radius: 24px; padding: 32px;
  max-width: 480px; width: 100%; box-shadow: 0 24px 60px rgba(0,0,0,0.5);
}
.modal-title { font-family: 'Inter', sans-serif; font-size: 1.5rem; font-weight: 700; color: #fff; margin-bottom: 12px; }
.modal-desc { font-family: 'Inter', sans-serif; font-size: 0.9375rem; color: rgba(255,255,255,0.7); margin-bottom: 24px; line-height: 1.5; }
.modal-content { display: flex; flex-direction: column; gap: 24px; }
.modal-actions { display: flex; gap: 12px; justify-content: flex-end; }
.btn-secondary { padding: 12px 24px; background: transparent; border: 2px solid rgba(255,255,255,0.2); border-radius: 10px; color: rgba(255,255,255,0.8); font-family: 'Inter', sans-serif; font-size: 0.9375rem; font-weight: 600; cursor: pointer; transition: all 0.3s ease; }
.btn-secondary:hover { background: rgba(255,255,255,0.05); }
.modal-actions .btn-primary { flex: 1; }
.modal-success { text-align: center; padding: 20px 0; }
.success-icon { color: #10b981; margin: 0 auto 16px; display: block; }
.success-title { font-family: 'Inter', sans-serif; font-size: 1.125rem; font-weight: 600; color: #10b981; margin-bottom: 8px; }
.success-subtitle { font-family: 'Inter', sans-serif; font-size: 0.875rem; color: rgba(255,255,255,0.7); }

/* Transitions */
.fade-slide-enter-active, .fade-slide-leave-active { transition: all 0.5s ease; }
.fade-slide-enter-from { opacity: 0; transform: translateX(30px); }
.fade-slide-leave-to { opacity: 0; transform: translateX(-30px); }
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.modal-enter-active, .modal-leave-active { transition: all 0.3s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; transform: scale(0.95); }

/* Responsive */
@media (max-width: 1200px) { .content-wrapper { gap: 40px; padding: 40px; } }

@media (max-width: 968px) {
  .content-wrapper { grid-template-columns: 1fr; gap: 60px; padding: 40px 24px; }
  .showcase-section { order: 2; }
  .form-section { order: 1; }
  .brand-name { font-size: 2.5rem; }
  .features-container { padding: 36px; }
}

@media (max-width: 768px) {
  .space-login-page { min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; }
  .content-wrapper { display: flex; flex-direction: column; flex: 1; min-height: 100vh; min-height: 100dvh; padding: 16px; padding-top: env(safe-area-inset-top, 16px); padding-bottom: env(safe-area-inset-bottom, 16px); gap: 0; justify-content: center; overflow-y: auto; }
  .showcase-section { display: none; }
  .form-section { display: flex; align-items: center; justify-content: center; width: 100%; }
  .form-container { width: 100%; max-width: 100%; }
  .form-card { padding: 24px 20px; border-radius: 24px; }
  .form-title { font-size: 1.75rem; margin-bottom: 4px; }
  .form-subtitle { font-size: 0.875rem; margin-bottom: 20px; }
  .login-form { gap: 16px; }
  .divider-line { margin: 20px 0; }
  .social-btns { margin-bottom: 20px; }
  .mobile-brand-header {
    display: flex; flex-direction: column; align-items: center;
    text-align: center; margin-bottom: 12px;
  }
  .space-logo-sm { width: 48px; height: 48px; margin-bottom: 8px; filter: drop-shadow(0 4px 12px rgba(124,58,237,0.4)); }
  .mobile-brand-name { font-size: 1.5rem; font-weight: 700; margin: 0; display: flex; gap: 6px; align-items: baseline; }
  .mobile-brand-childfree { font-family: 'Dancing Script', cursive; font-weight: 700; color: #ffffff; }
  .mobile-brand-space { font-family: 'Quicksand', sans-serif; font-weight: 600; color: #9677fc; }
}

@media (max-width: 480px) {
  .content-wrapper { padding: 12px; }
  .form-card { padding: 20px 16px; border-radius: 20px; }
  .form-title { font-size: 1.5rem; }
}
</style>
