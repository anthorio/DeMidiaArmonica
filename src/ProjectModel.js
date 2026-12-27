export class ProjectModel {
  constructor() {
    this.notes = [];
    this.lanes = [];
    this.ppq = 480;
    this.bpm = 120;
    this.timeSignature = '4/4';
    this.zoom = 1;
    this.selectedId = null;
    this.history = [];
    this.fileName = '';
    this.durationTicks = 0;
  }

  load(parsed, fileName) {
    this.notes = parsed.notes.map(note => ({ ...note, lane: note.lane || `${note.track ?? 0}:${note.channel}` }));
    this.lanes = [...new Set(this.notes.map(note => note.lane))].sort((a, b) => {
      const [aTrack, aChannel] = a.split(':').map(Number), [bTrack, bChannel] = b.split(':').map(Number);
      return aTrack - bTrack || aChannel - bChannel;
    });
    this.ppq = parsed.ppq;
    const initialTempo = parsed.tempos.find(tempo => tempo.tick === 0) || parsed.tempos[0];
    this.bpm = initialTempo?.bpm ?? 120;
    const signature = parsed.timeSignatures?.[0];
    this.timeSignature = signature ? `${signature.numerator}/${signature.denominator}` : '4/4';
    this.fileName = fileName;
    this.selectedId = null;
    this.history = [];
    this.refreshDuration();
  }

  refreshDuration() {
    this.durationTicks = Math.max(this.ppq * 16, ...this.notes.map(note => note.start + note.duration + this.ppq * 2));
  }

  refreshLanes() {
    this.lanes = [...new Set(this.notes.map(note => note.lane))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }

  selectedNote() { return this.notes.find(note => note.id === this.selectedId) || null; }
  sortedNotes() { return [...this.notes].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id)); }

  saveHistory() {
    this.history.push(this.notes.map(note => ({ ...note })));
    if (this.history.length > 25) this.history.shift();
  }

  undo() {
    const previous = this.history.pop();
    if (!previous) return false;
    this.notes = previous;
    this.selectedId = null;
    this.refreshLanes();
    this.refreshDuration();
    return true;
  }

  conflicts() {
    const conflicts = new Set();
    let activeEnd = -1, activeNote = null;
    for (const note of this.sortedNotes()) {
      if (note.start < activeEnd - .5 && activeNote) {
        conflicts.add(note.id);
        conflicts.add(activeNote.id);
        if (note.start + note.duration > activeEnd) {
          activeEnd = note.start + note.duration;
          activeNote = note;
        }
      } else {
        activeEnd = note.start + note.duration;
        activeNote = note;
      }
    }
    return conflicts;
  }

  snapTicks(value, snapEnabled) {
    if (!snapEnabled) return Math.round(value);
    return Math.round(value / (this.ppq / 4)) * (this.ppq / 4);
  }

  updateSelected(field, value, snapEnabled) {
    const note = this.selectedNote();
    if (!note || !Number.isFinite(value)) return false;
    this.saveHistory();
    note[field] = field === 'pitch'
      ? Math.max(0, Math.min(127, Math.round(value)))
      : Math.max(field === 'duration' ? this.ppq / 16 : 0, this.snapTicks(value * this.ppq, snapEnabled));
    this.refreshDuration();
    return true;
  }

  deleteNote(id) {
    const index = this.notes.findIndex(note => note.id === id);
    if (index < 0) return false;
    this.saveHistory();
    this.notes.splice(index, 1);
    if (this.selectedId === id) this.selectedId = null;
    this.refreshLanes();
    this.refreshDuration();
    return true;
  }

  deleteSelected() { return this.deleteNote(this.selectedId); }

  deleteLane(laneKey) {
    if (!this.lanes.includes(laneKey)) return false;
    this.saveHistory();
    this.notes = this.notes.filter(note => note.lane !== laneKey);
    this.selectedId = null;
    this.refreshLanes();
    this.refreshDuration();
    return true;
  }
}
