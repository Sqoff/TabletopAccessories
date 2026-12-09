import { useEffect, useRef, useState } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'
import './VibrationPlayer.css'

// Chromium rejects patterns longer than 99 entries, so playback is sent in chunks.
// An even chunk length keeps every chunk starting with a "vibrate" entry.
const MAX_CHUNK = 98
// The Vibration API has no strength control. Strength is faked by splitting
// each "on" span into short on/off pulses (PWM) with this period.
const PWM_PERIOD = 20
// Slider maximum. The motor can't exceed always-on, so MAX_INTENSITY means always-on
// and the 100% default sits at half duty, leaving headroom for weak motors.
const MAX_INTENSITY = 200
const MAX_MS = 5000

const PRESETS = [
  { id: 'steady', name: '지속', steps: [{ on: 1000, off: 0 }] },
  { id: 'heartbeat', name: '심장박동', steps: [{ on: 100, off: 120 }, { on: 150, off: 700 }] },
  { id: 'wave', name: '파도', steps: [{ on: 600, off: 400 }] },
  { id: 'tap', name: '톡톡', steps: [{ on: 80, off: 120 }] },
  {
    id: 'sos',
    name: 'SOS',
    steps: [
      { on: 150, off: 150 }, { on: 150, off: 150 }, { on: 150, off: 350 },
      { on: 450, off: 150 }, { on: 450, off: 150 }, { on: 450, off: 350 },
      { on: 150, off: 150 }, { on: 150, off: 150 }, { on: 150, off: 900 },
    ],
  },
]

// Builds one cycle as alternating [on, off, on, off, ...] durations.
function buildCycle(steps, intensity) {
  const pulseOn = Math.max(1, Math.round((PWM_PERIOD * intensity) / MAX_INTENSITY))
  const pulseOff = PWM_PERIOD - pulseOn
  const out = []

  const pushOff = (ms) => {
    if (out.length === 0) {
      out.push(0, ms)
    } else {
      out[out.length - 1] += ms
    }
  }

  for (const { on, off } of steps) {
    if (on > 0) {
      if (pulseOff === 0) {
        out.push(on, 0)
      } else {
        let left = on
        while (left > 0) {
          const v = Math.min(pulseOn, left)
          out.push(v, 0)
          left -= v
          if (left > 0) {
            const p = Math.min(pulseOff, left)
            out[out.length - 1] += p
            left -= p
          }
        }
      }
    }
    if (off > 0) pushOff(off)
  }
  return out
}

function splitChunks(cycle) {
  const chunks = []
  for (let i = 0; i < cycle.length; i += MAX_CHUNK) {
    chunks.push(cycle.slice(i, i + MAX_CHUNK))
  }
  return chunks
}

// Android WebView ignores navigator.vibrate(), so the APK uses a native plugin
// (android/.../PatternVibratorPlugin.java) that loops the waveform itself.
const IS_NATIVE = Capacitor.isNativePlatform()
const PatternVibrator = registerPlugin('PatternVibrator')

// With amplitude control the motor strength is set directly (200% = 255).
// Without it, fall back to the same PWM pulses as the web version.
function buildNativeWaveform(steps, intensity, hasAmplitudeControl) {
  const timings = hasAmplitudeControl
    ? steps.flatMap((s) => [s.on, s.off])
    : buildCycle(steps, intensity)
  const amplitude = hasAmplitudeControl
    ? Math.max(1, Math.round((255 * intensity) / MAX_INTENSITY))
    : 255
  const amplitudes = timings.map((_, i) => (i % 2 === 0 ? amplitude : 0))
  return { timings, amplitudes }
}

const clampMs = (v) => Math.min(MAX_MS, Math.max(0, Math.round(Number(v) || 0)))

