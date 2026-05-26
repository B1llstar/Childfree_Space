<template>
  <div class="space-onboarding">
    <div class="animated-bg">
      <div class="bg-gradient-1"></div>
      <div class="bg-gradient-2"></div>
    </div>

    <div class="onboarding-wrapper">
      <!-- Header -->
      <div class="onboarding-header">
        <div class="space-logo-sm">
          <svg width="40" height="40" viewBox="0 0 72 72" fill="none">
            <circle cx="36" cy="36" r="36" fill="url(#ob-bg)"/>
            <circle cx="36" cy="36" r="18" fill="none" stroke="url(#ob-ring)" stroke-width="3" opacity="0.7"/>
            <circle cx="36" cy="36" r="10" fill="url(#ob-core)"/>
            <circle cx="52" cy="22" r="4" fill="#a78bfa" opacity="0.8"/>
            <defs>
              <linearGradient id="ob-bg" x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#1e1040"/>
                <stop offset="100%" stop-color="#0f172a"/>
              </linearGradient>
              <linearGradient id="ob-ring" x1="18" y1="18" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#9677fc"/>
                <stop offset="100%" stop-color="#ec4899"/>
              </linearGradient>
              <linearGradient id="ob-core" x1="26" y1="26" x2="46" y2="46" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#9677fc"/>
                <stop offset="100%" stop-color="#7c3aed"/>
              </linearGradient>
            </defs>
          </svg>
        </div>
        <div>
          <h1 class="header-title">Set up Childfree Space</h1>
          <p class="header-sub">Just 3 quick steps</p>
        </div>
      </div>

      <!-- Progress Bar -->
      <div class="progress-bar-wrap">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: progressPct + '%' }"></div>
        </div>
        <div class="progress-steps">
          <div
            v-for="(label, i) in stepLabels"
            :key="i"
            class="progress-step"
            :class="{ active: step === i + 1, done: step > i + 1 }"
          >
            <div class="step-dot">
              <Check v-if="step > i + 1" :size="12" :stroke-width="3" />
              <span v-else>{{ i + 1 }}</span>
            </div>
            <span class="step-label">{{ label }}</span>
          </div>
        </div>
      </div>

      <!-- Step Cards -->
      <transition name="step-slide" mode="out-in">

        <!-- Step 1: Username -->
        <div v-if="step === 1" key="step1" class="step-card">
          <div class="step-icon-wrap">
            <AtSign :size="32" :stroke-width="2" />
          </div>
          <h2 class="step-title">Choose your Space handle</h2>
          <p class="step-desc">
            This is completely separate from your Childfree Connection profile.
            Nobody in Space channels will see your dating profile.
          </p>

          <div class="username-input-wrap">
            <span class="username-prefix">@</span>
            <input
              v-model="spaceUsername"
              type="text"
              placeholder="your_handle"
              class="username-input"
              :class="{ valid: usernameValid, invalid: usernameError }"
              @input="onUsernameInput"
              maxlength="30"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              spellcheck="false"
            />
            <div class="username-status">
              <Loader2 v-if="checkingUsername" :size="18" :stroke-width="2" class="spin status-icon checking" />
              <Check v-else-if="usernameValid" :size="18" :stroke-width="2.5" class="status-icon valid" />
              <X v-else-if="usernameError" :size="18" :stroke-width="2.5" class="status-icon invalid" />
            </div>
          </div>

          <p v-if="usernameError" class="field-error">{{ usernameError }}</p>
          <p v-else-if="usernameValid" class="field-success">@{{ spaceUsername }} is available!</p>
          <p v-else class="field-hint">3–30 characters, lowercase letters, numbers, and underscores only.</p>

          <div class="anonymity-callout">
            <Shield :size="18" :stroke-width="2" />
            <span>Your Space username is <strong>not linked</strong> to your CFC photos or bio. You're anonymous by default.</span>
          </div>

          <button class="btn-next" :disabled="!usernameValid" @click="step = 2">
            Continue <ChevronRight :size="20" :stroke-width="2.5" />
          </button>
        </div>

        <!-- Step 2: Display Name -->
        <div v-else-if="step === 2" key="step2" class="step-card">
          <div class="step-icon-wrap">
            <User :size="32" :stroke-width="2" />
          </div>
          <h2 class="step-title">Pick a display name</h2>
          <p class="step-desc">
            This is the name shown in community channels. It can be anything — your username, a nickname, whatever you want.
          </p>

          <div class="input-group">
            <div class="input-wrap">
              <User class="input-icon" :size="20" :stroke-width="2" />
              <input
                v-model="displayName"
                type="text"
                placeholder="How you'll appear in channels"
                class="form-control"
                :class="{ error: displayNameError }"
                maxlength="50"
                @input="displayNameError = ''"
              />
            </div>
            <span v-if="displayNameError" class="error-text">{{ displayNameError }}</span>
          </div>

          <p class="field-hint">Can include spaces, emoji, or any characters. Up to 50 chars.</p>

          <div class="preview-chip">
            <div class="preview-avatar">{{ previewInitial }}</div>
            <span class="preview-name">{{ displayName || 'Your Name' }}</span>
            <span class="preview-tag">@{{ spaceUsername }}</span>
          </div>

          <div class="step-nav">
            <button class="btn-back" @click="step = 1">
              <ChevronLeft :size="20" :stroke-width="2.5" /> Back
            </button>
            <button class="btn-next" :disabled="!displayName.trim()" @click="validateDisplayName">
              Continue <ChevronRight :size="20" :stroke-width="2.5" />
            </button>
          </div>
        </div>

        <!-- Step 3: Avatar -->
        <div v-else-if="step === 3" key="step3" class="step-card">
          <div class="step-icon-wrap">
            <ImageIcon :size="32" :stroke-width="2" />
          </div>
          <h2 class="step-title">Choose an avatar</h2>
          <p class="step-desc">
            Pick a default or upload your own. This is separate from your CFC profile photos.
          </p>

          <!-- Current avatar preview -->
          <div class="avatar-preview-wrap">
            <img
              :src="avatarPreview || selectedDefaultAvatar"
              :alt="displayName"
              class="avatar-preview"
            />
            <button v-if="avatarPreview" type="button" class="avatar-clear-btn" @click="clearUploadedAvatar" title="Remove photo">
              <X :size="16" :stroke-width="2.5" />
            </button>
          </div>

          <!-- Upload -->
          <div class="avatar-upload-section">
            <label class="upload-label" :class="{ uploading: uploadingAvatar }">
              <input type="file" accept="image/*" @change="handleAvatarUpload" class="file-input" :disabled="uploadingAvatar" />
              <Upload :size="18" :stroke-width="2" />
              {{ uploadingAvatar ? 'Uploading...' : 'Upload a photo' }}
            </label>
          </div>

          <p class="divider-or">or choose a default</p>

          <!-- Default avatars grid -->
          <div class="defaults-grid">
            <button
              v-for="seed in defaultSeeds"
              :key="seed"
              type="button"
              class="default-avatar-btn"
              :class="{ selected: selectedDefaultSeed === seed && !avatarPreview }"
              @click="selectDefaultAvatar(seed)"
            >
              <img :src="`https://api.dicebear.com/8.x/thumbs/svg?seed=${seed}`" :alt="seed" />
            </button>
          </div>

          <p v-if="avatarError" class="field-error">{{ avatarError }}</p>

          <div class="step-nav">
            <button class="btn-back" @click="step = 2">
              <ChevronLeft :size="20" :stroke-width="2.5" /> Back
            </button>
            <button class="btn-next btn-finish" :disabled="isSubmitting" @click="handleSubmit">
              <span v-if="!isSubmitting">
                Enter Childfree Space <Rocket :size="18" :stroke-width="2" />
              </span>
              <span v-else class="btn-loading">
                <Loader2 :size="18" :stroke-width="2" class="spin" /> Setting up your account...
              </span>
            </button>
          </div>

          <p class="skip-avatar-link">
            <button type="button" class="skip-btn" @click="handleSubmit(true)" :disabled="isSubmitting">
              Skip for now
            </button>
          </p>
        </div>

      </transition>

      <!-- General error -->
      <transition name="fade">
        <div v-if="submitError" class="submit-error">
          <AlertCircle :size="18" :stroke-width="2" />
          {{ submitError }}
        </div>
      </transition>
    </div>
  </div>
