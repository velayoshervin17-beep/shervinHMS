import { useEffect, useRef, useState } from 'react';
import { PHOTO, fileProblem, fileSize } from '../uploads';
import { Icon, Modal } from '../ui';
import FileDrop from './FileDrop';

const RING = 240; const SIZE = 512;

// Choose a photo, move and zoom it under the circle, and get it back as a small square JPEG.
// onSave(file) may return a promise; the dialog then shows why it failed and stays open.
export default function PhotoDialog({ title, sub, note, saveLabel = 'Save photo', onSave, onClose }) {
  const [src, setSrc] = useState(null); const [size, setSize] = useState(null); const [zoom, setZoom] = useState(1); const [at, setAt] = useState({ x: 0, y: 0 });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const img = useRef(null); const drag = useRef(null); const again = useRef(null);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);

  const choose = ([file]) => {
    const problem = fileProblem(file, { ...PHOTO, max: Infinity }); setError(problem || ''); if (problem) return;
    setSize(null); setZoom(1); setAt({ x: 0, y: 0 }); setSrc(URL.createObjectURL(file));
  };
  const scale = size ? (RING / Math.min(size.w, size.h)) * zoom : 1;
  // The photo always covers the whole circle.
  const keep = (p, s) => { const x = Math.max(0, (size.w * s - RING) / 2); const y = Math.max(0, (size.h * s - RING) / 2); return { x: Math.min(x, Math.max(-x, p.x)), y: Math.min(y, Math.max(-y, p.y)) }; };
  const move = (dx, dy) => setAt(p => keep({ x: p.x + dx, y: p.y + dy }, scale));
  const zoomTo = z => { setZoom(z); setAt(p => keep({ x: (p.x * z) / zoom, y: (p.y * z) / zoom }, (scale * z) / zoom)); };
  const keys = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };

  const save = async () => {
    setBusy(true); setError('');
    try {
      const canvas = document.createElement('canvas'); canvas.width = SIZE; canvas.height = SIZE;
      const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, SIZE, SIZE); g.imageSmoothingQuality = 'high';
      const part = RING / scale;
      g.drawImage(img.current, size.w / 2 - at.x / scale - part / 2, size.h / 2 - at.y / scale - part / 2, part, part, 0, 0, SIZE, SIZE);
      const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.9));
      if (!blob) throw new Error('This photo could not be prepared. Choose another one.');
      if (blob.size > PHOTO.max) throw new Error(`The photo is ${fileSize(blob.size)}. The limit is 2 MB.`);
      await onSave(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
    } catch (e) { setError(e.message); setBusy(false); }
  };

  return (
    <Modal title={title} sub={sub} onClose={busy ? () => {} : onClose} footer={<>
      {src && <button type="button" className="btn" style={{ marginRight: 'auto' }} disabled={busy} onClick={() => again.current.click()}>Choose another photo</button>}
      <button type="button" className="btn" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="btn p" disabled={!size || busy} onClick={save}>{busy ? 'Saving…' : saveLabel}</button></>}>
      {!src ? <FileDrop title="Drop a photo here" text={PHOTO.text} button="Choose photo" rule={PHOTO} onFiles={choose} /> : <>
        <div className="crop" role="application" tabIndex={0} aria-label="Photo. Move it with the arrow keys."
          onKeyDown={e => { if (keys[e.key] && size) { e.preventDefault(); move(...keys[e.key]); } }}
          onPointerDown={e => { drag.current = [e.clientX, e.clientY]; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={e => { if (!drag.current || !size) return; move(e.clientX - drag.current[0], e.clientY - drag.current[1]); drag.current = [e.clientX, e.clientY]; }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <img ref={img} src={src} alt="" draggable={false} style={size ? { width: size.w * scale, height: size.h * scale, transform: `translate(calc(-50% + ${at.x}px), calc(-50% + ${at.y}px))` } : { visibility: 'hidden' }}
            onLoad={e => setSize({ w: e.target.naturalWidth, h: e.target.naturalHeight })} onError={() => { setSrc(null); setError('This photo could not be opened. Choose another one.'); }} />
          <div className="ring" />
        </div>
        <div className="f"><label htmlFor="photo-zoom">Zoom</label><input id="photo-zoom" type="range" min="1" max="3" step="0.01" value={zoom} onChange={e => zoomTo(Number(e.target.value))} /><span className="hint">Drag the photo to centre the face. It is saved well under the 2 MB limit.</span></div>
        <input ref={again} type="file" hidden accept={PHOTO.types.join()} onChange={e => { if (e.target.files.length) choose(e.target.files); e.target.value = ''; }} />
      </>}
      {note && <div className="al info"><Icon n="info" s /><div>{note}</div></div>}
      {error && <div className="al bad" role="alert">{error}</div>}
    </Modal>
  );
}
