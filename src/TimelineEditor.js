import { MusicNotation } from './MusicNotation.js';

export class TimelineEditor {
  static minimumLaneHeight = 72;
  static noteRowHeight = 27;
  static colors = ['#4f7560','#c65b3d','#667aa3','#9c724c','#7f6399','#b08d3b','#4d8b8c','#9d596d','#596b7d','#9a6c47','#758b4d','#a35e56','#5f7770','#756f9d','#8d7c45','#8b586e'];

  constructor(model, { onPreview, onPlayLane, onChange, onToast }) {
    this.model = model;
    this.onPreview = onPreview;
    this.onPlayLane = onPlayLane;
    this.onChange = onChange;
    this.onToast = onToast;
    this.drag = null;
    this.suppressNextClick = false;
    this.laneLayouts = new Map();
    this.elements = this.collectElements();
    this.bind();
  }

  collectElements() {
    const ids = ['ruler','timeline','channelList','zoomLabel','statusTitle','statusDetail','conflictButton','convertButton','undoButton','noteInspector','noteStart','noteDuration','notePitch','selectionSummary','snapToggle','timelineScroll','rulerScroll'];
    return Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  }

  bind() {
    document.getElementById('conflictButton').addEventListener('click', () => this.focusFirstConflict());
    document.getElementById('zoomIn').addEventListener('click', () => { this.model.zoom = Math.min(3, this.model.zoom + .25); this.render(); });
    document.getElementById('zoomOut').addEventListener('click', () => { this.model.zoom = Math.max(.5, this.model.zoom - .25); this.render(); });
    this.elements.timelineScroll.addEventListener('scroll', () => { this.elements.rulerScroll.scrollLeft = this.elements.timelineScroll.scrollLeft; });
    this.elements.rulerScroll.addEventListener('scroll', () => { this.elements.timelineScroll.scrollLeft = this.elements.rulerScroll.scrollLeft; });
    this.elements.noteStart.addEventListener('change', event => this.updateSelected('start', Number(event.target.value)));
    this.elements.noteDuration.addEventListener('change', event => this.updateSelected('duration', Number(event.target.value)));
    this.elements.notePitch.addEventListener('change', event => this.updateSelected('pitch', Number(event.target.value)));
    document.getElementById('closeInspector').addEventListener('click', () => { this.model.selectedId = null; this.elements.noteInspector.classList.add('hidden'); this.render(); });
    document.getElementById('deleteNote').addEventListener('click', () => {
      this.onChange();
      if (this.model.deleteSelected()) {
        this.elements.noteInspector.classList.add('hidden');
        document.getElementById('notationPanel').classList.add('hidden');
        this.render();
      }
    });
  }

  render() {
    this.model.refreshDuration();
    const width = Math.max(900, (this.model.durationTicks / this.model.ppq) * 70 * this.model.zoom);
    this.elements.ruler.style.width = `${width}px`;
    this.elements.timeline.style.width = `${width}px`;
    this.calculateLaneLayouts();
    this.elements.timeline.style.height = `${[...this.laneLayouts.values()].reduce((sum, layout) => sum + layout.height, 0)}px`;
    this.elements.zoomLabel.textContent = `${Math.round(this.model.zoom * 100)}%`;
    this.elements.undoButton.classList.toggle('hidden', this.model.history.length === 0);
    this.renderRuler(width);
    this.renderChannels();
    this.renderNotes(width);
    this.renderStatus();
  }

  renderRuler(width) {
    this.elements.ruler.innerHTML = '';
    const majorStep = this.measureTicks();
    for (let tick = 0; tick <= this.model.durationTicks; tick += this.model.ppq / 2) {
      const element = document.createElement('span'), major = tick % majorStep === 0;
      element.className = `ruler-tick${major ? '' : ' minor'}`;
      element.style.left = `${tick / this.model.durationTicks * width}px`;
      if (major) element.textContent = `Compás ${Math.floor(tick / majorStep) + 1}`;
      this.elements.ruler.appendChild(element);
    }
  }

