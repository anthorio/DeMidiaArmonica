import { MidiParser } from './MidiParser.js';
import { ProjectModel } from './ProjectModel.js';
import { MusicNotation } from './MusicNotation.js';
import { HarmonicaPlayer } from './HarmonicaPlayer.js';
import { NotationView } from './NotationView.js?v=19';

export class ArmoniaApp {
  constructor() {
    this.model = new ProjectModel();
    this.player = new HarmonicaPlayer(this.model, message => this.toast(message), tick => this.notation?.updatePlayback(tick));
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
    document.getElementById('newFileButton')?.addEventListener('click', () => { input.value = ''; input.click(); });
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
    this.notation.resetProject();
    document.getElementById('welcome').classList.add('hidden');
    document.getElementById('workspace').classList.remove('hidden');
    this.notation.hide();
    document.getElementById('fileName').textContent = fileName;
    const seconds = this.model.durationTicks / this.model.ppq / this.model.bpm * 60;
    document.getElementById('fileMeta').textContent = `${this.model.lanes.length} pistas/canales · ${this.model.notes.length} notas · ${MusicNotation.formatTime(seconds)} · ${this.model.timeSignature} · ${Math.round(this.model.bpm)} BPM`;
    this.notation.render(true);
  }

  toast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }
}
