/* RoomCo: Google Calendar reminders for Saza Wheel punishments. */
(() => {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (d) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T` +
    `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

  function buildCalendarUrl({ title, hours = 48, now = new Date() } = {}) {
    const safeHours = Math.min(Math.max(Number(hours) || 48, 1), 168);
    const start = new Date(now.getTime() + safeHours * 3600000);
    const end = new Date(start.getTime() + 30 * 60000);
    const label = String(title || 'Punishment')
      .trim()
      .slice(0, 80);
    const details =
      'Punishment assigned by the RoomCo hostel court. Complete it before the deadline!';
    return (
      'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      `&text=${encodeURIComponent(`Saza deadline: ${label}`)}` +
      `&dates=${stamp(start)}/${stamp(end)}` +
      `&details=${encodeURIComponent(details)}`
    );
  }

  globalThis.RoomCoGoogle = { buildCalendarUrl };

  const doc = globalThis.document;
  if (!doc || !doc.body) return;

  const section = doc.createElement('section');
  section.className = 'gcal-panel';
  section.setAttribute('aria-labelledby', 'gcal-heading');
  section.innerHTML =
    '<h2 id="gcal-heading">Saza reminder</h2>' +
    '<p>Got a punishment? Put the 48-hour deadline in Google Calendar.</p>' +
    '<label for="gcal-title">Punishment</label>' +
    '<input id="gcal-title" type="text" maxlength="80" autocomplete="off" placeholder="e.g. Wash the dishes" />' +
    '<label for="gcal-hours">Deadline</label>' +
    '<select id="gcal-hours">' +
    '<option value="24">In 24 hours</option>' +
    '<option value="48" selected>In 48 hours</option>' +
    '<option value="72">In 72 hours</option>' +
    '</select>' +
    '<a id="gcal-link" href="#" target="_blank" rel="noopener noreferrer">' +
    'Add to Google Calendar <span class="gcal-sr">(opens in a new tab)</span></a>';

  const main = doc.querySelector('main');
  if (main) main.insertAdjacentElement('afterend', section);
  else doc.body.appendChild(section);

  const input = section.querySelector('#gcal-title');
  const select = section.querySelector('#gcal-hours');
  const link = section.querySelector('#gcal-link');
  const update = () => {
    link.href = buildCalendarUrl({ title: input.value, hours: select.value });
  };
  input.addEventListener('input', update);
  select.addEventListener('change', update);
  update();
})();
