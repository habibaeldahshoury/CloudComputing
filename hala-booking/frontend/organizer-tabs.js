import { request } from '../../common/frontend/js/api.js';
import { esc, statusBadge, emptyState, toast, formValue, isCurrent } from '../../common/frontend/js/ui.js';

export async function renderBookingsTab(container, drive, ctx, refresh) {
  container.innerHTML = '<div class="loading-screen">Loading bookings…</div>';
  try {
    const data = await request('booking', 'GET', `/api/bookings?driveId=${encodeURIComponent(drive.id)}`);
    if (!isCurrent(ctx)) return;
    container.innerHTML = data.count ? `<div class="table-wrap"><table><thead><tr><th>Donor</th><th>Slot</th><th>Status</th><th></th></tr></thead><tbody>
      ${data.bookings.map((booking) => `<tr><td>${esc(booking.donorName)}<br><span class="small muted">${esc(booking.bloodType || '')}</span></td>
        <td>${esc(booking.startTime)} – ${esc(booking.endTime)}</td><td>${statusBadge(booking.status)}</td>
        <td>${booking.status === 'confirmed' ? `<div class="card-actions">
          <button class="btn btn-primary btn-small" data-check="${esc(booking.id)}" data-outcome="attended">Attended</button>
          <button class="btn btn-light btn-small" data-check="${esc(booking.id)}" data-outcome="no_show">No-show</button></div>` : '—'}</td></tr>`).join('')}
      </tbody></table></div>` : emptyState('No bookings yet', 'Donors will appear here after they book a slot.');
    container.querySelectorAll('[data-check]').forEach((button) => { button.onclick = async () => {
      try {
        await request('booking', 'PATCH', `/api/bookings/${button.dataset.check}/check-in`, { body: { outcome: button.dataset.outcome } });
        if (!isCurrent(ctx)) return;
        toast(button.dataset.outcome === 'attended' ? 'Attendance and donation recorded.' : 'Marked as no-show.', 'success');
        await refresh();
      } catch (error) { toast(error.message, 'error'); }
    }; });
  } catch (error) {
    if (isCurrent(ctx)) container.innerHTML = `<div class="alert alert-error">${esc(error.message)}</div>`;
  }
}

export async function renderEmailsTab(container, drive, ctx) {
  container.innerHTML = `<div class="alert alert-info">Send a reminder to everyone booked for a chosen date. Duplicate sends are prevented by the database.</div>
    <form id="reminderForm" class="field"><label>Reminder date</label><input name="date" type="date" value="${drive.date}" required />
    <button class="btn btn-primary mt" type="submit">Send reminder emails</button></form><div id="reminderOut" class="mt"></div>`;
  container.querySelector('#reminderForm').onsubmit = async (event) => {
    event.preventDefault();
    try {
      const result = await request('booking', 'POST', '/api/reminders/send', { body: { date: formValue(event.currentTarget, 'date') } });
      if (!isCurrent(ctx)) return;
      toast(`Reminders: ${result.sent} sent, ${result.skipped} skipped, ${result.failed} failed.`, 'success');
    } catch (error) { toast(error.message, 'error'); }
  };
  try {
    const log = await request('booking', 'GET', '/api/reminders');
    if (!isCurrent(ctx)) return;
    container.querySelector('#reminderOut').innerHTML = log.count ? `<div class="table-wrap"><table><thead><tr><th>To</th><th>Type</th><th>Status</th></tr></thead><tbody>
      ${log.reminders.slice(0, 12).map((row) => `<tr><td>${esc(row.to)}</td><td>${esc(row.type)}</td><td>${statusBadge(row.status)}</td></tr>`).join('')}
      </tbody></table></div>` : emptyState('No emails yet', 'Confirmations and reminders are logged here.');
  } catch (error) {
    if (isCurrent(ctx)) container.querySelector('#reminderOut').innerHTML = `<div class="alert alert-error">${esc(error.message)}</div>`;
  }
}