  measureTicks() {
    const [numerator, denominator] = this.model.timeSignature.split('/').map(Number);
    return numerator * 4 / denominator * this.model.ppq;
  }

  calculateLaneLayouts() {
    this.laneLayouts.clear();
    for (const laneKey of this.model.lanes) {
      const notes = [...this.model.notes.filter(note => note.lane === laneKey)].sort((a, b) => a.start - b.start || a.duration - b.duration);
      const rowEnds = [];
      const noteRows = new Map();
      for (const note of notes) {
        let row = rowEnds.findIndex(end => note.start >= end - .5);
        if (row < 0) row = rowEnds.length;
        rowEnds[row] = note.start + note.duration;
        noteRows.set(note.id, row);
      }
      const height = Math.max(TimelineEditor.minimumLaneHeight, rowEnds.length * TimelineEditor.noteRowHeight + 18);
      this.laneLayouts.set(laneKey, { height, noteRows });
    }
  }

  renderChannels() {
    this.elements.channelList.innerHTML = '';
    for (const laneKey of this.model.lanes) {
      const channel = Number(laneKey.split(':')[1]), count = this.model.notes.filter(note => note.lane === laneKey).length;
      const item = document.createElement('div');
      item.className = 'channel-label';
      item.style.height = `${this.laneLayouts.get(laneKey).height}px`;
      item.innerHTML = `<div class="channel-row"><div class="channel-title"><i class="channel-dot" style="background:${TimelineEditor.colors[channel]}"></i><span>${MusicNotation.channelName(laneKey)}</span></div><div class="lane-actions"><button class="play-lane" type="button" data-lane="${laneKey}" aria-label="Reproducir ${MusicNotation.channelName(laneKey)}" title="Reproducir solo esta pista">▶</button><button class="delete-lane" type="button" data-lane="${laneKey}" aria-label="Eliminar ${MusicNotation.channelName(laneKey)}" title="Eliminar pista">×</button></div></div><small>${count} ${count === 1 ? 'nota' : 'notas'}</small>`;
      item.querySelector('.play-lane').addEventListener('click', () => this.onPlayLane(laneKey));
      item.querySelector('.delete-lane').addEventListener('click', () => this.deleteLane(laneKey));
      this.elements.channelList.appendChild(item);
    }
  }

  renderNotes(width) {
    this.elements.timeline.innerHTML = '';
    const conflicts = this.model.conflicts(), majorStep = this.measureTicks();
    for (let tick = 0; tick <= this.model.durationTicks; tick += this.model.ppq / 2) {
      const line = document.createElement('i');
      line.className = `gridline${tick % majorStep === 0 ? ' major' : ''}`;
      line.style.left = `${tick / this.model.durationTicks * width}px`;
      this.elements.timeline.appendChild(line);
    }
    this.model.lanes.forEach(laneKey => {
      const lane = document.createElement('div'), notes = this.model.notes.filter(note => note.lane === laneKey);
      lane.className = 'channel-lane';
      lane.dataset.channel = laneKey;
      lane.style.height = `${this.laneLayouts.get(laneKey).height}px`;
      notes.forEach(note => this.renderNote(lane, note, width, conflicts));
      this.elements.timeline.appendChild(lane);
    });
  }

