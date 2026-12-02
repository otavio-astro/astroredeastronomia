export const MAX_VIDEO_SECONDS = 60;
export const MAX_VIDEO_BYTES = 10 * 1024 * 1024;

export function validVideoDuration(seconds: number) {
  return Number.isFinite(seconds) && seconds > 0 && seconds <= MAX_VIDEO_SECONDS;
}