import { useLayoutEffect, useRef, useState } from 'react';
import { useOpenedFile } from '../uploads';
import { Empty, Icon, Modal } from '../ui';

const ZOOMS = [1, 1.5, 2, 3, 4];

// A picture or PDF in a dialog. opening comes from openFile() in uploads.js, made in the click that opens this.
// onDownload: for files whose downloads are logged. Without it the file that is already here is saved.
export default function FilePreview({ title, sub, opening, onDownload, onClose }) {
  const file = useOpenedFile(opening); const [busy, setBusy] = useState(false);
  const download = async () => { setBusy(true); await onDownload(); setBusy(false); };
  return (
    <Modal escape title={title} sub={sub} size="lg" onClose={onClose} footer={<>
      {onDownload ? <button type="button" className="btn p" disabled={busy} onClick={download}>Download</button>
        : file.url ? <a className="btn p" href={file.url} download={title}>Download</a> : <button type="button" className="btn p" disabled>Download</button>}
      {file.url ? <a className="btn" href={file.url} target="_blank" rel="noopener">Open in new tab</a> : <button type="button" className="btn" disabled>Open in new tab</button>}
      <button type="button" className="btn" onClick={onClose}>Close</button></>}>
      <FileView file={file} name={title} />
    </Modal>
  );
}

// The picture or PDF itself, for use in any dialog. file comes from useOpenedFile(). short leaves room for details below it.
export function FileView({ file: { blob, url, error, retry }, name, short, compact }) {
  const [broken, setBroken] = useState(null); const problem = error || (url && broken === url && 'This picture is damaged or incomplete.');
  const box = `pv fit${short ? ' short' : ''}${compact ? ' compact' : ''}`;
  if (problem) return <div className={box} role="alert"><Empty icon="alert" title="This file did not open" body={problem} action={<button type="button" className="btn" onClick={retry}>Try again</button>} /></div>;
  if (!url) return <div className={box} role="status"><div className="loading">Loading…</div></div>;
  if (blob.type !== 'application/pdf') return <Picture key={url} src={url} name={name} short={short} compact={compact} onBroken={() => setBroken(url)} />;
  // Most phones cannot show a PDF inside a page.
  return navigator.pdfViewerEnabled === false ? <div className={box}><Empty title="This device cannot show a PDF here" body="Use Open in new tab or Download." /></div>
    : <iframe className="pv" src={`${url}#navpanes=0&view=FitH`} title={name} />;
}

// A zoomable picture. compact fits inside another dialog (used for the patient's profile photo).
export function Picture({ src, name, short, compact, onBroken }) {
  const [size, setSize] = useState(null); const [zoom, setZoom] = useState(1); const box = useRef(null); const middle = useRef(null);
  const at = ZOOMS.indexOf(zoom);
  // What was in the middle stays in the middle.
  const zoomTo = z => { const b = box.current; middle.current = [(b.scrollLeft + b.clientWidth / 2) / b.scrollWidth, (b.scrollTop + b.clientHeight / 2) / b.scrollHeight]; setZoom(z); };
  useLayoutEffect(() => { const b = box.current; if (middle.current) b.scrollTo(middle.current[0] * b.scrollWidth - b.clientWidth / 2, middle.current[1] * b.scrollHeight - b.clientHeight / 2); }, [zoom]);
  return (
    <>
      <div ref={box} className={`pv${zoom === 1 ? ' fit' : ''}${short ? ' short' : ''}${compact ? ' compact' : ''}`} role="group" aria-label="Picture. Scroll to move it when zoomed in." tabIndex={0}>
        <img src={src} alt={name} style={size ? { '--ratio': size.w / size.h, '--own': `${size.w}px`, '--zoom': zoom } : { visibility: 'hidden', width: 0 }}
          onLoad={e => setSize({ w: e.target.naturalWidth, h: e.target.naturalHeight })} onError={onBroken} />
      </div>
      <div className="pvz">
        <button type="button" className="ib sm" aria-label="Zoom out" disabled={at === 0} onClick={() => zoomTo(ZOOMS[at - 1])}><Icon n="minus" s /></button>
        <span className="sub sm num" aria-live="polite">{zoom === 1 ? 'Fit' : `${zoom * 100}%`}</span>
        <button type="button" className="ib sm" aria-label="Zoom in" disabled={at === ZOOMS.length - 1} onClick={() => zoomTo(ZOOMS[at + 1])}><Icon n="plus" s /></button>
      </div>
    </>
  );
}
