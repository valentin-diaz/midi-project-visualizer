/**
 * Knows the current position of a work. It derives the position from the system
 * clock instead of adding up frames, so slow frames never delay the music.
 */
export class PlaybackClock {
  readonly durationSeconds: number;
  readonly #getNowMilliseconds: () => number;
  /** The position when playback last started, or where it is paused. */
  #anchorPositionSeconds = 0;
  /** When playback last started, or null while paused. */
  #startedAtMilliseconds: number | null = null;

  constructor(durationSeconds: number, getNowMilliseconds = () => performance.now()) {
    this.durationSeconds = durationSeconds;
    this.#getNowMilliseconds = getNowMilliseconds;
  }

  getPositionSeconds(): number {
    if (this.#startedAtMilliseconds === null) {
      return this.#anchorPositionSeconds;
    }
    const elapsedSeconds = (this.#getNowMilliseconds() - this.#startedAtMilliseconds) / 1000;
    return this.#limitToWork(this.#anchorPositionSeconds + elapsedSeconds);
  }

  isPlaying(): boolean {
    return this.#startedAtMilliseconds !== null && this.getPositionSeconds() < this.durationSeconds;
  }

  /** Continues from the current position, or from the start when the work has ended. */
  play() {
    if (this.isPlaying()) {
      return;
    }
    const positionSeconds = this.getPositionSeconds();
    this.#anchorPositionSeconds = positionSeconds < this.durationSeconds ? positionSeconds : 0;
    this.#startedAtMilliseconds = this.#getNowMilliseconds();
  }

  pause() {
    this.#anchorPositionSeconds = this.getPositionSeconds();
    this.#startedAtMilliseconds = null;
  }

  /** Jumps to a position and keeps playing or paused, as it was. */
  seekTo(positionSeconds: number) {
    const wasPlaying = this.isPlaying();
    this.#anchorPositionSeconds = this.#limitToWork(positionSeconds);
    this.#startedAtMilliseconds = wasPlaying ? this.#getNowMilliseconds() : null;
  }

  #limitToWork(positionSeconds: number): number {
    return Math.min(Math.max(positionSeconds, 0), this.durationSeconds);
  }
}
