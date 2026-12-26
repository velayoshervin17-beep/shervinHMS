import { useEffect, useState } from 'react';
import { request } from './api';
import { API } from './constant';

// Photos, ID pictures and documents go straight from the browser to storage with links from the backend.
// Three steps: ask for links, send each file, then tell the backend, which checks what arrived.

const MB = 1024 * 1024;
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
const NAMES = { 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP', 'application/pdf': 'PDF' };

// The same limits as the backend (app.storage) and the storage buckets.
export const PHOTO = { max: 2 * MB, types: IMAGES, text: 'JPEG, PNG or WebP. It is cropped and made smaller to fit the 2 MB limit.' };
export const PICTURE = { max: 15 * MB, types: IMAGES, text: 'JPEG, PNG or WebP, up to 15 MB' };
export const FILE = { max: 15 * MB, types: [...IMAGES, 'application/pdf'], text: 'PDF, JPEG, PNG or WebP, up to 15 MB each' };
export const MAX_FILES = 10;

const extension = file => file.name.split('.').pop().toLowerCase();
const typeOf = file => file.type || TYPES[extension(file)] || '';

export const fileSize = bytes => (bytes < 1024 ? `${bytes} bytes` : bytes < MB ? `${Math.round(bytes / 1024)} KB` : `${(bytes / MB).toFixed(1)} MB`);
export const fileKind = contentType => NAMES[contentType] || 'File';

// Why this file cannot be used, or null. rule is PICTURE or FILE.
export function fileProblem(file, rule) {
  if (!rule.types.includes(typeOf(file))) {
    if (/^docx?$/.test(extension(file))) return 'Word files are not accepted. Save it as a PDF first.';
    return rule === FILE ? 'Only PDF, JPEG, PNG and WebP files are accepted.' : 'Only JPEG, PNG and WebP pictures are accepted.';
  }
  if (!file.size) return 'This file is empty.';
  return file.size > rule.max ? `This file is ${fileSize(file.size)}. The limit is ${rule.max / MB} MB.` : null;
}

// XMLHttpRequest and not fetch, because only it tells how much has been sent. No cookie or token of HMS goes along.
function sendFile(link, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open(link.method, link.url);
    Object.entries(link.headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error('Storage did not accept this file. It was not saved.')));
    xhr.onerror = () => reject(new Error('The connection was lost. This file was not saved.'));
    xhr.send(file);
  });
}

// An address to show a chosen picture that is only in the browser so far.
export function useObjectUrl(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => { if (!file) { setUrl(null); return undefined; } const made = URL.createObjectURL(file); setUrl(made); return () => URL.revokeObjectURL(made); }, [file]);
  return url;
}

// One opening of a file. Make it in the click and not in an effect: every call of ask is one entry in the audit log.
// ask gives { url }. load() gives the file itself, so it is still shown after its link stopped working. Calling load() twice reads it once.
export function openFile(ask, contentType) {
  let link = null; let running = null;
  const read = async () => {
    link ??= await ask();
    if (!link.url) throw new Error('This file is no longer here.');
    let res; let blob;
    try { res = await fetch(link.url, { credentials: 'omit' }); blob = await res.blob(); } catch { throw new Error('The file did not arrive. Check your connection and try again.'); }
    // The link has expired or was refused, so the next try needs a new one.
    if (!res.ok) { link = null; throw new Error('File storage did not give this file. Try again in a moment.'); }
    // Shown under the address of HMS, so it must never be read as anything but a picture or PDF.
    const type = contentType || blob.type.split(';')[0];
    if (!FILE.types.includes(type)) throw new Error('This kind of file cannot be shown here.');
    return blob.slice(0, blob.size, type);
  };
  return { load: () => { running ??= read(); return running; }, reset: () => { running = null; } };
}

// The file of an opening once it has arrived: { blob, url, error, retry }. A dialog keeps the same opening until it closes.
export function useOpenedFile(opening) {
  const [state, setState] = useState({}); const [tries, setTries] = useState(0); const url = useObjectUrl(state.blob);
  useEffect(() => {
    if (!opening) return undefined;
    let here = true;
    opening.load().then(blob => here && setState({ blob }), e => here && setState({ error: e.message }));
    return () => { here = false; };
  }, [opening, tries]);
  return { ...state, url, retry: () => { opening.reset(); setState({}); setTries(n => n + 1); } };
}

const askLinks = (owner, files, admissionId) => request(API.DOCUMENTS.UPLOADS, { method: 'POST', body: {
  ...owner, admissionId, files: files.map(({ type, file }) => ({ type, fileName: file.name, contentType: typeOf(file), size: file.size })),
} });

// The answer may be lost on a bad connection. Asking again is safe and does not save or log twice.
async function complete(owner, batchId, tries = 3) {
  try {
    return await request(API.DOCUMENTS.COMPLETE(batchId), { method: 'POST', body: owner });
  } catch (e) {
    if (tries <= 1 || (e.status && e.status < 500)) throw e;
    await new Promise(done => setTimeout(done, 1500));
    return complete(owner, batchId, tries - 1);
  }
}

// owner is { patientId } or { employeeId }. files is a list of { type, file }.
// Returns one { saved, problem } for each file, in the same order. onProgress(index, part) gives 0 to 1.
export async function uploadFiles({ owner, admissionId, files, onProgress }) {
  const { batchId, files: links } = await askLinks(owner, files, admissionId);
  const problems = []; let next = 0;
  // Three at a time, so many large files do not block each other on a slow connection.
  const worker = async () => {
    while (next < files.length) {
      const i = next; next += 1;
      await sendFile(links[i], files[i].file, part => onProgress?.(i, part)).catch(e => { problems[i] = e.message; });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  const result = await complete(owner, batchId);
  return links.map(({ documentId }, i) => { const { saved, problem } = result.files.find(f => f.documentId === documentId); return { saved, problem: saved ? null : problems[i] || problem }; });
}

export async function uploadPhoto(owner, file) {
  const [result] = await uploadFiles({ owner, files: [{ type: owner.patientId ? 'PATIENT_PHOTO' : 'EMPLOYEE_PHOTO', file }] });
  if (!result.saved) throw new Error(result.problem);
}

// Sends a picture of an ID. It is saved only when the ID itself is saved with this document ID.
export async function sendIdPicture(patientId, file) {
  const { files: [link] } = await askLinks({ patientId }, [{ type: 'PATIENT_ID', file }]);
  await sendFile(link, file);
  return link.documentId;
}