export default function VibrationPlayer() {
  const supported = IS_NATIVE || (typeof navigator !== 'undefined' && 'vibrate' in navigator)
  const [steps, setSteps] = useState(PRESETS[1].steps)
  const [presetId, setPresetId] = useState(PRESETS[1].id)
  const [intensity, setIntensity] = useState(100)
  const [isPlaying, setIsPlaying] = useState(false)

  const settingsRef = useRef({ steps, intensity })
  const timerRef = useRef(null)
  const playingRef = useRef(false)
  const amplitudeRef = useRef(false)

  settingsRef.current = { steps, intensity }
  const totalOn = steps.reduce((sum, s) => sum + s.on, 0)

  const stop = () => {
    playingRef.current = false
    clearTimeout(timerRef.current)
    timerRef.current = null
    if (IS_NATIVE) PatternVibrator.stop().catch(() => {})
    else if (navigator.vibrate) navigator.vibrate(0)
    KeepAwake.allowSleep().catch(() => {})
    setIsPlaying(false)
  }

  const play = async () => {
    if (!supported || totalOn === 0) return
    setIsPlaying(true)
    playingRef.current = true

    if (IS_NATIVE) {
      PatternVibrator.play(buildNativeWaveform(steps, intensity, amplitudeRef.current)).catch(stop)
    } else {
      startWebLoop()
    }

    // Android stops vibrating when the screen turns off, so keep it on.
    // KeepAwake uses a native flag in the APK and the Wake Lock API on the web.
    try {
      await KeepAwake.keepAwake()
      // Stop may have been pressed while the request was pending.
      if (!playingRef.current) KeepAwake.allowSleep().catch(() => {})
    } catch {
      // Unsupported or refused: vibration still plays while the screen is on.
    }
  }

  // Web: edits made during playback take effect at the start of the next cycle.
  const startWebLoop = () => {
    let chunks = []
    let index = 0
    const tick = () => {
      if (index >= chunks.length) {
        const { steps: s, intensity: i } = settingsRef.current
        chunks = splitChunks(buildCycle(s, i))
        index = 0
      }
      const chunk = chunks[index++]
      navigator.vibrate(chunk)
      const duration = chunk.reduce((a, b) => a + b, 0)
      timerRef.current = setTimeout(tick, Math.max(duration, 20))
    }
    tick()
  }

  // Native: the waveform loops on the device, so re-send it when settings change.
  useEffect(() => {
    if (!IS_NATIVE || !playingRef.current) return
    if (totalOn === 0) {
      stop()
      return
    }
    PatternVibrator.play(buildNativeWaveform(steps, intensity, amplitudeRef.current)).catch(stop)
  }, [steps, intensity])

  useEffect(() => {
    if (!IS_NATIVE) return
    PatternVibrator.info()
      .then((r) => { amplitudeRef.current = r.hasAmplitudeControl })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const onHidden = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      stop()
    }
  }, [])

  const editSteps = (next) => {
    setSteps(next)
    setPresetId(null)
  }

  const updateStep = (index, key, value) => {
    editSteps(steps.map((s, i) => (i === index ? { ...s, [key]: clampMs(value) } : s)))
  }

  const selectPreset = (preset) => {
    setSteps(preset.steps)
    setPresetId(preset.id)
  }

  return (
    <div className="vibe">
      {!supported && (
        <div className="vibe__banner">
          이 브라우저는 진동을 지원하지 않아요. 안드로이드 Chrome에서 열어 주세요.
        </div>
      )}

      <section className="vibe__section">
        <div className="vibe__label">프리셋</div>
        <div className="vibe__presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              className={`vibe__preset ${presetId === p.id ? 'vibe__preset--active' : ''}`}
              onClick={() => selectPreset(p)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </section>

      <section className="vibe__section">
        <div className="vibe__label-row">
          <span className="vibe__label">세기</span>
          <span className="vibe__value">{intensity}%</span>
        </div>
        <input
          className="vibe__slider"
          type="range"
          min="10"
          max={MAX_INTENSITY}
          step="5"
          value={intensity}
          onChange={(e) => setIntensity(Number(e.target.value))}
        />
        <div className="vibe__scale">
          <span>10% 가장 약하게</span>
          <span>100% 기준</span>
          <span>200% 기기 최대</span>
        </div>
      </section>

      <section className="vibe__section">
        <div className="vibe__label-row">
          <span className="vibe__label">패턴 단계 {presetId === null && <em>(사용자 지정)</em>}</span>
          <span className="vibe__value">1회 {steps.reduce((a, s) => a + s.on + s.off, 0)}ms</span>
        </div>
        <div className="vibe__steps">
          <div className="vibe__step vibe__step--head">
            <span>#</span>
            <span>진동 (ms)</span>
            <span>쉼 (ms)</span>
            <span />
          </div>
          {steps.map((s, i) => (
            <div key={i} className="vibe__step">
              <span className="vibe__step-index">{i + 1}</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                max={MAX_MS}
                step="10"
                value={s.on}
                onChange={(e) => updateStep(i, 'on', e.target.value)}
              />
              <input
                type="number"
                inputMode="numeric"
                min="0"
                max={MAX_MS}
                step="10"
                value={s.off}
                onChange={(e) => updateStep(i, 'off', e.target.value)}
              />
              <button
                className="vibe__step-del"
                onClick={() => editSteps(steps.filter((_, j) => j !== i))}
                disabled={steps.length <= 1}
                aria-label={`${i + 1}단계 삭제`}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button
          className="vibe__add"
          onClick={() => editSteps([...steps, { on: 200, off: 200 }])}
        >
          + 단계 추가
        </button>
      </section>

      <button
        className={`vibe__play ${isPlaying ? 'vibe__play--stop' : ''}`}
        onClick={isPlaying ? stop : play}
        disabled={!isPlaying && (!supported || totalOn === 0)}
      >
        {isPlaying ? '■ 정지' : '▶ 재생'}
      </button>
      {totalOn === 0 && <p className="vibe__hint">진동 시간이 0보다 큰 단계가 하나 이상 필요해요.</p>}
      {isPlaying && <p className="vibe__hint">재생 중에는 화면이 켜진 상태로 유지돼요. 다른 앱으로 나가면 멈춰요.</p>}
    </div>
  )
}
