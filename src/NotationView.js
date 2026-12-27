import { MusicNotation } from './MusicNotation.js';

export class NotationView {
  constructor(model, { onPreview, onPlay, onStop, onVolume, onToast }) {
    this.model = model;
    this.onPreview = onPreview;
    this.onPlay = onPlay;
    this.onStop = onStop;
    this.onVolume = onVolume;
    this.onToast = onToast;
    this.selectedLane = null;
    this.showBarlines = false;
    document.getElementById('copyNotation').addEventListener('click', () => this.copyEuropean());
    document.getElementById('copyHarmonica').addEventListener('click', () => this.copyHarmonica());
    document.getElementById('toggleBarlines').addEventListener('click', () => this.toggleBarlines());
    document.getElementById('measuresPerLine').addEventListener('change', () => this.applyMeasureLayout());
    document.getElementById('skipInitialMeasures').addEventListener('change', () => this.applySkippedMeasures());
    document.getElementById('skipInitialMeasures').addEventListener('input', () => this.applySkippedMeasures());
    document.getElementById('showEmptyMeasures').addEventListener('change', () => this.applySkippedMeasures());
    document.getElementById('pdfTitle').addEventListener('input', () => this.applyPdfTitle());
    document.getElementById('exportPdf').addEventListener('click', () => this.exportPdf());
    document.getElementById('harmonicaTab').addEventListener('click', () => this.showTab('harmonica'));
    document.getElementById('europeanTab').addEventListener('click', () => this.showTab('european'));
    document.getElementById('resultPlayButton').addEventListener('click', () => this.onPlay({
      laneKey: this.selectedLane,
      bpm: Number(document.getElementById('resultBpm').value),
      startMeasure: Number(document.getElementById('resultStartMeasure').value)
    }));
    document.getElementById('resultStopButton').addEventListener('click', () => this.onStop());
    document.getElementById('resultVolume').addEventListener('input', event => this.onVolume(Number(event.target.value) / 100));
  }

  hide() { document.getElementById('notationPanel').classList.add('hidden'); }

  render(scrollToResult = true) {
    const currentTab = document.getElementById('europeanResult').classList.contains('hidden') ? 'harmonica' : 'european';
    this.populateLaneSelector();
    const notes = this.model.sortedNotes().filter(note => note.lane === this.selectedLane);
    const europeanFlow = document.getElementById('melodyFlow');
    const harmonicaSequence = document.getElementById('harmonicaSequence');
    [europeanFlow, harmonicaSequence].forEach(element => { element.innerHTML = ''; });
    let outsideCount = 0;

    notes.forEach((note, index) => {
      if (index) {
        const arrow = document.createElement('span');
        arrow.className = 'flow-arrow';
        arrow.textContent = '→';
        europeanFlow.appendChild(arrow);
      }
      const chip = document.createElement('div');
      chip.className = 'note-chip';
      chip.innerHTML = `<strong>${MusicNotation.noteName(note.pitch)}</strong><small>${MusicNotation.formatDuration(note.duration, this.model.ppq)}</small>`;
      europeanFlow.appendChild(chip);

      const position = MusicNotation.harmonicaPosition(note.pitch);
      if (position.outside) outsideCount++;

    });

    this.renderHarmonicaMeasures(harmonicaSequence, notes);
    europeanFlow.innerHTML = '';
    this.renderMeasures(europeanFlow, notes, 'european');
    this.applyMeasureLayout();
    this.applySkippedMeasures();
    this.applyPdfTitle();
    this.updateTextSequence();
    document.getElementById('notationPanel').classList.remove('hidden');
    this.showTab(currentTab);
    if (scrollToResult) document.getElementById('notationPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  populateLaneSelector() {
    const container = document.getElementById('resultLaneButtons');
    container.innerHTML = '';
    if (!this.model.lanes.includes(this.selectedLane)) this.selectedLane = this.model.lanes[0] || null;
    this.model.lanes.forEach(lane => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `result-lane-button${lane === this.selectedLane ? ' active' : ''}`;
      button.textContent = MusicNotation.channelName(lane);
      button.setAttribute('aria-pressed', String(lane === this.selectedLane));
      button.addEventListener('click', () => {
        if (lane === this.selectedLane) return;
        this.onStop();
        this.selectedLane = lane;
        this.render(false);
      });
      container.appendChild(button);
    });
    const [numerator, denominator] = this.model.timeSignature.split('/').map(Number);
    document.getElementById('resultStartMeasure').max = Math.max(1, Math.ceil(this.model.durationTicks / this.model.ppq / (numerator * 4 / denominator)));
    document.getElementById('resultBpm').value = Math.round(this.model.bpm);
  }

  groupOverlaps(notes) {
    const groups = [];
    for (const note of notes) {
      const previous = groups.at(-1);
      if (!previous || note.start >= previous.end - .5) groups.push({ start:note.start, end:note.start + note.duration, notes:[note] });
      else { previous.notes.push(note); previous.end = Math.max(previous.end, note.start + note.duration); }
    }
    return groups;
  }

