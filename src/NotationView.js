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
    document.getElementById('convertButton').addEventListener('click', () => this.render());
    document.getElementById('copyNotation').addEventListener('click', () => this.copyEuropean());
    document.getElementById('copyHarmonica').addEventListener('click', () => this.copyHarmonica());
    document.getElementById('harmonicaTab').addEventListener('click', () => this.showTab('harmonica'));
    document.getElementById('europeanTab').addEventListener('click', () => this.showTab('european'));
    document.getElementById('resultLane').addEventListener('change', event => { this.onStop(); this.selectedLane = event.target.value; this.render(false); });
    document.getElementById('resultPlayButton').addEventListener('click', () => this.onPlay({
      laneKey: this.selectedLane,
      speed: Number(document.getElementById('resultPlaybackSpeed').value),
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
    const europeanRows = document.getElementById('notationRows');
    const harmonicaSequence = document.getElementById('harmonicaSequence');
    const harmonicaRows = document.getElementById('harmonicaRows');
    [europeanFlow, europeanRows, harmonicaSequence, harmonicaRows].forEach(element => { element.innerHTML = ''; });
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

      const europeanRow = document.createElement('tr');
      europeanRow.innerHTML = `<td>${index + 1}</td><td>Tiempo ${Number((note.start / this.model.ppq + 1).toFixed(2))}</td><td>${MusicNotation.noteName(note.pitch)}</td><td>${MusicNotation.formatDuration(note.duration, this.model.ppq)}</td><td>${MusicNotation.channelName(null, note)}</td>`;
      europeanRows.appendChild(europeanRow);

      const position = MusicNotation.harmonicaPosition(note.pitch);
      if (position.outside) outsideCount++;

      const harmonicaRow = document.createElement('tr');
      if (position.outside) harmonicaRow.className = 'out-of-range-row';
      harmonicaRow.innerHTML = `<td>${index + 1}</td><td>Tiempo ${Number((note.start / this.model.ppq + 1).toFixed(2))}</td><td>${MusicNotation.noteName(note.pitch)}</td><td>${position.action}</td><td><strong>${position.symbol}${position.outside ? ` ≈ ${MusicNotation.noteName(position.mappedPitch)}` : ''}</strong></td><td>${MusicNotation.formatDuration(note.duration, this.model.ppq)}</td>`;
      harmonicaRows.appendChild(harmonicaRow);
    });

    this.renderHarmonicaMeasures(harmonicaSequence, notes);
    europeanFlow.innerHTML = '';
    this.renderMeasures(europeanFlow, notes, 'european');
    document.getElementById('harmonicaText').textContent = this.tokens().join(', ');
    const alert = document.getElementById('rangeAlert');
    alert.classList.toggle('hidden', outsideCount === 0);
    alert.textContent = outsideCount ? `${outsideCount} ${outsideCount === 1 ? 'nota queda' : 'notas quedan'} fuera del rango disponible de 12 agujeros (Do4–Do7). Se muestran en rojo y se adaptan a la octava más cercana conservando la nota.` : '';
    document.getElementById('notationPanel').classList.remove('hidden');
    this.showTab(currentTab);
    if (scrollToResult) document.getElementById('notationPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  populateLaneSelector() {
    const select = document.getElementById('resultLane');
    select.innerHTML = '';
    this.model.lanes.forEach(lane => {
      const option = document.createElement('option');
      option.value = lane;
      option.textContent = MusicNotation.channelName(lane);
      select.appendChild(option);
    });
    if (!this.model.lanes.includes(this.selectedLane)) this.selectedLane = this.model.lanes[0] || null;
    select.value = this.selectedLane || '';
    const [numerator, denominator] = this.model.timeSignature.split('/').map(Number);
    document.getElementById('resultStartMeasure').max = Math.max(1, Math.ceil(this.model.durationTicks / this.model.ppq / (numerator * 4 / denominator)));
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
    grouped.forEach(event => {
      const number = Math.floor(event.start / measureTicks) + 1;
      if (!measures.has(number)) measures.set(number, []);
      measures.get(number).push(event);
    });
    for (const [number, events] of measures) {
      const group = document.createElement('div');
      group.className = 'harmonica-measure notation-measure';
      group.innerHTML = `<span class="measure-number">C.${number}</span>`;
      events.forEach(event => group.appendChild(this.renderEvent(event, notation)));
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
      value.title = `${MusicNotation.noteName(note.pitch)} · ${MusicNotation.formatDuration(note.duration, this.model.ppq)}`;
      box.appendChild(value);
    }
    box.title = event.notes.map(note => `${MusicNotation.noteName(note.pitch)} · ${MusicNotation.formatDuration(note.duration, this.model.ppq)}`).join('\n');
    box.addEventListener('click', () => event.notes.forEach(note => this.onPreview(note)));
    return box;
  }

  updatePlayback(tick) {
    const visibleResult = document.getElementById('harmonicaResult').classList.contains('hidden') ? 'europeanResult' : 'harmonicaResult';
    const events = [...document.getElementById(visibleResult).querySelectorAll('.notation-event')];
    document.querySelectorAll('.notation-event.playing').forEach(event => event.classList.remove('playing'));
    let active = null;
    events.forEach(event => {
      const isActive = tick >= 0 && tick >= Number(event.dataset.start) && tick < Number(event.dataset.end);
      event.classList.toggle('playing', isActive);
      if (isActive && !active) active = event;
    });
    if (active) active.scrollIntoView({ behavior:'smooth', block:'nearest', inline:'center' });
  }

  stopPlaybackVisual() {
    document.querySelectorAll('.notation-event.playing').forEach(event => event.classList.remove('playing'));
  }

  tokens() {
    return this.model.sortedNotes().filter(note => note.lane === this.selectedLane).map(note => MusicNotation.harmonicaPosition(note.pitch).symbol);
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

  async copyHarmonica() { await this.copyText(this.tokens().join(', '), 'Tablatura copiada al portapapeles.'); }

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
