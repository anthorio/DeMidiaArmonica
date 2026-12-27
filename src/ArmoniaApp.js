import { MidiParser } from './MidiParser.js';
import { ProjectModel } from './ProjectModel.js';
import { MusicNotation } from './MusicNotation.js';
import { HarmonicaPlayer } from './HarmonicaPlayer.js';
import { TimelineEditor } from './TimelineEditor.js';
import { NotationView } from './NotationView.js';

export class ArmoniaApp {
  constructor() {
    this.model = new ProjectModel();
    this.player = new HarmonicaPlayer(this.model, message => this.toast(message), tick => this.notation?.updatePlayback(tick));
    this.timeline = new TimelineEditor(this.model, {
      onPreview: note => this.player.preview(note),
      onPlayLane: laneKey => this.player.play({
        speed: Number(document.getElementById('playbackSpeed').value),
        startMeasure: Number(document.getElementById('startMeasure').value),
        laneKey
      }),
      onChange: () => this.player.stop(),
      onToast: message => this.toast(message)
    });
    this.notation = new NotationView(this.model, {
      onPreview: note => this.player.preview(note),
      onPlay: options => this.player.play(options),
      onStop: () => { this.player.stop(); this.notation.stopPlaybackVisual(); },
      onVolume: value => this.player.setVolume(value),
      onToast: message => this.toast(message)
    });
    this.toastTimer = null;
    this.bind();
  }

  bind() {
    const input = document.getElementById('midiInput');
    const dropZone = document.getElementById('dropZone');
    input.addEventListener('change', event => this.handleFile(event.target.files[0]));
    dropZone.addEventListener('dragover', event => { event.preventDefault(); dropZone.classList.add('dragover'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', event => { event.preventDefault(); dropZone.classList.remove('dragover'); this.handleFile(event.dataTransfer.files[0]); });
    document.getElementById('demoButton').addEventListener('click', () => this.loadDemo());
    document.getElementById('newFileButton').addEventListener('click', () => { input.value = ''; input.click(); });
    document.getElementById('undoButton').addEventListener('click', () => this.undo());
    document.getElementById('playButton').addEventListener('click', () => this.player.play({
      speed: Number(document.getElementById('playbackSpeed').value),
      startMeasure: Number(document.getElementById('startMeasure').value)
    }));
    document.getElementById('stopButton').addEventListener('click', () => this.player.stop());
    document.getElementById('volumeControl').addEventListener('input', event => this.player.setVolume(Number(event.target.value) / 100));
    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); this.undo(); }
    });
  }

  async handleFile(file) {
    if (!file) return;
    if (!/\.(mid|midi)$/i.test(file.name)) return this.toast('Selecciona un archivo .mid o .midi.');
    const dropZone = document.getElementById('dropZone');
    try {
      dropZone.classList.add('dragover');
      this.loadProject(MidiParser.parse(await file.arrayBuffer()), file.name);
      this.toast('MIDI cargado correctamente.');
    } catch (error) {
      console.error(error);
      this.toast(error.message || 'No se pudo leer el archivo MIDI.');
    } finally { dropZone.classList.remove('dragover'); }
  }

  loadProject(parsed, fileName) {
    this.player.stop();
    this.model.load(parsed, fileName);
    document.getElementById('welcome').classList.add('hidden');
    document.getElementById('workspace').classList.remove('hidden');
    this.notation.hide();
    document.getElementById('noteInspector').classList.add('hidden');
    document.getElementById('fileName').textContent = fileName;
    const [numerator, denominator] = this.model.timeSignature.split('/').map(Number);
    const beatsPerMeasure = numerator * 4 / denominator;
    const startMeasure = document.getElementById('startMeasure');
    startMeasure.max = Math.max(1, Math.ceil(this.model.durationTicks / this.model.ppq / beatsPerMeasure));
    startMeasure.value = 1;
    const seconds = this.model.durationTicks / this.model.ppq / this.model.bpm * 60;
    document.getElementById('fileMeta').textContent = `${this.model.lanes.length} pistas/canales · ${this.model.notes.length} notas · ${MusicNotation.formatTime(seconds)} · ${this.model.timeSignature} · ${Math.round(this.model.bpm)} BPM`;
    this.timeline.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  loadDemo() {
    const ppq = 480;
    const notes = [
      [0,60,0,.9],[0,64,1,.9],[0,67,2,.9],[0,72,3,.9],
      [1,67,.5,1.1],[1,69,2,.8],[1,71,3.5,.5],[2,55,0,2],[2,57,4,2]
    ].map((item, index) => ({ id:`demo-${index + 1}`, track:index < 4 ? 0 : index < 7 ? 1 : 2, channel:item[0], pitch:item[1], start:item[2] * ppq, duration:item[3] * ppq, velocity:90 }));
    this.loadProject({ notes, ppq, tempos:[{tick:0,bpm:112}], timeSignatures:[{tick:0,numerator:4,denominator:4}], names:[], trackCount:3, format:1 }, 'demostracion.mid');
  }

  undo() {
    this.player.stop();
    if (!this.model.undo()) return;
    this.notation.hide();
    document.getElementById('noteInspector').classList.add('hidden');
    this.timeline.render();
    this.toast('Cambio deshecho.');
  }

  toast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }
}