</template>

<script>
import {
  AtSign, User, Shield, Check, X, ChevronRight, ChevronLeft,
  Loader2, AlertCircle, Upload, Image as ImageIcon, Rocket
} from 'lucide-vue-next'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { storage } from '@/firebase.js'
import { auth } from '@/firebase.js'
import spaceUserService from '@/services/spaceUserService.js'

const DEFAULT_SEEDS = ['cosmos', 'nebula', 'aurora', 'solstice', 'equinox', 'zenith', 'nadir', 'horizon', 'vortex', 'quasar', 'pulsar', 'nova', 'eclipse', 'solaris', 'helix']

export default {
  name: 'SpaceOnboardingPage',
  components: {
    AtSign, User, Shield, Check, X, ChevronRight, ChevronLeft,
    Loader2, AlertCircle, Upload, ImageIcon, Rocket
  },
  data() {
    return {
      step: 1,
      stepLabels: ['Handle', 'Name', 'Avatar'],
      spaceUsername: '',
      usernameValid: false,
      usernameError: '',
      checkingUsername: false,
      usernameDebounce: null,
      displayName: '',
      displayNameError: '',
      selectedDefaultSeed: 'cosmos',
      defaultSeeds: DEFAULT_SEEDS,
      avatarPreview: null,
      avatarFile: null,
      uploadingAvatar: false,
      avatarError: '',
      isSubmitting: false,
      submitError: '',
    }
  },
  computed: {
    progressPct() {
      return ((this.step - 1) / 2) * 100
    },
    selectedDefaultAvatar() {
      return `https://api.dicebear.com/8.x/thumbs/svg?seed=${this.selectedDefaultSeed}`
    },
    previewInitial() {
      return (this.displayName || this.spaceUsername || '?')[0].toUpperCase()
    },
  },
  async mounted() {
    if (!auth.currentUser) {
      this.$router.replace('/space-login')
      return
    }
    const hasSpace = await spaceUserService.hasSpaceAccount(auth.currentUser.uid)
    if (hasSpace) {
      this.$router.replace('/messages-v3')
    }
  },
  methods: {
    onUsernameInput() {
      this.usernameValid = false
      this.usernameError = ''
      const val = this.spaceUsername.toLowerCase().trim()
      this.spaceUsername = val

      if (this.usernameDebounce) clearTimeout(this.usernameDebounce)

      if (!val) return

      if (val.length < 3) {
        this.usernameError = 'Username must be at least 3 characters'
        return
      }
      if (val.length > 30) {
        this.usernameError = 'Username must be 30 characters or fewer'
        return
      }
      if (!/^[a-z0-9_]+$/.test(val)) {
        this.usernameError = 'Only lowercase letters, numbers, and underscores'
        return
      }

      this.checkingUsername = true
      this.usernameDebounce = setTimeout(async () => {
        try {
          const available = await spaceUserService.isUsernameAvailable(val)
          if (available) {
            this.usernameValid = true
            this.usernameError = ''
          } else {
            this.usernameError = 'That username is taken — try another'
          }
        } catch {
          this.usernameError = 'Could not check availability, please try again'
        } finally {
          this.checkingUsername = false
        }
      }, 500)
    },
    validateDisplayName() {
      const val = this.displayName.trim()
      if (!val) {
        this.displayNameError = 'Display name is required'
        return
      }
      if (val.length > 50) {
        this.displayNameError = 'Display name must be 50 characters or fewer'
        return
      }
      this.step = 3
    },
    selectDefaultAvatar(seed) {
      this.selectedDefaultSeed = seed
      this.avatarPreview = null
      this.avatarFile = null
    },
    clearUploadedAvatar() {
      this.avatarPreview = null
      this.avatarFile = null
    },
    async handleAvatarUpload(event) {
      const file = event.target.files?.[0]
      if (!file) return

      if (!file.type.startsWith('image/')) {
        this.avatarError = 'Please select an image file'
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        this.avatarError = 'Image must be under 5MB'
        return
      }

      this.avatarError = ''
      this.avatarFile = file
      this.avatarPreview = URL.createObjectURL(file)
    },
    async uploadAvatarToStorage(uid) {
      if (!this.avatarFile) return null
      this.uploadingAvatar = true
      try {
        const ext = this.avatarFile.name.split('.').pop()
        const path = `spaceUsers/${uid}/avatar.${ext}`
        const ref = storageRef(storage, path)
        const snap = await uploadBytes(ref, this.avatarFile)
        return await getDownloadURL(snap.ref)
      } finally {
        this.uploadingAvatar = false
      }
    },
    async handleSubmit(skipAvatar = false) {
      if (this.isSubmitting) return
      this.isSubmitting = true
      this.submitError = ''

      try {
        const uid = auth.currentUser?.uid
        if (!uid) throw new Error('Not authenticated')

        let avatarUrl = ''

        if (!skipAvatar && this.avatarFile) {
          avatarUrl = await this.uploadAvatarToStorage(uid)
        } else if (!skipAvatar) {
          avatarUrl = this.selectedDefaultAvatar
        }

        await spaceUserService.createSpaceUser(uid, {
          spaceUsername: this.spaceUsername,
          displayName: this.displayName.trim(),
          avatar: avatarUrl,
          cfcLinked: true,
        })

        this.$router.replace('/messages-v3')
      } catch (err) {
        console.error('Space onboarding submit error:', err)
        if (err.code === 'already-exists' || err.message?.includes('exists')) {
          this.submitError = 'That username was just taken — please go back and pick another.'
        } else {
          this.submitError = 'Something went wrong. Please try again.'
        }
      } finally {
        this.isSubmitting = false
      }
    },
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Dancing+Script:wght@700&family=Quicksand:wght@600;700;800&display=swap');

* { margin: 0; padding: 0; box-sizing: border-box; }

.space-onboarding {
  min-height: 100vh; width: 100%;
  background: linear-gradient(160deg, #05050f 0%, #0d0d1a 40%, #110f28 100%);
  display: flex; align-items: center; justify-content: center;
  position: relative; overflow: hidden;
  padding: 24px 16px; padding-top: env(safe-area-inset-top, 24px); padding-bottom: env(safe-area-inset-bottom, 24px);
}

.animated-bg { position: absolute; inset: 0; z-index: 0; overflow: hidden; }
.bg-gradient-1 {
  position: absolute; width: 600px; height: 600px; border-radius: 50%; filter: blur(120px);
  background: radial-gradient(circle, rgba(124,58,237,0.3) 0%, transparent 70%);
  top: -15%; left: -10%;
}
.bg-gradient-2 {
  position: absolute; width: 500px; height: 500px; border-radius: 50%; filter: blur(120px);
  background: radial-gradient(circle, rgba(236,72,153,0.15) 0%, transparent 70%);
  bottom: -15%; right: -10%;
}

.onboarding-wrapper {
  position: relative; z-index: 1;
  width: 100%; max-width: 560px;
  display: flex; flex-direction: column; gap: 32px;
}

/* Header */
.onboarding-header {
  display: flex; align-items: center; gap: 16px;
}
.space-logo-sm { filter: drop-shadow(0 4px 12px rgba(124,58,237,0.5)); flex-shrink: 0; }
.header-title { font-family: 'Inter', sans-serif; font-size: 1.5rem; font-weight: 800; color: #fff; }
.header-sub { font-family: 'Inter', sans-serif; font-size: 0.875rem; color: rgba(255,255,255,0.5); margin-top: 2px; }

/* Progress */
.progress-bar-wrap { display: flex; flex-direction: column; gap: 12px; }
.progress-track { height: 4px; background: rgba(255,255,255,0.08); border-radius: 2px; overflow: hidden; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #9677fc, #ec4899); border-radius: 2px; transition: width 0.4s ease; }
.progress-steps { display: flex; justify-content: space-between; }
.progress-step { display: flex; align-items: center; gap: 8px; }
.step-dot {
  width: 24px; height: 24px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Inter', sans-serif; font-size: 0.75rem; font-weight: 700;
  background: rgba(255,255,255,0.08); color: rgba(255,255,255,0.4);
  border: 2px solid rgba(255,255,255,0.1); transition: all 0.3s ease;
}
.progress-step.active .step-dot { background: rgba(124,58,237,0.2); color: #9677fc; border-color: #9677fc; }
.progress-step.done .step-dot { background: rgba(124,58,237,0.3); color: #9677fc; border-color: #9677fc; }
.step-label { font-family: 'Inter', sans-serif; font-size: 0.75rem; color: rgba(255,255,255,0.4); }
.progress-step.active .step-label, .progress-step.done .step-label { color: rgba(255,255,255,0.8); }

/* Step card */
.step-card {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(124,58,237,0.2);
  border-radius: 28px; padding: 40px; backdrop-filter: blur(20px);
  display: flex; flex-direction: column; gap: 20px;
}

.step-icon-wrap {
  width: 64px; height: 64px; border-radius: 20px;
  background: rgba(124,58,237,0.15); border: 2px solid rgba(124,58,237,0.3);
  display: flex; align-items: center; justify-content: center; color: #9677fc;
}

.step-title { font-family: 'Inter', sans-serif; font-size: 1.75rem; font-weight: 800; color: #fff; }
.step-desc { font-family: 'Inter', sans-serif; font-size: 0.9375rem; line-height: 1.6; color: rgba(255,255,255,0.65); }

/* Username input */
.username-input-wrap {
  display: flex; align-items: center;
  background: rgba(255,255,255,0.05); border: 2px solid rgba(255,255,255,0.1);
  border-radius: 14px; overflow: hidden; transition: border-color 0.3s ease;
}
.username-input-wrap:focus-within { border-color: #9677fc; }
.username-input-wrap.valid { border-color: #10b981 !important; }

.username-prefix {
  padding: 14px 4px 14px 16px;
  font-family: 'Inter', sans-serif; font-size: 1.1rem; font-weight: 700;
  color: rgba(255,255,255,0.5);
}
.username-input {
  flex: 1; padding: 14px 8px; background: none; border: none; outline: none;
  font-family: 'Inter', sans-serif; font-size: 1rem; color: #fff;
  caret-color: #9677fc;
}
.username-input::placeholder { color: rgba(255,255,255,0.3); }
.username-status { padding: 14px 14px 14px 4px; display: flex; align-items: center; }
.status-icon { flex-shrink: 0; }
.status-icon.checking { color: rgba(255,255,255,0.4); animation: spin 1s linear infinite; }
.status-icon.valid { color: #10b981; }
.status-icon.invalid { color: #e53e3e; }

@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

.field-error { font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: #e53e3e; }
.field-success { font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: #10b981; font-weight: 600; }
.field-hint { font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: rgba(255,255,255,0.45); }

.anonymity-callout {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 14px 16px; background: rgba(124,58,237,0.08);
  border: 1px solid rgba(124,58,237,0.25); border-radius: 12px;
  color: rgba(255,255,255,0.7); font-family: 'Inter', sans-serif; font-size: 0.875rem;
  line-height: 1.5;
}
.anonymity-callout svg { flex-shrink: 0; color: #9677fc; margin-top: 2px; }
.anonymity-callout strong { color: #c4b5fd; }

/* Display name */
.input-group { display: flex; flex-direction: column; gap: 8px; }
.input-wrap { position: relative; display: flex; align-items: center; }
.input-icon { position: absolute; left: 16px; color: rgba(255,255,255,0.4); pointer-events: none; z-index: 1; }
.form-control {
  width: 100%; font-family: 'Inter', sans-serif; font-size: 0.9375rem; color: #fff;
  background: rgba(255,255,255,0.05); border: 2px solid rgba(255,255,255,0.1);
  border-radius: 12px; padding: 14px 16px 14px 48px; transition: all 0.3s ease;
}
.form-control::placeholder { color: rgba(255,255,255,0.35); }
.form-control:focus { outline: none; border-color: #9677fc; background: rgba(255,255,255,0.08); }
.form-control.error { border-color: #e53e3e; }
.error-text { font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: #e53e3e; }

.preview-chip {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 16px; background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08); border-radius: 12px;
}
.preview-avatar {
  width: 32px; height: 32px; border-radius: 50%;
  background: linear-gradient(135deg, #9677fc, #7c3aed);
  display: flex; align-items: center; justify-content: center;
  font-family: 'Inter', sans-serif; font-size: 0.875rem; font-weight: 700; color: #fff;
  flex-shrink: 0;
}
.preview-name { font-family: 'Inter', sans-serif; font-size: 0.9375rem; font-weight: 600; color: #fff; }
.preview-tag { font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: rgba(255,255,255,0.45); margin-left: 2px; }

/* Avatar */
.avatar-preview-wrap { display: flex; justify-content: center; position: relative; }
.avatar-preview {
  width: 100px; height: 100px; border-radius: 50%;
  border: 3px solid rgba(124,58,237,0.5);
  object-fit: cover; background: rgba(255,255,255,0.05);
}
.avatar-clear-btn {
  position: absolute; top: 0; right: calc(50% - 60px);
  width: 24px; height: 24px; border-radius: 50%;
  background: #e53e3e; border: none; cursor: pointer;
  display: flex; align-items: center; justify-content: center; color: #fff;
  transition: transform 0.2s ease;
}
.avatar-clear-btn:hover { transform: scale(1.1); }

.avatar-upload-section { display: flex; justify-content: center; }
.upload-label {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 20px; background: rgba(255,255,255,0.05);
  border: 2px solid rgba(255,255,255,0.12); border-radius: 10px;
  color: rgba(255,255,255,0.8); font-family: 'Inter', sans-serif; font-size: 0.875rem; font-weight: 600;
  cursor: pointer; transition: all 0.3s ease;
}
.upload-label:hover { background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.2); }
.upload-label.uploading { opacity: 0.6; cursor: not-allowed; }
.file-input { display: none; }

.divider-or { text-align: center; font-family: 'Inter', sans-serif; font-size: 0.8125rem; color: rgba(255,255,255,0.35); }

.defaults-grid {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px;
}
.default-avatar-btn {
  width: 100%; aspect-ratio: 1; border-radius: 50%; padding: 0;
  background: rgba(255,255,255,0.05); border: 2px solid rgba(255,255,255,0.08);
  cursor: pointer; overflow: hidden; transition: all 0.2s ease;
}
.default-avatar-btn:hover { border-color: rgba(124,58,237,0.5); transform: scale(1.05); }
.default-avatar-btn.selected { border-color: #9677fc; box-shadow: 0 0 0 3px rgba(124,58,237,0.3); }
.default-avatar-btn img { width: 100%; height: 100%; display: block; }

/* Navigation buttons */
.step-nav { display: flex; gap: 12px; align-items: center; }
.btn-back {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 14px 20px; background: transparent;
  border: 2px solid rgba(255,255,255,0.12); border-radius: 12px;
  color: rgba(255,255,255,0.7); font-family: 'Inter', sans-serif; font-size: 0.9375rem; font-weight: 600;
  cursor: pointer; transition: all 0.3s ease; flex-shrink: 0;
}
.btn-back:hover { border-color: rgba(255,255,255,0.25); color: #fff; }

.btn-next {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 14px 24px; background: linear-gradient(135deg, #9677fc 0%, #7c3aed 100%);
  border: none; border-radius: 12px; color: #fff;
  font-family: 'Inter', sans-serif; font-size: 1rem; font-weight: 700;
  cursor: pointer; transition: all 0.3s ease; box-shadow: 0 8px 24px rgba(124,58,237,0.4);
}
.btn-next:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(124,58,237,0.6); }
.btn-next:disabled { opacity: 0.5; cursor: not-allowed; transform: none !important; box-shadow: none !important; }
.btn-next.btn-finish { background: linear-gradient(135deg, #9677fc 0%, #ec4899 100%); }

/* standalone btn-next (step 1 has no step-nav) */
.step-card > .btn-next {
  margin-top: 4px;
}

.btn-loading { display: flex; align-items: center; gap: 8px; }
.spin { animation: spin 1s linear infinite; }

.skip-avatar-link { text-align: center; }
.skip-btn {
  background: none; border: none; cursor: pointer;
  font-family: 'Inter', sans-serif; font-size: 0.875rem; color: rgba(255,255,255,0.4);
  text-decoration: underline; transition: color 0.2s ease; padding: 0;
}
.skip-btn:hover { color: rgba(255,255,255,0.7); }

.submit-error {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 16px; background: rgba(229,62,62,0.1);
  border: 2px solid rgba(229,62,62,0.3); border-radius: 12px;
  color: #e53e3e; font-family: 'Inter', sans-serif; font-size: 0.875rem;
}

/* Step transitions */
.step-slide-enter-active, .step-slide-leave-active { transition: all 0.3s ease; }
.step-slide-enter-from { opacity: 0; transform: translateX(24px); }
.step-slide-leave-to { opacity: 0; transform: translateX(-24px); }

.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

@media (max-width: 600px) {
  .step-card { padding: 28px 20px; }
  .step-title { font-size: 1.5rem; }
  .defaults-grid { grid-template-columns: repeat(5, 1fr); gap: 8px; }
}
</style>
