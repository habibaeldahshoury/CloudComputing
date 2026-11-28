import { request } from '../../common/frontend/js/api.js';
import { esc, formatDate, statusBadge, emptyState, toast, isCurrent } from '../../common/frontend/js/ui.js';
import { loadAreas, areaOptions, locationText } from './areas.js';

const FILTERS = ['area', 'dateFrom', 'dateTo', 'near', 'radius'];

function driveCard(drive) {
  const seats = (drive.slots || []).reduce((total, slot) => total + Math.max(0, slot.capacity - slot.booked), 0);
  return `<article class="card">
    <div class="card-meta">${statusBadge(drive.status)}<span>${esc(locationText(drive))}</span>
      ${drive.distanceKm !== undefined ? `<span>📏 ${esc(drive.distanceKm)} km away</span>` : ''}</div>
    <h3>${esc(drive.title)}</h3>
    <p>${esc(drive.description || 'Donation drive open for bookings.')}</p>
    <div class="card-meta"><span>📅 ${formatDate(drive.date)}</span><span>📍 ${esc(drive.venue)}</span><span>🪑 ${seats} seats</span></div>
    <a class="btn btn-primary btn-small" href="#/drives/${encodeURIComponent(drive.id)}">View time slots</a>
  </article>`;
}

export async function renderDrives(root, ctx) {
  const q = ctx.query;
  let areas = [];
  try { areas = await loadAreas(); } catch (error) { toast(`Could not load Cairo areas: ${error.message}`, 'error'); }
  if (!isCurrent(ctx)) return;
  root.innerHTML = `<section class="section" style="margin-top:8px">
    <div class="section-head"><div><h2>Find a donation drive in Cairo</h2><p>Search live drives by area, date or distance from a place.</p></div></div>
    <form id="searchForm" class="panel">
      <div class="filters">
        <div class="field"><label for="area">Area</label><select id="area" name="area">${areaOptions(areas, q.area || '', areas.length ? 'All of Cairo' : 'Areas unavailable')}</select></div>
        <div class="field"><label for="dateFrom">From</label><input id="dateFrom" name="dateFrom" type="date" value="${esc(q.dateFrom || '')}" /></div>
        <div class="field"><label for="dateTo">To</label><input id="dateTo" name="dateTo" type="date" value="${esc(q.dateTo || '')}" /></div>
        <div class="field"><label for="near">Near a place</label><input id="near" name="near" placeholder="e.g. Tahrir Square" value="${esc(q.near || '')}" /></div>
        <div class="field"><label for="radius">Radius (km)</label><input id="radius" name="radius" type="number" min="1" max="500" value="${esc(q.radius || '25')}" /></div>
      </div>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Search drives</button>
        <a class="btn btn-light" href="#/drives">Clear filters</a></div>
    </form>
  </section>
  <section class="section"><div id="driveResults" class="grid grid-3"><div class="loading-screen">Loading drives…</div></div></section>`;

  root.querySelector('#searchForm').onsubmit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const params = new URLSearchParams();
    FILTERS.forEach((key) => {
      if (form.elements[key].value) params.set(key, form.elements[key].value);
    });
    ctx.navigate(`#/drives${params.toString() ? `?${params}` : ''}`);
  };

  try {
    const query = new URLSearchParams();
    FILTERS.forEach((key) => { if (q[key]) query.set(key, q[key]); });
    const data = await request('drive', 'GET', `/api/drives${query.size ? `?${query}` : ''}`, { auth: false });
    if (!isCurrent(ctx)) return;
    root.querySelector('#driveResults').innerHTML = data.drives && data.drives.length
      ? data.drives.map(driveCard).join('')
      : emptyState('No drives found', 'Try different filters, or ask an organizer to publish a drive.');
  } catch (error) {
    if (!isCurrent(ctx)) return;
    root.querySelector('#driveResults').innerHTML = `<div class="alert alert-error">${esc(error.message)}</div>`;
  }
}
