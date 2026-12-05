'use client';
import { useState } from 'react';
import type { BookingView } from '../../../../../lib/booking-api';

export function DisputeForm({ booking }: { booking: BookingView }) {
  const payment = booking.payments?.find(item => item.status === 'completed');
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('NO_SHOW');
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  if (!payment || !['in_progress', 'completed'].includes(booking.status)) return null;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/owner/disputes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bookingId: booking.id, paymentId: payment?.id, reason, description, evidence: evidence.split('\n').map(item => item.trim()).filter(Boolean) }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.message || 'Could not submit complaint.');
      setMessage('Your complaint was submitted for review. The related sitter earnings are on hold.'); setOpen(false);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not submit complaint.'); }
    finally { setBusy(false); }
  }
  return <section style={{ marginTop: 16, padding: 18, border: '1px solid #e4d7d7', borderRadius: 12 }}>
    <h2 style={{ marginTop: 0, fontSize: '1rem' }}>Report a service problem</h2>
    <p>If the care was not provided as agreed, tell us during the dispute period.</p>
    {message && <p role="status">{message}</p>}
    {!open ? <button type="button" onClick={() => setOpen(true)}>Open complaint form</button> :
      <form onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
        <label>Reason <select value={reason} onChange={event => setReason(event.target.value)}><option value="NO_SHOW">Sitter did not arrive</option><option value="REFUSED_SERVICE">Service refused</option><option value="PARTIAL_SERVICE">Only part of service provided</option><option value="NOT_AS_AGREED">Service not as agreed</option><option value="OTHER">Other</option></select></label>
        <label>What happened? <textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={4000} required rows={4} /></label>
        <label>Evidence references, one per line <textarea value={evidence} onChange={event => setEvidence(event.target.value)} rows={2} placeholder="Links or attachment references" /></label>
        <button disabled={busy}>{busy ? 'Submitting…' : 'Submit complaint'}</button>
      </form>}
  </section>;
}
