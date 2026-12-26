import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { request } from '../api';
import { useAuth } from '../auth';
import { API } from '../constant';
import { useStore } from '../store';
import { openFile, uploadPhoto } from '../uploads';
import { Avatar, Icon } from '../ui';
import FilePreview from './FilePreview';
import PhotoDialog from './PhotoDialog';

// The large photo on a patient's or employee's page. owner is { patientId } or { employeeId }.
// canEdit adds the camera button. A click on the photo shows it larger, which is not logged.
export default function ProfilePhoto({ name, sub, src, owner, canEdit, note }) {
  const { user, refresh } = useAuth(); const { toast } = useStore(); const client = useQueryClient(); const [open, setOpen] = useState(false); const [opening, setOpening] = useState(null);
  // The link of a patient's photo works for a few minutes, so a page that was open for longer needs a new one.
  const view = () => setOpening(openFile(async () => (owner.patientId ? request(API.DOCUMENTS.PATIENT_PHOTO(owner.patientId)) : { url: src })));
  const save = async file => {
    await uploadPhoto(owner, file);
    client.invalidateQueries(); if (owner.employeeId === user.employeeId) refresh(); // The top bar shows this photo too.
    toast('Photo saved', name); setOpen(false);
  };
  return (
    <div className="ph-av">
      <Avatar name={name} src={src} tone="xl b" onOpen={view} />
      {canEdit && <button type="button" className="cam" aria-label={src ? 'Change photo' : 'Add photo'} onClick={() => setOpen(true)}><Icon n="camera" s /></button>}
      {opening && <FilePreview title={name} sub={owner.patientId ? 'Patient photo' : 'Employee photo'} opening={opening} onClose={() => setOpening(null)} />}
      {open && <PhotoDialog title={owner.patientId ? 'Patient photo' : 'Employee photo'} sub={sub} note={note} onSave={save} onClose={() => setOpen(false)} />}
    </div>
  );
}
