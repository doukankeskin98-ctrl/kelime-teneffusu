/** Shared UTF-8 envelope for the full legacy catalogue, daily history and dated keepsakes. */
export const PROGRESS_MAX_BYTES=256_000;
export const PROGRESS_REQUEST_MAX_BYTES=PROGRESS_MAX_BYTES+1024;
/** Saved boards per player. The byte limit above is the real bound; this only stops absurd input.
 * It was 1024 and the fullest player already reached 931 boards at 732 chapters; 872 chapters add 140. */
export const PROGRESS_MAX_BOARDS=4096;