  renderNote(lane, note, width, conflicts) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `note-block${conflicts.has(note.id) ? ' conflicting' : ''}${this.model.selectedId === note.id ? ' selected' : ''}`;
    element.dataset.id = note.id;
    element.style.left = `${note.start / this.model.durationTicks * width}px`;
    element.style.width = `${Math.max(18, note.duration / this.model.durationTicks * width)}px`;
    const row = this.laneLayouts.get(note.lane).noteRows.get(note.id) || 0;
    element.style.top = `${9 + row * TimelineEditor.noteRowHeight}px`;
    element.style.background = TimelineEditor.colors[note.channel];
    element.title = `${MusicNotation.noteName(note.pitch)} · inicio ${MusicNotation.formatBeat(note.start, this.model.ppq)} · duración ${MusicNotation.formatBeat(note.duration, this.model.ppq)}`;
    element.innerHTML = `<span>${MusicNotation.noteName(note.pitch)}</span><span class="resize-handle" aria-label="Cambiar duración"></span>`;
    element.addEventListener('pointerdown', event => this.startDrag(event));
    element.addEventListener('click', event => {
      if (event.detail === 0) {
        this.selectNote(note.id);
        this.onPreview(note);
      }
    });
    element.addEventListener('contextmenu', event => {
      event.preventDefault();
      this.deleteNote(note.id);
    });
    lane.appendChild(element);
  }

  renderStatus() {
    const conflicts = this.model.conflicts();
    document.querySelector('.status-strip').classList.toggle('conflict', conflicts.size > 0);
    this.elements.conflictButton.disabled = conflicts.size === 0;
    this.elements.conflictButton.textContent = conflicts.size ? 'Ir al primer solape' : 'Sin solapes';
    this.elements.convertButton.disabled = this.model.notes.length === 0;
    document.getElementById('playButton').disabled = this.model.notes.length === 0;
    this.elements.statusTitle.textContent = conflicts.size ? `${conflicts.size} notas participan en solapes` : 'Melodía lista: no hay notas superpuestas';
    this.elements.statusDetail.textContent = conflicts.size ? 'Usa el botón para localizar el primer solape y corrígelo manualmente.' : 'Todos los canales forman una única secuencia temporal.';
  }

  startDrag(event) {
    if (event.button !== 0) return;
    const note = this.model.notes.find(item => item.id === event.currentTarget.dataset.id);
    if (!note) return;
    event.preventDefault();
    this.selectNote(note.id, false);
    this.onChange();
    const target = event.currentTarget;
    target.classList.add('selected');
    target.setPointerCapture(event.pointerId);
    this.drag = { note, target, startX: event.clientX, startY: event.clientY, originalStart: note.start, originalDuration: note.duration, originalLane: note.lane, targetLane: note.lane, resize: event.target.classList.contains('resize-handle'), committed: false };
    target.addEventListener('pointermove', event => this.dragNote(event));
    target.addEventListener('pointerup', () => this.endDrag(), { once: true });
    target.addEventListener('pointercancel', () => this.endDrag(), { once: true });
  }

  dragNote(event) {
    if (!this.drag) return;
    const width = this.elements.timeline.getBoundingClientRect().width;
    const pixelDelta = event.clientX - this.drag.startX;
    const verticalDelta = event.clientY - this.drag.startY;
    if (Math.abs(pixelDelta) < 3 && Math.abs(verticalDelta) < 3) return;
    if (!this.drag.committed) {
      this.model.saveHistory();
      this.drag.committed = true;
    }
    const delta = pixelDelta / width * this.model.durationTicks;
    if (this.drag.resize) {
      this.drag.note.duration = Math.max(this.model.ppq / 16, this.model.snapTicks(this.drag.originalDuration + delta, this.elements.snapToggle.checked));
      this.drag.target.style.width = `${Math.max(18, this.drag.note.duration / this.model.durationTicks * width)}px`;
    } else {
      this.drag.note.start = Math.max(0, this.model.snapTicks(this.drag.originalStart + delta, this.elements.snapToggle.checked));
      this.drag.target.style.left = `${this.drag.note.start / this.model.durationTicks * width}px`;
      const targetLane = document.elementsFromPoint(event.clientX, event.clientY).find(element => element.classList?.contains('channel-lane'));
      if (targetLane) this.drag.targetLane = targetLane.dataset.channel;
      this.drag.target.style.transform = `translateY(${verticalDelta}px)`;
      this.drag.target.classList.toggle('moving-lane', this.drag.targetLane !== this.drag.originalLane);
    }
    this.fillInspector(this.drag.note);
    this.renderStatus();
  }

  endDrag() {
    if (this.drag?.committed && this.drag.targetLane !== this.drag.originalLane) {
      const [track, channel] = this.drag.targetLane.split(':').map(Number);
      this.drag.note.lane = this.drag.targetLane;
      this.drag.note.track = track;
      this.drag.note.channel = channel;
    }
    const didMove = this.drag?.committed;
    const clickedNote = this.drag?.note;
    this.drag = null;
    document.getElementById('notationPanel').classList.add('hidden');
    if (didMove) {
      this.render();
      this.onToast('Nota movida. Usa Ctrl+Z para deshacer.');
    } else if (clickedNote) {
      this.selectNote(clickedNote.id, false);
      this.onPreview(clickedNote);
    }
  }

  deleteNote(id) {
    this.onChange();
    if (!this.model.deleteNote(id)) return;
    this.elements.noteInspector.classList.add('hidden');
    document.getElementById('notationPanel').classList.add('hidden');
    this.render();
    this.onToast('Nota eliminada. Usa Ctrl+Z para restaurarla.');
  }

  deleteLane(laneKey) {
    this.onChange();
    const laneLabel = MusicNotation.channelName(laneKey);
    if (!this.model.deleteLane(laneKey)) return;
    this.elements.noteInspector.classList.add('hidden');
    document.getElementById('notationPanel').classList.add('hidden');
    this.render();
    this.onToast(`${laneLabel} eliminada. Usa Ctrl+Z para restaurarla.`);
  }

  selectNote(id, shouldRender = true) {
    this.model.selectedId = id;
    const note = this.model.selectedNote();
    if (!note) return;
    this.elements.noteInspector.classList.remove('hidden');
    this.fillInspector(note);
    if (shouldRender) this.render();
  }

  fillInspector(note) {
    this.elements.noteStart.value = MusicNotation.formatBeat(note.start, this.model.ppq, true);
    this.elements.noteDuration.value = MusicNotation.formatBeat(note.duration, this.model.ppq, true);
    this.elements.notePitch.innerHTML = '';
    for (let pitch = 0; pitch <= 127; pitch++) {
      const option = document.createElement('option');
      option.value = pitch;
      option.textContent = `${MusicNotation.noteName(pitch)} (${pitch})`;
      option.selected = pitch === note.pitch;
      this.elements.notePitch.appendChild(option);
    }
    this.elements.selectionSummary.textContent = `${MusicNotation.noteName(note.pitch)} en ${MusicNotation.channelName(null, note)} · inicio ${MusicNotation.formatBeat(note.start, this.model.ppq)} tiempos · duración ${MusicNotation.formatBeat(note.duration, this.model.ppq)} tiempos`;
  }

  updateSelected(field, value) {
    this.onChange();
    if (this.model.updateSelected(field, value, this.elements.snapToggle.checked)) {
      document.getElementById('notationPanel').classList.add('hidden');
      this.selectNote(this.model.selectedId);
    }
  }

  focusFirstConflict() {
    const conflicts = this.model.conflicts();
    if (!conflicts.size) return;
    const note = this.model.sortedNotes().find(item => conflicts.has(item.id));
    if (!note) return;
    const block = this.elements.timeline.querySelector(`[data-id="${note.id}"]`);
    if (!block) return;
    this.selectNote(note.id, false);
    const left = block.offsetLeft - this.elements.timelineScroll.clientWidth / 2 + block.offsetWidth / 2;
    const top = block.offsetTop - this.elements.timelineScroll.clientHeight / 2;
    this.elements.timelineScroll.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: 'smooth' });
    block.focus({ preventScroll: true });
    this.onToast(`Primer solape: ${MusicNotation.noteName(note.pitch)}, tiempo ${MusicNotation.formatBeat(note.start, this.model.ppq)}.`);
  }
}
