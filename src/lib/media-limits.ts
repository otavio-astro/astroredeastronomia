export const MAX_VIDEO_SECONDS = 60;
export const MAX_VIDEO_BYTES = 10 * 1024 * 1024;

export const MAX_DM_VIDEO_SECONDS = 30;
export const MAX_DM_PHOTOS = 5;

export function validVideoDuration(seconds: number, max = MAX_VIDEO_SECONDS) {
  return Number.isFinite(seconds) && seconds > 0 && seconds <= max;
}