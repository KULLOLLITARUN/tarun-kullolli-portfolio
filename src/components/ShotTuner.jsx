import { useThree } from '@react-three/fiber'
import { useControls } from 'leva'

// Development only (ShotStage.jsx loads it behind import.meta.env.DEV): leva sliders for the
// screenshot slab's motion and look. Changes apply to the next frame; copy the values you like
// into TUNE in ShotStage.jsx.
export default function ShotTuner({ params }) {
  const invalidate = useThree((s) => s.invalidate)
  const slider = (key, min, max, step) => ({
    value: params[key],
    min,
    max,
    step,
    onChange: (v) => {
      params[key] = v
      invalidate()
    },
  })
  useControls('Screenshot slab', {
    enterMs: slider('enterMs', 200, 2000, 50),
    enterTiltX: slider('enterTiltX', 0, 30, 1),
    enterTiltY: slider('enterTiltY', -30, 30, 1),
    enterDepth: slider('enterDepth', 0, 300, 10),
    hoverTilt: slider('hoverTilt', 0, 15, 0.5),
    hoverSmooth: slider('hoverSmooth', 0.05, 1, 0.05),
    sheen: slider('sheen', 0, 0.6, 0.02),
    depth: slider('depth', 2, 30, 1),
  })
  return null
}