  renderHarmonicaMeasures(container, notes) {
    this.renderMeasures(container, notes, 'harmonica');
  }

  renderMeasures(container, notes, notation) {
    const [numerator, denominator] = this.model.timeSignature.split('/').map(Number);
    const measureTicks = numerator * 4 / denominator * this.model.ppq;
    const grouped = this.groupOverlaps(notes);
    const measures = new Map();
    if (grouped.length) {
      const firstMeasure = 1;
      const lastMeasure = Math.floor(grouped.at(-1).start / measureTicks) + 1;
      for (let number = firstMeasure; number <= lastMeasure; number++) measures.set(number, []);
    }
    grouped.forEach(event => {
      const number = Math.floor(event.start / measureTicks) + 1;
      measures.get(number).push(event);
    });
    for (const [number, events] of measures) {
      const group = document.createElement('div');
      group.className = 'harmonica-measure notation-measure';
      group.dataset.measure = number;
      group.innerHTML = `<span class="measure-number">C.${number}</span>`;
      if (events.length) events.forEach(event => group.appendChild(this.renderEvent(event, notation)));
      else {
        group.classList.add('empty-measure');
        const empty = document.createElement('span');
        empty.className = 'empty-measure-mark';
        empty.textContent = '×';
        empty.title = `Compás ${number} vacío`;
        group.appendChild(empty);
      }
      container.appendChild(group);
    }
  }

  renderEvent(event, notation) {
    const box = document.createElement('button');
    box.type = 'button';
    box.className = 'notation-event';
    box.dataset.start = event.start;
    box.dataset.end = event.end;
    box.dataset.noteIds = event.notes.map(note => note.id).join(',');
    box.style.width = `${Math.max(46, Math.min(240, (event.end - event.start) / this.model.ppq * 52))}px`;
    const ordered = [...event.notes].sort((a,b) => b.pitch - a.pitch);
    for (const note of ordered) {
      const value = document.createElement('span');
      const position = MusicNotation.harmonicaPosition(note.pitch);
      value.className = `notation-note${notation === 'harmonica' && position.outside ? ' out-of-range' : ''}`;
      value.textContent = notation === 'harmonica' ? position.symbol : MusicNotation.noteName(note.pitch);
      const alternatives = position.alternatives.length > 1 ? ` También: ${position.alternatives.filter(symbol => symbol !== position.symbol).join(', ')}.` : '';
      value.title = notation === 'harmonica' && position.outside
        ? `${MusicNotation.noteName(note.pitch)} fuera de rango; se adapta a ${MusicNotation.noteName(position.mappedPitch)} (${position.symbol}).${alternatives} ${MusicNotation.formatDuration(note.duration, this.model.ppq)}.`
        : `${MusicNotation.noteName(note.pitch)} · ${MusicNotation.formatDuration(note.duration, this.model.ppq)}.${alternatives}`;
      box.appendChild(value);
    }
    box.title = event.notes.map(note => {
      const position = MusicNotation.harmonicaPosition(note.pitch);
      const aliases = notation === 'harmonica' && position.alternatives.length > 1 ? ` También: ${position.alternatives.filter(symbol => symbol !== position.symbol).join(', ')}` : '';
      return `${MusicNotation.noteName(note.pitch)} · ${MusicNotation.formatDuration(note.duration, this.model.ppq)}${aliases}`;
    }).join('\n');
    box.addEventListener('click', eventClick => {
      const measureInput = document.getElementById('resultStartMeasure');
      const measure = Number(eventClick.currentTarget.closest('.notation-measure')?.dataset.measure || 1);
      measureInput.value = String(measure);
      measureInput.dispatchEvent(new Event('input', { bubbles: true }));
      measureInput.dispatchEvent(new Event('change', { bubbles: true }));
      event.notes.forEach(note => this.onPreview(note));
    });
    return box;
  }

  updatePlayback(tick) {
    const visibleResult = document.getElementById('harmonicaResult').classList.contains('hidden') ? 'europeanResult' : 'harmonicaResult';
    const events = [...document.getElementById(visibleResult).querySelectorAll('.notation-event')];
    document.querySelectorAll('.notation-event.playing').forEach(event => event.classList.remove('playing'));
    events.forEach(event => {
      const isActive = tick >= 0 && tick >= Number(event.dataset.start) && tick < Number(event.dataset.end);
      event.classList.toggle('playing', isActive);
    });
  }

  stopPlaybackVisual() {
    document.querySelectorAll('.notation-event.playing').forEach(event => event.classList.remove('playing'));
  }

