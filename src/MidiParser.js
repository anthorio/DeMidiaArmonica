export class MidiParser {
  static parse(buffer) {
    const bytes = new Uint8Array(buffer);
    let cursor = 0;
    const text = length => {
      let value = '';
      for (let index = 0; index < length; index++) value += String.fromCharCode(bytes[cursor++]);
      return value;
    };
    const u16 = () => ((bytes[cursor++] << 8) | bytes[cursor++]) >>> 0;
    const u32 = () => (((bytes[cursor++] << 24) >>> 0) + (bytes[cursor++] << 16) + (bytes[cursor++] << 8) + bytes[cursor++]) >>> 0;
    const vlq = () => {
      let value = 0, count = 0, byte;
      do {
        if (cursor >= bytes.length || count++ > 4) throw new Error('Número MIDI inválido.');
        byte = bytes[cursor++];
        value = value * 128 + (byte & 0x7f);
      } while (byte & 0x80);
      return value;
    };

    if (text(4) !== 'MThd') throw new Error('El archivo no es un MIDI estándar.');
    const headerLength = u32();
    if (headerLength < 6) throw new Error('Cabecera MIDI incompleta.');
    const format = u16(), trackCount = u16(), division = u16();
    cursor += headerLength - 6;
    if (format > 1) throw new Error('Solo se admiten MIDI de formato 0 o 1.');
    if (division & 0x8000) throw new Error('La división de tiempo SMPTE no está admitida.');

    const notes = [], tempos = [], timeSignatures = [], openNotes = new Map(), names = [];
    let serial = 0;
    for (let track = 0; track < trackCount; track++) {
      if (text(4) !== 'MTrk') throw new Error(`La pista ${track + 1} no tiene un formato válido.`);
      const trackLength = u32(), trackEnd = cursor + trackLength;
      if (trackEnd > bytes.length) throw new Error('El archivo MIDI está truncado.');
      let absoluteTick = 0, runningStatus = 0, trackName = `Pista ${track + 1}`;

      while (cursor < trackEnd) {
        absoluteTick += vlq();
        let status = bytes[cursor];
        if (status < 0x80) {
          if (!runningStatus) throw new Error('Se encontró un evento MIDI sin estado válido.');
          status = runningStatus;
        } else {
          cursor++;
          if (status < 0xf0) runningStatus = status;
        }

        if (status === 0xff) {
          const type = bytes[cursor++], length = vlq(), data = bytes.slice(cursor, cursor + length);
          cursor += length;
          if (type === 0x03 && length) trackName = new TextDecoder().decode(data);
          if (type === 0x51 && length === 3) {
            const micros = (data[0] << 16) | (data[1] << 8) | data[2];
            tempos.push({ tick: absoluteTick, bpm: Math.round(60000000 / micros * 10) / 10 });
          }
          if (type === 0x58 && length >= 2) timeSignatures.push({ tick: absoluteTick, numerator: data[0], denominator: 2 ** data[1] });
          if (type === 0x2f) cursor = trackEnd;
          continue;
        }
        if (status === 0xf0 || status === 0xf7) { cursor += vlq(); continue; }
        if (status >= 0xf0) continue;

        const type = status >> 4, channel = status & 0x0f;
        const dataLength = (type === 0xc || type === 0xd) ? 1 : 2;
        const data1 = bytes[cursor++], data2 = dataLength === 2 ? bytes[cursor++] : 0;
        if (type === 0x9 && data2 > 0) {
          const key = `${track}:${channel}:${data1}`, stack = openNotes.get(key) || [];
          stack.push({ start: absoluteTick, velocity: data2 });
          openNotes.set(key, stack);
        } else if (type === 0x8 || (type === 0x9 && data2 === 0)) {
          const stack = openNotes.get(`${track}:${channel}:${data1}`);
          if (stack?.length) {
            const opened = stack.shift();
            notes.push({ id: `note-${++serial}`, track, channel, lane: `${track}:${channel}`, pitch: data1, start: opened.start, duration: Math.max(1, absoluteTick - opened.start), velocity: opened.velocity });
          }
        }
      }
      names[track] = trackName;
      cursor = trackEnd;
    }
    if (!notes.length) throw new Error('No se encontraron notas en este MIDI.');
    notes.sort((a, b) => a.start - b.start || a.channel - b.channel || a.pitch - b.pitch);
    return { notes, ppq: division, tempos, timeSignatures, names, trackCount, format };
  }
}
