import { request } from '../../common/frontend/js/api.js';
import { esc, formatDate, statusBadge, emptyState, toast, confirmDialog, isCurrent } from '../../common/frontend/js/ui.js';
import { locationText } from '../../habiba-drive/frontend/areas.js';

export async function renderDriveDetail(root, ctx) {
  if (!isCurrent(ctx)) return;
  const id = ctx.params.id;
  root.innerHTML = `<section class="section"><a class="small" href="#/drives">← All drives</a>
    <div id="driveDetail"><div class="loading-screen">Loading drive…</div></div></section>`;
  try {
    const drive = await request('drive', 'GET', `/api/drives/${encodeURIComponent(id)}`, { auth: false });
    if (!isCurrent(ctx)) return;
    const map = Number.isFinite(drive.lat) && Number.isFinite(drive.lon)
      ? `<a class="btn btn-light btn-small" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${drive.lat}&mlon=${drive.lon}#map=16/${drive.lat}/${drive.lon}">Open map (OpenStreetMap)</a>` : '';
    root.querySelector('#driveDetail').innerHTML = `<div class="panel">
      <div class="panel-title"><div><h2>${esc(drive.title)}</h2><p class="muted">${statusBadge(drive.status)} · ${esc(locationText(drive))}</p></div>${map}</div>
      <div class="kv">
        <div><span>Date</span><strong>${formatDate(drive.date)}</strong></div>
        <div><span>Venue</span><strong>${esc(drive.venue)}</strong></div>
        <div><span>Organizer</span><strong>${esc(drive.organizerName || '—')}</strong></div>
      </div>
      <p class="mt">${esc(drive.description || 'No description provided.')}</p>
    </div>
    <div class="panel mt"><div class="panel-title"><h3>Available time slots</h3><span class="muted small">Seat counts update after every booking.</span></div>
      ${drive.slots && drive.slots.length ? `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Seats</th><th>Action</th></tr></thead><tbody>
        ${drive.slots.map((slot) => `<tr>
          <td><strong>${esc(slot.startTime)} – ${esc(slot.endTime)}</strong></td>
          <td>${Math.max(0, slot.capacity - slot.booked)} / ${slot.capacity} free</td>
          <td>${drive.status === 'scheduled'
            ? `<button class="btn btn-primary btn-small" data-book="${esc(slot.id)}" ${ctx.user && ctx.user.role === 'donor' ? '' : 'disabled'}>Book seat</button>`
            : '<span class="muted">Drive closed</span>'}</td></tr>`).join('')}
        </tbody></table></div>${ctx.user && ctx.user.role === 'donor' ? '' : infoText()}` : emptyState('No slots yet', 'The organizer has not added time slots to this drive.')}
    </div>`;

    root.querySelectorAll('[data-book]').forEach((button) => {
      button.onclick = async () => {
        const okPrompt = await confirmDialog('Reserve this seat?', 'We will check your eligibility and hold the seat for you.', 'Book seat');
        if (!okPrompt) return;
        button.disabled = true;
        try {
          await request('booking', 'POST', '/api/bookings', { body: { driveId: drive.id, slotId: button.dataset.book } });
          if (!isCurrent(ctx)) return;
          toast('Seat booked. Check your email for the confirmation.', 'success');
          await renderDriveDetail(root, ctx);
        } catch (error) {
          toast(error.message, 'error');
          button.disabled = false;
        }
      };
    });
  } catch (error) {
    if (!isCurrent(ctx)) return;
    root.querySelector('#driveDetail').innerHTML = `<div class="alert alert-error">${esc(error.message)}</div>`;
  }
}

function infoText() {
  return '<p class="small muted mt">Log in with a donor account to book a seat.</p>';
}