  tokenGroups() {
    const [numerator, denominator] = this.model.timeSignature.split('/').map(Number);
    const measureTicks = numerator * 4 / denominator * this.model.ppq;
    const groups = new Map();
    this.model.sortedNotes().filter(note => note.lane === this.selectedLane).forEach(note => {
      const measure = Math.floor(note.start / measureTicks) + 1;
      if (!groups.has(measure)) groups.set(measure, []);
      groups.get(measure).push(MusicNotation.harmonicaPosition(note.pitch).symbol);
    });
    if (groups.size) {
      const lastMeasure = Math.max(...groups.keys());
      for (let measure = 1; measure <= lastMeasure; measure++) if (!groups.has(measure)) groups.set(measure, ['×']);
      return Array.from({ length:lastMeasure }, (_, index) => groups.get(index + 1));
    }
    return [];
  }

  applyMeasureLayout() {
    const count = Number(document.getElementById('measuresPerLine').value) || 0;
    for (const sequence of [document.getElementById('harmonicaSequence'), document.getElementById('melodyFlow')]) {
      sequence.classList.toggle('fixed-measure-layout', count > 0);
      sequence.style.setProperty('--measures-per-line', String(count || 1));
    }
  }

  applySkippedMeasures() {
    const skip = Math.max(0, Number(document.getElementById('skipInitialMeasures').value) || 0);
    const showEmpty = document.getElementById('showEmptyMeasures').checked;
    for (const sequence of [document.getElementById('harmonicaSequence'), document.getElementById('melodyFlow')]) {
      sequence.querySelectorAll('.notation-measure').forEach(measure => {
        const hiddenByStart = Number(measure.dataset.measure) <= skip;
        const hiddenBecauseEmpty = !showEmpty && measure.classList.contains('empty-measure');
        measure.classList.toggle('skip-measure', hiddenByStart || hiddenBecauseEmpty);
      });
    }
  }

  preparePrintRows() {
    const count = Number(document.getElementById('measuresPerLine').value) || 0;
    if (!count) return;
    const sequence = document.getElementById('harmonicaSequence');
    const measures = [...sequence.querySelectorAll(':scope > .notation-measure:not(.skip-measure)')];
    for (let index = 0; index < measures.length; index += count) {
      const row = document.createElement('div');
      row.className = 'measure-print-row';
      measures.slice(index, index + count).forEach(measure => row.appendChild(measure));
      sequence.appendChild(row);
    }
  }

  clearPrintRows() {
    document.querySelectorAll('.measure-print-row').forEach(row => row.replaceWith(...row.children));
  }

  applyPdfTitle() {
    const value = document.getElementById('pdfTitle').value.trim() || 'Tablatura de armónica';
    document.title = value;
    document.getElementById('harmonicaSequence').dataset.title = value;
  }

  exportPdf() {
    this.showTab('harmonica');
    this.applyMeasureLayout();
    this.applySkippedMeasures();
    this.applyPdfTitle();
    this.clearPrintRows();
    this.preparePrintRows();
    const previousTitle = document.title;
    window.addEventListener('afterprint', () => {
      document.title = previousTitle;
      this.clearPrintRows();
      this.applyMeasureLayout();
    }, { once: true });
    window.print();
  }

  tokens() { return this.tokenGroups().flat(); }

  updateTextSequence() {
    const output = document.getElementById('harmonicaText');
    output.innerHTML = '';
    this.tokenGroups().forEach(group => {
      const measure = document.createElement('span');
      measure.className = 'text-measure';
      measure.textContent = this.showBarlines ? `| ${group.join(', ')} |` : group.join(', ');
      output.appendChild(measure);
    });
  }

  toggleBarlines() {
    this.showBarlines = !this.showBarlines;
    const button = document.getElementById('toggleBarlines');
    button.textContent = this.showBarlines ? 'Quitar barras de compás' : 'Añadir barras de compás';
    button.setAttribute('aria-pressed', String(this.showBarlines));
    this.updateTextSequence();
  }

  showTab(tab) {
    const harmonica = tab === 'harmonica';
    document.getElementById('harmonicaResult').classList.toggle('hidden', !harmonica);
    document.getElementById('europeanResult').classList.toggle('hidden', harmonica);
    document.getElementById('harmonicaTab').classList.toggle('active', harmonica);
    document.getElementById('europeanTab').classList.toggle('active', !harmonica);
    document.getElementById('harmonicaTab').setAttribute('aria-selected', String(harmonica));
    document.getElementById('europeanTab').setAttribute('aria-selected', String(!harmonica));
  }

  async copyHarmonica() {
    const text = this.tokenGroups().map(group => this.showBarlines ? `| ${group.join(', ')} |` : group.join(', ')).join(' ');
    await this.copyText(text, 'Tablatura copiada al portapapeles.');
  }

  async copyEuropean() {
    const text = this.model.sortedNotes().filter(note => note.lane === this.selectedLane).map(note => `${MusicNotation.noteName(note.pitch)} (${MusicNotation.formatDuration(note.duration, this.model.ppq)})`).join(' — ');
    await this.copyText(text, 'Notación europea copiada al portapapeles.');
  }

  async copyText(text, message) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    this.onToast(message);
  }
}
