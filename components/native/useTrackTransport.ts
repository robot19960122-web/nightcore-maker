'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type TrackVersion = 'original' | 'nightcore';

/** Keep one canonical playhead, in source seconds, regardless of playback rate. */
export function useTrackTransport() {
  const ctx = useRef<AudioContext | null>(null);
  const audio = useRef<AudioBuffer | null>(null);
  const node = useRef<AudioBufferSourceNode | null>(null);
  const offset = useRef(0);
  const started = useRef(0);
  const rate = useRef(1);
  const intent = useRef(0);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);

  const context = useCallback(() => {
    if (!ctx.current) ctx.current = new AudioContext();
    return ctx.current;
  }, []);

  const current = useCallback(() => Math.min(audio.current?.duration ?? 0,
    offset.current + (node.current && ctx.current ? (ctx.current.currentTime - started.current) * rate.current : 0)), []);

  const detach = useCallback(() => {
    if (!node.current) return;
    const old = node.current;
    node.current = null;
    old.onended = null;
    old.stop();
    old.disconnect();
  }, []);

  const setBuffer = useCallback((buffer: AudioBuffer | null) => {
    ++intent.current;
    detach();
    audio.current = buffer;
    offset.current = 0;
    setPosition(0);
    setPlaying(false);
  }, [detach]);

  const start = useCallback((speed: number) => {
    const buffer = audio.current;
    if (!buffer) return;
    const ac = context();
    if (offset.current >= buffer.duration) offset.current = 0;
    const source = ac.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.connect(ac.destination);
    started.current = ac.currentTime;
    rate.current = speed;
    source.start(started.current, offset.current);
    node.current = source;
    source.onended = () => {
      source.disconnect();
      if (node.current !== source) return;
      node.current = null;
      offset.current = buffer.duration;
      setPosition(buffer.duration);
      setPlaying(false);
    };
    setPlaying(true);
  }, [context]);

  const play = useCallback(async (speed: number) => {
    if (!audio.current || node.current) return;
    const action = ++intent.current;
    await context().resume();
    if (action === intent.current) start(speed);
  }, [context, start]);

  const pause = useCallback(() => {
    ++intent.current;
    offset.current = current();
    detach();
    setPosition(offset.current);
    setPlaying(false);
  }, [current, detach]);

  const seek = useCallback((sourceSeconds: number, speed: number) => {
    ++intent.current;
    const wasPlaying = Boolean(node.current);
    detach();
    offset.current = Math.max(0, Math.min(sourceSeconds, audio.current?.duration ?? 0));
    setPosition(offset.current);
    if (wasPlaying && audio.current && offset.current < audio.current.duration) start(speed);
    else setPlaying(false);
  }, [detach, start]);

  const changeRate = useCallback((speed: number) => {
    ++intent.current;
    if (node.current && ctx.current) {
      offset.current = current();
      started.current = ctx.current.currentTime;
      rate.current = speed;
      node.current.playbackRate.value = speed;
    }
  }, [current]);

  useEffect(() => {
    if (!playing) return;
    let frame: number;
    const tick = () => {
      setPosition(current());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, current]);

  useEffect(() => () => {
    ++intent.current;
    detach();
    const ac = ctx.current;
    ctx.current = null;
    if (ac && ac.state !== 'closed') void ac.close().catch(() => {});
  }, [detach]);

  return { context, position, playing, setBuffer, play, pause, seek, changeRate };
}
