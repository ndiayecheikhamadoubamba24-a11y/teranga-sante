import { Mic, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type Recording = { blob: Blob; mime: string; ext: string };

// Formats essayés dans l'ordre : AAC (lu partout, iPhone compris), puis Opus (Chrome, Android).
const FORMATS = [
  { mime: 'audio/mp4;codecs=mp4a.40.2', ext: 'm4a' },
  { mime: 'audio/mp4', ext: 'm4a' },
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/webm', ext: 'webm' },
];
const MAX_S = 180;

export const canRecord = () => typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia;

/** Bouton « Enregistrer » : enregistre au micro de l'ordinateur ou du téléphone, puis rend le fichier. */
export function AudioRecorder({ onDone, onError, disabled, label = 'Enregistrer' }: {
  onDone: (r: Recording) => void; onError: (msg: string) => void; disabled?: boolean; label?: string;
}) {
  const [secs, setSecs] = useState<number | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);

  const cleanup = () => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    rec.current?.stream.getTracks().forEach((t) => t.stop());
    rec.current = null;
    setSecs(null);
  };
  useEffect(() => () => { if (rec.current?.state === 'recording') rec.current.stop(); cleanup(); }, []);

  async function start() {
    if (!canRecord()) return onError('Ce navigateur ne permet pas d’enregistrer. Utilisez Chrome, Edge ou Safari récent, ou importez un fichier.');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return onError('Micro refusé : autorisez le micro pour ce site dans le navigateur.');
    }
    const fmt = FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime)) ?? { mime: '', ext: 'webm' };
    const r = new MediaRecorder(stream, fmt.mime ? { mimeType: fmt.mime, audioBitsPerSecond: 64000 } : undefined);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    r.onstop = () => {
      const mime = (r.mimeType || fmt.mime || 'audio/webm').split(';')[0];
      const blob = new Blob(chunks, { type: mime });
      cleanup();
      if (blob.size < 2000) return onError('Enregistrement trop court.');
      onDone({ blob, mime, ext: mime.includes('mp4') ? 'm4a' : 'webm' });
    };
    rec.current = r;
    r.start(250);
    setSecs(0);
    const t0 = Date.now();
    timer.current = window.setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      setSecs(s);
      if (s >= MAX_S) r.stop();
    }, 250);
  }

  if (secs !== null) {
    return (
      <button type="button" className="btn red sm" onClick={() => rec.current?.stop()} aria-label="Arrêter l’enregistrement">
        <Square size={14} /> Arrêter · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
      </button>
    );
  }
  return (
    <button type="button" className="btn sm" disabled={disabled} onClick={start}>
      <Mic size={14} /> {label}
    </button>
  );
}
