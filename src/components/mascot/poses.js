// Kairo's geometry, in the drawing's own units (viewBox 320 × 400).
export const DIAL = { x: 160, y: 175 }
export const EYES = [
  { x: 128, y: 158 },
  { x: 192, y: 158 },
]

// Arm poses: shoulder, two curve controls, hand end, and the hand (x, y, rotation).
export const POSE = {
  leftHip: [66, 200, 20, 214, 26, 262, 80, 266, 84, 266, 112],
  leftChin: [70, 206, 44, 250, 80, 292, 121, 276, 126, 262, 18],
  leftUp: [64, 168, 30, 158, 20, 128, 28, 98, 28, 86, -8],
  rightWave: [256, 168, 290, 158, 300, 128, 292, 98, 292, 86, 8],
  rightHip: [254, 200, 300, 214, 294, 262, 240, 266, 236, 266, -112],
}
export const mixPose = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
export const armPath = (p) => `M${p[0]},${p[1]} C${p[2]},${p[3]} ${p[4]},${p[5]} ${p[6]},${p[7]}`
export const handTransform = (p) => `translate(${p[8]} ${p[9]}) rotate(${p[10]})`
