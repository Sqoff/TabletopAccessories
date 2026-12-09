import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves from /TabletopAccessories/, while the Android app
// loads files from its own root, so the APK build needs relative paths.
export default defineConfig(({ mode }) => ({
  base: mode === 'android' ? './' : '/TabletopAccessories/',
  plugins: [react()],
}))
