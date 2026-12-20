export class PcmVoiceQueue {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private aborted = false;
  private volume = 1;
  private playbackRate = 1;
  private pendingTailByte: number | null = null;
  private onFinishListeners: Array<() => void> = [];

  private ensureContext(): AudioContext {
    if (typeof window === 'undefined') {
      throw new Error('AudioContext is only available in the browser.');
    }
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      this.audioCtx = new Ctx();
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.volume;
      this.gainNode.connect(this.audioCtx.destination);
      this.nextStartTime = this.audioCtx.currentTime;
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  public unlock() {
    this.aborted = false;
    try {
      this.ensureContext();
    } catch {
      // Ignore if autoplay restriction defers until next gesture
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setValueAtTime(this.volume, this.audioCtx.currentTime);
    }
  }

  public setPlaybackRate(rate: number) {
    this.playbackRate = Math.max(0.75, Math.min(1.4, rate));
  }

  public resetForNewTurn() {
    this.stopAll();
    this.aborted = false;
    this.pendingTailByte = null;
  }

  public enqueuePcmBase64(base64Chunk: string) {
    if (this.aborted || !base64Chunk) return;
    const ctx = this.ensureContext();
    if (!this.gainNode) return;

    let binary = '';
    try {
      binary = atob(base64Chunk);
    } catch {
      return;
    }
    const byteLen = binary.length;
    if (byteLen === 0) return;

    // Handle odd-byte chunk boundaries gracefully for 16-bit LE PCM
    const totalBytes = (this.pendingTailByte !== null ? 1 : 0) + byteLen;
    const rawBytes = new Uint8Array(totalBytes);
    let offset = 0;
    if (this.pendingTailByte !== null) {
      rawBytes[0] = this.pendingTailByte;
      offset = 1;
      this.pendingTailByte = null;
    }
    for (let i = 0; i < byteLen; i++) {
      rawBytes[offset + i] = binary.charCodeAt(i);
    }

    const usableBytes = rawBytes.length - (rawBytes.length % 2);
    if (rawBytes.length % 2 === 1) {
      this.pendingTailByte = rawBytes[rawBytes.length - 1];
    }
    if (usableBytes < 2) return;

    const sampleCount = usableBytes / 2;
    const float32 = new Float32Array(sampleCount);
    const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, usableBytes);
    for (let i = 0; i < sampleCount; i++) {
      float32[i] = view.getInt16(i * 2, true) / 32768;
    }

    // Gemini TTS streaming output is 24kHz mono 16-bit little-endian PCM
    const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value = this.playbackRate;
    source.connect(this.gainNode);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.015, this.nextStartTime);
    const duration = audioBuffer.duration / this.playbackRate;
    this.nextStartTime = startAt + duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && !this.aborted) {
        const listeners = [...this.onFinishListeners];
        this.onFinishListeners = [];
        listeners.forEach((fn) => fn());
      }
    };
    source.start(startAt);
  }

  public async waitUntilDrained(): Promise<void> {
    if (this.aborted || this.activeSources.size === 0) return;
    await new Promise<void>((resolve) => {
      this.onFinishListeners.push(resolve);
    });
  }

  public isPlaying(): boolean {
    return this.activeSources.size > 0;
  }

  public stopAll() {
    this.aborted = true;
    this.pendingTailByte = null;
    for (const source of this.activeSources) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeSources.clear();
    if (this.audioCtx) {
      this.nextStartTime = this.audioCtx.currentTime;
    }
    const listeners = [...this.onFinishListeners];
    this.onFinishListeners = [];
    listeners.forEach((fn) => fn());
  }

  public dispose() {
    this.stopAll();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
    this.gainNode = null;
  }
}

export function splitCompletedSentences(buffer: string): {
  sentences: string[];
  remainder: string;
} {
  const sentences: string[] = [];
  let remaining = buffer;

  // Split cleanly on sentence terminators followed by space/newline, keeping natural phrase length
  const pattern = /^([\s\S]{14,}?[.!?](?:["'\])]*))(?:\s+|$)/;
  while (true) {
    const match = pattern.exec(remaining);
    if (!match) break;
    const sentence = match[1].trim();
    if (sentence) sentences.push(sentence);
    remaining = remaining.slice(match[0].length);
  }

  return {sentences, remainder: remaining};
}
