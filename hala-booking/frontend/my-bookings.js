import { request } from '../../common/frontend/js/api.js';
import { esc, formatDate, statusBadge, emptyState, toast, confirmDialog, isCurrent } from '../../common/frontend/js/ui.js';

export async function renderBookings(root, ctx) {
  root.innerHTML = `<section class="section"><div class="panel-title"><div><h2>My bookings</h2>
    <p class="muted">Live from the Booking service. Cancelling releases your seat immediately.</p></div>
    <a class="btn btn-light btn-small" href="#/drives">Find another drive</a></div>
    <div id="bookingsBody"><div class="loading-screen">Loading bookings…</div></div></section>`;
  try {
    const data = await request('booking', 'GET', '/api/bookings/mine');
    if (!isCurrent(ctx)) return;
    root.querySelector('#bookingsBody').innerHTML = data.count
      ? `<div class="panel table-wrap"><table><thead><tr><th>Drive</th><th>Date & time</th><th>Status</th><th></th></tr></thead><tbody>
        ${data.bookings.map((booking) => `<tr>
          <td><strong>${esc(booking.driveTitle)}</strong><br><span class="small muted">${esc(booking.venue)}</span></td>
          <td>${formatDate(booking.driveDate)}<br><span class="small muted">${esc(booking.startTime)} – ${esc(booking.endTime)}</span></td>
          <td>${statusBadge(booking.status)}</td>
          <td>${booking.status === 'confirmed'
            ? `<button class="btn btn-danger btn-small" data-cancel="${esc(booking.id)}">Cancel</button>` : '—'}</td></tr>`).join('')}
        </tbody></table></div>`
      : emptyState('No bookings yet', 'Browse the drives and reserve a time slot to see it here.', '<a class="btn btn-primary" href="#/drives">Find a drive</a>');

    root.querySelectorAll('[data-cancel]').forEach((button) => {
      button.onclick = async () => {
        const confirmed = await confirmDialog('Cancel this booking?', 'Your seat will be released for another donor.', 'Cancel booking');
        if (!confirmed) return;
        button.disabled = true;
        try {
          await request('booking', 'POST', `/api/bookings/${encodeURIComponent(button.dataset.cancel)}/cancel`, { body: {} });
          if (!isCurrent(ctx)) return;
          toast('Booking cancelled. The seat is available again.', 'success');
          await renderBookings(root, ctx);
        } catch (error) { toast(error.message, 'error'); button.disabled = false; }
      };
    });
  } catch (error) {
    if (!isCurrent(ctx)) return;
    root.querySelector('#bookingsBody').innerHTML = `<div class="alert alert-error">${esc(error.message)}</div>`;
  }
}
