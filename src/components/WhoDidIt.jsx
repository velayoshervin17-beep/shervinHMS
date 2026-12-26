import { useId, useState } from 'react';
import { useAuth } from '../auth';

export const ME = 'me';
export const isMine = (task, user) => task.assignedNurses.some(n => n.nurseProfileId === user.nurseProfileId);
export const otherNurses = (task, user) => task.assignedNurses.filter(n => n.nurseProfileId !== user.nurseProfileId);

// The choice made so far. A nurse's own patients, and patients without a nurse, start with "me". Everyone else has to choose.
export function whoDid(task, user, choice) {
  const others = otherNurses(task, user);
  if (choice === ME || others.some(n => n.nurseProfileId === choice)) return choice;
  return isMine(task, user) || !others.length ? ME : null;
}
export const whoBody = who => (who === ME ? { byMe: true } : { nurseProfileId: who });

// Asks who did the work, so that typing it in for another nurse does not put the wrong name on it. The task tells whose patient it is.
export default function WhoDidIt({ task, value, onChange, error, several }) {
  const { user } = useAuth(); const [open, setOpen] = useState(false); const name = useId();
  const mine = isMine(task, user); const others = otherNurses(task, user); const them = several ? 'these tasks' : 'this task';
  if (mine && !open && value === ME) return others.length > 0 && <div className={`did quiet${several ? ' strip' : ''}`}><span>Done by <b>you</b></span><button type="button" className="btn sm" onClick={() => setOpen(true)}>Another nurse did {several ? 'these' : 'this'}</button></div>;
  const option = (id, title, sub) => <label key={id} className={`radio${value === id ? ' on' : ''}`}><input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} /><span><b>{title}</b><small>{sub}</small></span></label>;
  return (
    <fieldset className={`did${several ? ' strip' : ''}${error ? ' miss' : ''}`} aria-describedby={`${name}-help`}>
      <legend className="sr">Who did {them}{several && ` for ${task.patientName}`}?</legend>
      <div className="lab" aria-hidden="true">Who did {them}?<span className="req"> *</span></div>
      <div className="sub sm" id={`${name}-help`}>{!mine && (others.length ? 'This patient is not assigned to you. ' : 'No nurse is assigned to this patient. ')}If a task was not done, choose the nurse who was going to do it.</div>
      <div className="didq">
        {others.map(n => option(n.nurseProfileId, n.name, mine ? 'Also assigned to this patient' : 'Assigned nurse. I am only entering it.'))}
        {option(ME, `Me, ${user.displayName}`, several ? 'I did them' : 'I did it for this patient')}
      </div>
      {error && <span className="em" role="alert">{error}</span>}
    </fieldset>
  );
}
