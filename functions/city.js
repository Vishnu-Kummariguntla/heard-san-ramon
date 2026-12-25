// Only use published City Council meetings with a public agenda file.
const base = 'https://sanramonca.api.civicclerk.com/v1/';
async function get(route) {
  const res = await fetch(base + route, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error('CivicClerk returned ' + res.status);
  return res.json();
}
function itemsFrom(rows) {
  const items = [];
  for (const row of rows) {
    if (!row.isSection && !row.isDeleted && row.agendaObjectItemName) {
      const title = row.agendaObjectItemName
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!/^Changes and Additions to the Agenda/i.test(title))
        items.push({ file: String(row.id), title: title.slice(0, 480) });
    }
    items.push(...itemsFrom(row.childItems || []));
  }
  return items;
}
async function readCity() {
  const events = await get(
    'Events?$filter=categoryName%20eq%20%27City%20Council%27%20and%20agendaId%20gt%200&$orderby=eventDate%20desc&$top=15',
  );
  for (const event of events.value) {
    if (/cancel/i.test(event.eventName) || event.isDeleted || event.isPublished !== 'Published') continue;
    const file = event.publishedFiles.find((f) => f.type === 'Agenda');
    if (!file) continue;
    const meeting = await get('Meetings/' + event.agendaId);
    if (!meeting.agendaIsPublish) continue;
    const items = itemsFrom(meeting.items);
    if (items.length)
      return {
        updated: new Date().toISOString(),
        agenda: {
          date: event.eventDate.slice(0, 10),
          items,
          url: 'https://sanramonca.portal.civicclerk.com/event/' + event.id + '/files/agenda/' + file.fileId,
        },
      };
  }
  throw Error('No published agenda found');
}
module.exports = { readCity, itemsFrom };
