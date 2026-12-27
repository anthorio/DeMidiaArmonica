export class MusicNotation {
  static noteNames = ['Do','Do♯','Re','Mi♭','Mi','Fa','Fa♯','Sol','Sol♯','La','Si♭','Si'];

  static harmonicaPositions = {
    60:'1', 61:'1*', 62:'-1', 63:'-1*', 64:'2', 65:'2*', 66:'-3*', 67:'3', 68:'4*', 69:'-3', 70:'-4*', 71:'-4',
    72:'5', 73:'5*', 74:'-5', 75:'-5*', 76:'6', 77:'6*', 78:'-7*', 79:'7', 80:'8*', 81:'-7', 82:'-8*', 83:'-8',
    84:'9', 85:'9*', 86:'-9', 87:'-9*', 88:'10', 89:'10*', 90:'-11*', 91:'11', 92:'12*', 93:'-11', 94:'-12*', 95:'-12', 96:'12'
  };

  static noteName(pitch) {
    return `${MusicNotation.noteNames[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
  }

  static channelName(laneOrChannel, note = null) {
    let track, channel;
    if (note) ({ track, channel } = note);
    else if (typeof laneOrChannel === 'string' && laneOrChannel.includes(':')) [track, channel] = laneOrChannel.split(':').map(Number);
    else channel = Number(laneOrChannel);
    const label = channel === 9 ? `Canal ${channel + 1} · Percusión` : `Canal ${channel + 1}`;
    return Number.isFinite(track) ? `Pista ${track + 1} · ${label}` : label;
  }

  static formatTime(seconds) {
    const mins = Math.floor(seconds / 60), secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  static formatBeat(ticks, ppq, compact = false) {
    const value = ticks / ppq;
    if (compact && Math.abs(value - Math.round(value)) < .001) return String(Math.round(value));
    return value.toFixed(value % 1 ? 2 : 0).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  }

  static formatDuration(ticks, ppq) {
    const beats = ticks / ppq;
    const names = [[4,'redonda'],[2,'blanca'],[1,'negra'],[.5,'corchea'],[.25,'semicorchea']];
    const match = names.find(([value]) => Math.abs(beats - value) < .02);
    return match ? match[1] : `${Number(beats.toFixed(2))} tiempos`;
  }

  static harmonicaPosition(pitch) {
    const exactSymbol = MusicNotation.harmonicaPositions[pitch];
    if (exactSymbol) {
      const lever = exactSymbol.includes('*');
      return {
        symbol: exactSymbol,
        mappedPitch: pitch,
        outside: false,
        action: `${exactSymbol.startsWith('-') ? 'Aspirar' : 'Soplar'}${lever ? ' + palanca' : ''}`
      };
    }

    const available = Object.keys(MusicNotation.harmonicaPositions).map(Number);
    const samePitchClass = available.filter(candidate => candidate % 12 === pitch % 12);
    const mappedPitch = pitch < Math.min(...available)
      ? Math.min(...samePitchClass)
      : pitch > Math.max(...available)
        ? Math.max(...samePitchClass)
        : available.reduce((closest, candidate) => Math.abs(candidate - pitch) < Math.abs(closest - pitch) ? candidate : closest);
    const symbol = MusicNotation.harmonicaPositions[mappedPitch];
    const lever = symbol.includes('*');
    return {
      symbol,
      mappedPitch,
      outside: true,
      action: `Fuera de rango · adaptación ${MusicNotation.noteName(mappedPitch)} (${symbol.startsWith('-') ? 'aspirar' : 'soplar'}${lever ? ' + palanca' : ''})`
    };
  }
}
