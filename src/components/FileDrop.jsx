import { useRef, useState } from 'react';
import { Icon } from '../ui';

// A box to drop files on, with a button that does the same. onFiles gets a list with at least one file.
export default function FileDrop({ title, text, button, rule, multiple, disabled, onFiles }) {
  const input = useRef(null); const [over, setOver] = useState(false);
  const take = files => { const list = [...files]; if (list.length && !disabled) onFiles(multiple ? list : list.slice(0, 1)); };
  return (
    <div className={`drop${over ? ' over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
      <span className="ic navy"><Icon n="upload" s /></span><div className="nm">{title}</div><div className="sub sm">{text}</div>
      <button type="button" className="btn sm" disabled={disabled} onClick={() => input.current.click()}>{button}</button>
      <input ref={input} type="file" hidden accept={rule.types.join()} multiple={multiple} onChange={e => { take(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
