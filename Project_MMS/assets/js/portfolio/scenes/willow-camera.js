// A level sight line keeps the central willow and both plinths upright.
// Shift the lens down the frame instead of tilting the camera up.
export const cameraZ = 9.6;
export const verticalFov = 34;
export const frameHeight = 2 * Math.tan(verticalFov * Math.PI / 360);
export const panRange = .89;
export const liftRange = .28;

export function eyeLevel(aspect) {
  // In portrait the willow scales down and its roots are closer to the
  // centre. Raise the camera with the ground to keep the foreground in view.
  return -Math.min(1.17, Math.max(0, (aspect - .32) * 1.36));
}

export function horizon(level) {
  return .5 - level / (cameraZ * frameHeight);
}

export function frameWillow(camera) {
  const width = camera.aspect;
  const level = eyeLevel(width);
  camera.setViewOffset(width, 1, 0, .5 - horizon(level), width, 1);
  return level;
}
