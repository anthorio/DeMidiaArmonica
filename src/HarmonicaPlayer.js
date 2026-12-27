import { MusicNotation } from './MusicNotation.js';

export class HarmonicaPlayer {
  constructor(model, onError, onTick) {
    this.model = model;
    this.onError = onError;
    this.onTick = onTick;
    this.context = null;
    this.masterGain = null;
    this.outputCompressor = null;
    this.harmonicaWave = null;
    this.nodes = [];
    this.timer = null;
    this.startTime = 0;
    this.playing = false;
    this.playbackQueue = [];
    this.queueIndex = 0;
    this.playbackStartTick = 0;
    this.playbackSecondsPerTick = 0;
  }

  async getContext() {
    if (!this.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('Este navegador no admite reproducción de audio.');
      this.context = new AudioContextClass();
      this.masterGain = this.context.createGain();
      this.outputCompressor = this.context.createDynamicsCompressor();
      this.outputCompressor.threshold.value = -18;
      this.outputCompressor.knee.value = 20;
      this.outputCompressor.ratio.value = 8;
      this.outputCompressor.attack.value = .003;
      this.outputCompressor.release.value = .18;
      this.masterGain.gain.value = Number(document.getElementById('volumeControl')?.value ?? 80) / 100;
      this.masterGain.connect(this.outputCompressor).connect(this.context.destination);
      this.harmonicaWave = this.context.createPeriodicWave(
        new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]),
        new Float32Array([0, 1, .62, .34, .22, .13, .08, .04])
      );
    }
    if (this.context.state === 'suspended' || this.context.state === 'interrupted') await this.context.resume();
    return this.context;
  }

  schedule(pitch, when, duration, velocity = 90, simultaneousNotes = 1) {
    const context = this.context;
    const safePitch = Math.max(0, Math.min(127, Number(pitch) || 60));
    const frequency = 440 * Math.pow(2, (safePitch - 69) / 12), length = Math.max(.12, duration);
    const gain = context.createGain(), filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(900, Math.min(5200, frequency * 6)), when);
    filter.Q.setValueAtTime(.75, when);
    const attack = .24 * (.55 + velocity / 160) / Math.sqrt(Math.max(1, simultaneousNotes));
    gain.gain.setValueAtTime(.0001, when);
    gain.gain.exponentialRampToValueAtTime(attack, when + .018);
    gain.gain.setValueAtTime(attack * .82, when + Math.min(.14, length * .35));
    gain.gain.exponentialRampToValueAtTime(.0001, when + length);
    filter.connect(gain).connect(this.masterGain);

    const oscillator = context.createOscillator();
    oscillator.setPeriodicWave(this.harmonicaWave);
    oscillator.frequency.setValueAtTime(frequency, when);
    oscillator.connect(filter);
    oscillator.start(when);
    oscillator.stop(when + length + .04);
    setTimeout(() => { filter.disconnect(); gain.disconnect(); }, Math.max(0, (when + length - context.currentTime + .2) * 1000));
    return [oscillator];
  }

  async preview(note) {
    if (this.playing) return;
    try {
      await this.getContext();
      const duration = Math.max(.25, Math.min(.75, note.duration / this.model.ppq * 60 / this.model.bpm));
      this.schedule(note.pitch, this.context.currentTime + .005, duration, note.velocity);
    } catch (error) { this.reportError(error, 'El navegador no pudo iniciar el audio.'); }
  }

  async play({ speed, startMeasure, laneKey = null }) {
    if (this.playing || !this.model.notes.length) return;
    try {
      await this.getContext();
      this.stop();
      const [numerator, denominator] = this.model.timeSignature.split('/').map(Number);
      const quarterNotesPerMeasure = numerator * 4 / denominator;
      const startTick = Math.max(0, Math.min(this.model.durationTicks, (Math.max(1, startMeasure) - 1) * quarterNotesPerMeasure * this.model.ppq));
      this.playbackQueue = this.model.notes
        .filter(note => (!laneKey || note.lane === laneKey) && note.start + note.duration > startTick)
        .sort((a, b) => a.start - b.start || a.pitch - b.pitch);
      if (!this.playbackQueue.length) throw new Error('No hay notas desde ese compás.');
      this.queueIndex = 0;
      this.playbackStartTick = startTick;
      this.playbackSecondsPerTick = 60 / this.model.bpm / this.model.ppq / Math.max(.25, speed);
      const maxEnd = Math.max(...this.playbackQueue.map(note => note.start + note.duration));
      this.playing = true;
      this.startTime = this.context.currentTime + .06;
      this.scheduleAhead();
      const playhead = document.createElement('i');
      playhead.className = 'playhead';
      document.getElementById('timeline').appendChild(playhead);
      document.getElementById('playButton').disabled = true;
      document.getElementById('playButton').classList.add('active');
      document.getElementById('stopButton').disabled = false;
      document.getElementById('resultPlayButton').disabled = true;
      document.getElementById('resultStopButton').disabled = false;
      const update = () => {
        if (!this.playing) return;
        this.scheduleAhead();
        const elapsedTicks = Math.max(0, this.context.currentTime - this.startTime) / this.playbackSecondsPerTick;
        this.onTick?.(startTick + elapsedTicks);
        const playheadLeft = Math.min(100, (startTick + elapsedTicks) / this.model.durationTicks * 100);
        playhead.style.left = `${playheadLeft}%`;
        const timelineScroll = document.getElementById('timelineScroll');
        const rulerScroll = document.getElementById('rulerScroll');
        const targetX = playheadLeft / 100 * document.getElementById('timeline').scrollWidth;
        const viewportStart = timelineScroll.scrollLeft + timelineScroll.clientWidth * .08;
        const viewportEnd = timelineScroll.scrollLeft + timelineScroll.clientWidth * .85;
        if (targetX < viewportStart || targetX > viewportEnd) {
          timelineScroll.scrollLeft = Math.max(0, targetX - timelineScroll.clientWidth * .25);
          rulerScroll.scrollLeft = timelineScroll.scrollLeft;
        }
        const currentTime = MusicNotation.formatTime(Math.max(0, this.context.currentTime - this.startTime));
        document.getElementById('playTime').textContent = currentTime;
        document.getElementById('resultPlayTime').textContent = currentTime;
        if (elapsedTicks >= maxEnd - startTick) this.stop();
      };
      update();
      this.timer = setInterval(update, 40);
    } catch (error) { this.reportError(error, 'No se pudo iniciar la reproducción.'); this.stop(); }
  }

  scheduleAhead() {
    if (!this.playing) return;
    const elapsedSeconds = Math.max(0, this.context.currentTime - this.startTime);
    const horizonTick = this.playbackStartTick + (elapsedSeconds + .22) / this.playbackSecondsPerTick;
    let scheduled = 0;
    while (this.queueIndex < this.playbackQueue.length && scheduled < 80) {
      const note = this.playbackQueue[this.queueIndex];
      const audibleStartTick = Math.max(this.playbackStartTick, note.start);
      if (audibleStartTick > horizonTick) break;
      this.queueIndex++;
      scheduled++;
      const startTime = this.startTime + (audibleStartTick - this.playbackStartTick) * this.playbackSecondsPerTick;
      const when = Math.max(this.context.currentTime + .005, startTime);
      const duration = Math.max(.04, (note.start + note.duration - Math.max(audibleStartTick, this.playbackStartTick + elapsedSeconds / this.playbackSecondsPerTick)) * this.playbackSecondsPerTick);
      const newNodes = this.schedule(note.pitch, when, duration, note.velocity, 1);
      this.nodes.push(...newNodes);
      if (this.nodes.length > 120) this.nodes = this.nodes.filter(node => node.context?.state === 'running');
    }
  }

  setVolume(value) {
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(value, this.context.currentTime, .02);
  }

  stop() {
    this.playing = false;
    this.onTick?.(-1);
    clearInterval(this.timer);
    this.timer = null;
    this.nodes.forEach(node => { try { node.stop(); } catch (_) {} });
    this.nodes = [];
    this.playbackQueue = [];
    this.queueIndex = 0;
    document.querySelector('.playhead')?.remove();
    const playButton = document.getElementById('playButton');
    if (playButton) { playButton.disabled = false; playButton.classList.remove('active'); }
    const stopButton = document.getElementById('stopButton');
    if (stopButton) stopButton.disabled = true;
    const playTime = document.getElementById('playTime');
    if (playTime) playTime.textContent = '0:00';
    const resultPlayButton = document.getElementById('resultPlayButton');
    if (resultPlayButton) { resultPlayButton.disabled = false; resultPlayButton.classList.remove('active'); }
    const resultStopButton = document.getElementById('resultStopButton');
    if (resultStopButton) resultStopButton.disabled = true;
    const resultPlayTime = document.getElementById('resultPlayTime');
    if (resultPlayTime) resultPlayTime.textContent = '0:00';
  }

  reportError(error, fallback) {
    console.warn(fallback, error);
    this.onError?.(error.message || fallback);
  }
}
