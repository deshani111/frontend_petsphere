'use client';

import { useCallback, useEffect, useState } from 'react';
import styles from './page.module.css';

const currency = value => `Rs. ${Number(value || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FinancePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [sitterId, setSitterId] = useState('');
  const [payoutStatus, setPayoutStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const load = useCallback(async () => {
    try {
      const query = new URLSearchParams({ ...(sitterId ? { sitterId } : {}), ...(payoutStatus ? { payoutStatus } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
      const response = await fetch(`/api/admin/finance?${query}`, { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw Error(payload.message || 'Unable to load finance records.');
      setData(payload); setError('');
    } catch (cause) { setError(cause.message); }
  }, [sitterId, payoutStatus, from, to]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  async function submit(path, method, body) {
    setBusy(true); setError(''); setSuccess('');
    try {
      const response = await fetch(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok) throw Error(payload.message || 'Action failed.');
      await load();
      setSuccess('Finance record updated.');
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }
  const summary = data?.summary;
  return <main className={styles.page}>
    <header><h1>Finance operations</h1><p>Verified owner payments, sitter balances, manual bank transfers, disputes and PayHere refund records.</p></header>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {success && <p role="status" className={styles.success}>{success}</p>}
    {!data && !error && <p>Loading finance records…</p>}
    {summary && <>
      {(summary.unledgeredPayments > 0 || summary.legacyCompletions > 0) && <p className={styles.error} role="status">Historical data needs review: {summary.unledgeredPayments} verified payment(s) have no commission snapshot, and {summary.legacyCompletions} completed booking(s) have no recorded completion time. These are excluded from payout eligibility until reconciled.</p>}
      <section className={styles.metrics} aria-label="Finance overview">
        {Object.entries({ 'Owner payments': summary.ownerPayments, 'Platform commissions': summary.platformCommissions, 'Sitter earnings': summary.sitterEarnings, 'Pending earnings': summary.pending, 'Available earnings': summary.available, 'On hold': summary.onHold, 'Bank payouts': summary.paidOut, 'Confirmed refunds': summary.refunded }).map(([label, value]) => <article key={label}><small>{label}</small><strong>{currency(value)}</strong></article>)}
      </section>
      <label className={styles.filter}>Filter by sitter ID <input value={sitterId} onChange={event => setSitterId(event.target.value.replace(/\D/g, ''))} placeholder="All sitters" /></label>
      <div className={styles.filter}>Payout history: <label>Status <select value={payoutStatus} onChange={event => setPayoutStatus(event.target.value)}><option value="">All</option>{['REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'].map(value => <option key={value}>{value}</option>)}</select></label><label> From <input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label><label> To <input type="date" value={to} onChange={event => setTo(event.target.value)} /></label></div>
      <section className={styles.panel}><h2>Earnings and payout eligibility</h2>
        {!data.earnings.length ? <p>No verified payment earnings yet.</p> : <div className={styles.scroll}><table><thead><tr><th>Booking / payment</th><th>Sitter</th><th>Owner paid</th><th>Commission</th><th>Gateway fee</th><th>Sitter balance</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {data.earnings.map(row => <tr key={row.earning_id}><td>#{row.booking_id}<small>{row.payment.gateway_payment_id}</small></td><td>{row.pet_sitter.users.first_name} {row.pet_sitter.users.last_name}<small>{row.pet_sitter.users.email}</small></td><td>{currency(row.gross_amount)}</td><td>{currency(row.commission_amount)} <small>{(row.commission_bps / 100).toFixed(2)}%</small></td><td>{row.gateway_fee == null ? 'Unknown' : currency(row.gateway_fee)}</td><td>{currency(Number(row.sitter_amount) - Number(row.earning_adjustment))}</td><td>{row.status}</td><td><button disabled={busy} onClick={() => { const gatewayFee = prompt('PayHere gateway fee (LKR)', row.gateway_fee ?? '0.00'); const otherCharges = prompt('Other charges (LKR)', row.other_charges ?? '0.00'); if (gatewayFee != null && otherCharges != null) submit(`/api/admin/earnings/${row.earning_id}/charges`, 'PATCH', { gatewayFee, otherCharges }); }}>Record charges</button>{row.status === 'AVAILABLE' && !data.payouts.some(p => ['REQUESTED','PROCESSING','COMPLETED'].includes(p.status) && p.earning_id === row.earning_id) && <button disabled={busy} onClick={() => submit('/api/admin/payouts', 'POST', { earningId: row.earning_id })}>Create payout</button>}</td></tr>)}
        </tbody></table></div>}
      </section>
      <section className={styles.panel}><h2>Manual bank payouts</h2><p>Record a transfer only after sending it through your bank.</p>
        {!data.payouts.length ? <p>No payout records yet.</p> : <div className={styles.scroll}><table><thead><tr><th>ID</th><th>Sitter</th><th>Amount</th><th>Status</th><th>Reference</th><th>Action</th></tr></thead><tbody>{data.payouts.map(row => <tr key={row.payout_id}><td>#{row.payout_id}</td><td>#{row.sitter_id}</td><td>{currency(row.amount)}</td><td>{row.status}</td><td>{row.bank_reference || '—'}</td><td>{['REQUESTED', 'PROCESSING'].includes(row.status) && <><button disabled={busy} onClick={() => submit(`/api/admin/payouts/${row.payout_id}`, 'PATCH', { status: 'PROCESSING' })}>Processing</button><button disabled={busy} onClick={() => { const bankReference = prompt('Bank transfer reference'); const transferDate = prompt('Actual transfer date (YYYY-MM-DD)'); if (bankReference && transferDate) submit(`/api/admin/payouts/${row.payout_id}`, 'PATCH', { status: 'COMPLETED', bankReference, transferDate }); }}>Confirm transfer</button></>}</td></tr>)}</tbody></table></div>}
      </section>
      <section className={styles.panel}><h2>Disputes</h2>
        {!data.disputes.length ? <p>No disputes yet.</p> : <div className={styles.scroll}><table><thead><tr><th>Booking</th><th>Reason and evidence</th><th>Sitter response</th><th>Status</th><th>Decision</th></tr></thead><tbody>{data.disputes.map(row => <tr key={row.dispute_id}><td>#{row.booking_id}<small>Payment #{row.payment_id}</small></td><td>{row.reason}<small>{row.description}</small><small>{Array.isArray(row.evidence) && row.evidence.join(', ')}</small></td><td>{row.sitter_response || 'Awaiting response'}</td><td>{row.status}</td><td>{['OPEN', 'UNDER_REVIEW'].includes(row.status) && <><button disabled={busy} onClick={() => { const notes = prompt('Resolution notes'); if (notes) submit(`/api/admin/disputes/${row.dispute_id}`, 'PATCH', { decision: 'REJECT', notes }); }}>Reject</button><button disabled={busy} onClick={() => { const notes = prompt('Refund reason and resolution notes'); const amount = prompt('Refund amount (LKR)'); if (notes && amount) submit(`/api/admin/disputes/${row.dispute_id}`, 'PATCH', { decision: 'REFUND', notes, amount }); }}>Approve refund</button></>}</td></tr>)}</tbody></table></div>}
      </section>
      <section className={styles.panel}><h2>PayHere refunds</h2><p>Approved refunds must be processed in the PayHere merchant dashboard. Record the gateway reference only after PayHere confirms the refund.</p>
        <form onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); submit('/api/admin/refunds', 'POST', Object.fromEntries(form)); event.currentTarget.reset(); }} className={styles.form}><input name="paymentId" required placeholder="Verified payment ID" /><input name="amount" required placeholder="Amount (LKR)" /><input name="reason" required placeholder="Refund reason" /><button disabled={busy}>Approve manual refund</button></form>
        {!data.refunds.length ? <p>No refund requests yet.</p> : <div className={styles.scroll}><table><thead><tr><th>ID</th><th>Payment</th><th>Amount</th><th>Reason</th><th>Status</th><th>PayHere reference</th><th>Action</th></tr></thead><tbody>{data.refunds.map(row => <tr key={row.refund_id}><td>#{row.refund_id}</td><td>#{row.payment_id}</td><td>{currency(row.amount)}</td><td>{row.reason}</td><td>{row.status}</td><td>{row.gateway_reference || '—'}</td><td>{['APPROVED', 'PROCESSING'].includes(row.status) && <>{row.status === 'APPROVED' && <button disabled={busy} onClick={() => submit(`/api/admin/refunds/${row.refund_id}`, 'PATCH', { status: 'PROCESSING' })}>Processing in PayHere</button>}<button disabled={busy} onClick={() => { const gatewayReference = prompt('Confirmed PayHere refund reference'); if (gatewayReference) submit(`/api/admin/refunds/${row.refund_id}`, 'PATCH', { status: 'COMPLETED', gatewayReference }); }}>Record confirmed refund</button><button disabled={busy} onClick={() => { const notes = prompt('Failure notes'); if (notes) submit(`/api/admin/refunds/${row.refund_id}`, 'PATCH', { status: 'FAILED', notes }); }}>Mark failed</button></>}</td></tr>)}</tbody></table></div>}
      </section>
    </>}
  </main>;
}
