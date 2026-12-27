export class ProjectModel {
  constructor() {
    this.notes = [];
    this.lanes = [];
    this.ppq = 480;
    this.bpm = 120;
    this.timeSignature = '4/4';
    this.fileName = '';
    this.durationTicks = 0;
  }

  load(parsed, fileName) {
    this.notes = parsed.notes.map(note => ({ ...note, lane: note.lane || `${note.track ?? 0}:${note.channel}` }));
    this.refreshLanes();
    this.ppq = parsed.ppq;
    const initialTempo = parsed.tempos.find(tempo => tempo.tick === 0) || parsed.tempos[0];
    this.bpm = initialTempo?.bpm ?? 120;
    const signature = parsed.timeSignatures?.[0];
    this.timeSignature = signature ? `${signature.numerator}/${signature.denominator}` : '4/4';
    this.fileName = fileName;
    this.refreshDuration();
  }

  refreshDuration() {
    this.durationTicks = Math.max(this.ppq * 16, ...this.notes.map(note => note.start + note.duration + this.ppq * 2));
  }

  refreshLanes() {
    this.lanes = [...new Set(this.notes.map(note => note.lane))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }

  sortedNotes() { return [...this.notes].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id)); }
}
