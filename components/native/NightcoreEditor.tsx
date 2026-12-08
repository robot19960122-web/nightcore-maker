'use client';

import { useRef, useState } from 'react';
import { defaultSpeed, minSpeed, maxSpeed, exportNightcore, outputDuration, pitchShift, waveform, type AudioFormat } from '@/lib/nightcore-audio';
import type { nightcoreStrings } from '@/lib/ui-strings';
import { useTrackTransport, type TrackVersion } from './useTrackTransport.ts';

export function NightcoreEditor({ t, initialFormat = 'wav' }: { t: typeof nightcoreStrings; initialFormat?: AudioFormat }) {
  const picker = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const transport = useTrackTransport();
  const [file, setFile] = useState<File>();
  const [speed, setSpeed] = useState(defaultSpeed);
  const [buffer, setBuffer] = useState<AudioBuffer>();
  const [peaks, setPeaks] = useState<number[]>([]);
  const [version, setVersion] = useState<TrackVersion>('nightcore');
  const [format, setFormat] = useState<AudioFormat>(initialFormat);
  const [drag, setDrag] = useState(false);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [fileError, setFileError] = useState('');
  const [playError, setPlayError] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const locked = reading || progress !== undefined;
  const duration = buffer ? outputDuration(buffer.duration, speed) : 0;
  const rate = version === 'original' ? 1 : speed;

  function choose(next?: File) {
    if (!next || locked) return;
    transport.setBuffer(null);
    setBuffer(undefined);
    setFile(next);
    setFileError('');
    setPlayError('');
    setExportStatus('');
  }

  async function start() {
    if (!file) { picker.current?.focus(); return; }
    if (locked) return;
    setReading(true);
    setFileError('');
    setExportStatus('');
    transport.setBuffer(null);
    setBuffer(undefined);
    try {
      const decoded = await transport.context().decodeAudioData(await file.arrayBuffer());
      transport.setBuffer(decoded);
      setPeaks(waveform(decoded));
      setVersion('nightcore');
      setBuffer(decoded);
      requestAnimationFrame(() => {
        if (result.current && result.current.getBoundingClientRect().bottom > window.innerHeight) result.current.scrollIntoView({ block: 'nearest' });
      });
    } catch { setFileError(t.invalid); }
    finally { setReading(false); }
  }

  async function download() {
    if (!buffer || !file || locked) return;
    setProgress(0);
    setExportStatus('');
    try {
      const blob = await exportNightcore(buffer, speed, format, setProgress);
      const url = URL.createObjectURL(blob);
      const name = `${file.name.replace(/\.[^.]+$/, '')}-nightcore.${format}`;
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setExportStatus(t.saved.replace('{seconds}', duration.toFixed(2)).replace('{name}', () => name));
    } catch { setExportStatus(t.exportError); }
    finally { setProgress(undefined); }
  }

  return <section id="tool" className="workspace" aria-label={t.editor} data-tool="nightcore" data-tool-id="nightcore" data-capability="nightcore" data-operation="tool-spec" data-state={reading ? 'working' : buffer ? 'success' : fileError ? 'error' : 'idle'}>
    <div className={`drop${drag ? ' is-dragging' : ''}`} onDragOver={event => { event.preventDefault(); if (!locked) setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={event => { event.preventDefault(); setDrag(false); choose(event.dataTransfer.files[0]); }}>
      <label htmlFor="source" className="choose" aria-disabled={locked}>{t.choose}</label>
      <input className="audio-picker" id="source" name="source" data-tool-input="source" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" ref={picker} disabled={locked} onChange={event => { choose(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
      <span className="file">{file?.name ?? t.drop}</span>
      {fileError && <p role="alert">{fileError}</p>}
    </div>
    <div className="speed-row">
      <label htmlFor="speed">{t.speed}</label>
      <input id="speed" name="speed" data-tool-input="speed" type="range" min={minSpeed} max={maxSpeed} step={0.01} value={speed} disabled={locked} onChange={event => { const next = event.currentTarget.valueAsNumber; setSpeed(next); if (version === 'nightcore') transport.changeRate(next); setExportStatus(''); }} />
      <output htmlFor="speed">{speed.toFixed(2)}×</output>
    </div>
    <button type="button" className="primary" data-tool-primary aria-busy={reading} aria-disabled={!file || locked} onClick={() => void start()}>{reading ? t.decoding : file ? t.start : t.missing}</button>
    <p className="tool-hint">{t.hint}</p>
    {buffer && <div className="player" data-state="result" data-tool-output ref={result}>
      <div className="listen">
        <div className="compare">
          {(['original', 'nightcore'] as const).map(next => <button key={next} type="button" aria-pressed={version === next} onClick={() => { setVersion(next); transport.changeRate(next === 'original' ? 1 : speed); }}>{t[next]}</button>)}
          <button type="button" className="play" aria-pressed={transport.playing} onClick={() => { setPlayError(''); if (transport.playing) transport.pause(); else void transport.play(rate).catch(() => setPlayError(t.playError)); }}>{transport.playing ? t.pause : t.play}</button>
        </div>
        {playError && <p role="alert">{playError}</p>}
        <svg aria-hidden="true" className="wave" viewBox={`0 0 ${peaks.length * 6} 60`} preserveAspectRatio="none">
          {peaks.map((peak, i) => <rect key={i} x={i * 6} y={30 - peak * 28} width="4" height={Math.max(1, peak * 56)} rx="1" className={i / peaks.length < transport.position / buffer.duration ? 'elapsed' : undefined} />)}
        </svg>
        <label className="position-label" htmlFor="position">{t.position}</label>
        <input id="position" name="position" data-tool-input="position" type="range" min="0" max={buffer.duration} step="0.01" value={transport.position} onChange={event => transport.seek(event.currentTarget.valueAsNumber, rate)} />
        <output htmlFor="position">{t.time.replace('{version}', t[version]).replace('{seconds}', (transport.position / rate).toFixed(2))}</output>
      </div>
      <div className="delivery">
        <dl><div><dt>{t.duration}</dt><dd>{duration.toFixed(2)} s</dd></div><div><dt>{t.pitch}</dt><dd>+{pitchShift(speed).toFixed(2)}</dd></div></dl>
        <details><summary>{t.options}</summary><label htmlFor="format">{t.format}</label><select id="format" name="format" data-tool-input="format" disabled={locked} value={format} onChange={event => { setFormat(event.currentTarget.value as AudioFormat); setExportStatus(''); }}><option value="wav">{t.wav}</option><option value="mp3">{t.mp3}</option></select></details>
        <button type="button" className="download" aria-busy={progress !== undefined} disabled={locked} onClick={() => void download()}>{progress === undefined ? t.download.replace('{format}', format.toUpperCase()) : t.exporting}</button>
        {progress !== undefined && <progress aria-label={t.exporting} max={1} value={progress} />}
        <p role="status">{exportStatus}</p>
      </div>
    </div>}
  </section>;
}
