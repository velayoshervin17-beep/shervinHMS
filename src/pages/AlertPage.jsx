import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { request } from '../api';
import { Can, useAuth } from '../auth';
import { API } from '../constant';
import { ALERT_CATEGORY, bedLabel } from '../format';
import { useStore } from '../store';
import { fullDateTime } from '../time';
import { Badge, Card, Empty, Field, PageHead } from '../ui';

const STATUS = { NEW: 'New', ACKNOWLEDGED: 'Acknowledged', UNDER_REVIEW: 'Under Review', RESOLVED: 'Resolved' };
const FLOW = Object.keys(STATUS);

// One alert from the backend. A notification about an alert opens this page.
export default function AlertPage() {
  const { id } = useParams(); const { can } = useAuth(); const { toast } = useStore(); const client = useQueryClient();
  const [al, setAl] = useState(null); const [error, setError] = useState(null); const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    setAl(null); setError(null);
    request(API.PATIENT_ALERTS.DETAIL(id)).then(a => current && setAl(a)).catch(e => current && setError(e));
    return () => { current = false; };
  }, [id, attempt]);

  if (error) return error.status === 404 || error.status === 400
    ? <Empty icon="bell" title="Alert not found" body="It may have been removed." />
    : <Empty icon="alert" title="The alert did not load" body={error.message} action={<button className="btn" onClick={() => setAttempt(attempt + 1)}>Try again</button>} />;
  if (!al) return <div className="loading">Loading alert…</div>;

  const send = async (path, done, needText) => {
    if (needText && !text.trim()) return setErr('Write the response or action first');
    setBusy(true); setErr('');
    try {
      setAl(await request(path, { method: 'POST', body: needText ? { note: text.trim() } : undefined })); client.invalidateQueries();
      setText(''); toast(done);
    } catch (e) {
      setErr(e.message);
      if (e.status === 409) request(API.PATIENT_ALERTS.DETAIL(id)).then(setAl).catch(() => {}); // someone else moved it on
    } finally { setBusy(false); }
  };
  const idx = FLOW.indexOf(al.status); const open = al.status !== 'RESOLVED';
  const details = [['Description', al.description], ['Observed symptoms', al.symptoms], ['Vital signs', al.vitals], ['Actions already taken', al.actionsTaken], ['Notes', al.notes],
    ['Reported by', `${al.reportedBy} · ${fullDateTime(al.reportedAt)}`], ['Responsible physician', al.responsibleDoctor], ['Status', <Badge key="s" s={STATUS[al.status]} />]];
  return (
    <>
      <PageHead title={ALERT_CATEGORY[al.category] || al.category} sub={`${al.patientName} · ${bedLabel(al.location)}`}>{al.urgent && <Badge s="Urgent" />}<Can module="ADMISSIONS"><Link className="btn" to={`/inpatients/${al.admissionId}`}>Open admission</Link></Can></PageHead>
      <div className="flow">{FLOW.map((s, i) => <div key={s} className={`fs ${i < idx || !open ? 'done' : i === idx ? 'cur' : ''}`}><b>{STATUS[s]}</b></div>)}</div>
      <Card title="Concern"><dl className="kv">{details.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl></Card>
      {open && <Card title="Next step"><div className="col">
        {al.status === 'NEW' && (can('PATIENT_ALERTS', 'MANAGE')
          ? <div><button className="btn p" disabled={busy} onClick={() => send(API.PATIENT_ALERTS.ACKNOWLEDGE(id), 'Alert acknowledged')}>Acknowledge</button></div>
          : <div className="sub">Waiting for the physician or supervisor to acknowledge.</div>)}
        {al.status === 'NEW' && err && <div className="al bad" role="alert">{err}</div>}
        {al.status !== 'NEW' && (can('PATIENT_ALERTS', 'WRITE') ? <>
          <Field label="Response or action taken" error={err}><textarea className="in" aria-label="Response or action taken" value={text} onChange={e => setText(e.target.value)} /></Field>
          <div className="row"><button className="btn" disabled={busy} onClick={() => send(API.PATIENT_ALERTS.RESPONSES(id), 'Response saved', true)}>Save, keep under review</button>
            <button className="btn p" disabled={busy} onClick={() => send(API.PATIENT_ALERTS.RESOLVE(id), 'Alert resolved', true)}>Save and resolve</button></div>
        </> : <div className="sub">The care team is working on this alert.</div>)}
      </div></Card>}
      <Card title="Timeline"><div className="tlx">{al.events.map((e, i) => <div key={i} className="tli"><span className="t">{fullDateTime(e.at)}</span><span className="d">•</span><div><b className="sm">{e.by}</b><div className="sm">{e.description}</div></div></div>)}</div></Card>
      <div className="hint">The system records and routes concerns. It does not suggest diagnoses or treatment.</div>
    </>
  );
}
