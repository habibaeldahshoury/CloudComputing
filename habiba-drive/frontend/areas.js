import { request } from '../../common/frontend/js/api.js';
import { esc } from '../../common/frontend/js/ui.js';

export const CITY = 'Cairo';

let cached = null;

export async function loadAreas() {
  if (!cached) {
    cached = request('drive', 'GET', '/api/drives/areas', { auth: false })
      .then((data) => data.areas || [])
      .catch((error) => { cached = null; throw error; });
  }
  return cached;
}

export function areaOptions(areas, selected = '', placeholder = '') {
  const first = placeholder ? `<option value="">${esc(placeholder)}</option>` : '';
  return first + areas.map((area) =>
    `<option value="${esc(area)}" ${area === selected ? 'selected' : ''}>${esc(area)}</option>`).join('');
}

export function locationText(drive) {
  return [drive.area, drive.city || CITY].filter(Boolean).join(', ');
}
