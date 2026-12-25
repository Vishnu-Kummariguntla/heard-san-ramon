// Only use published City Council meetings with a public agenda file.
const base = 'https://sanramonca.api.civicclerk.com/v1/';
async function get(route) {
  const res = await fetch(base + route, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error('CivicClerk returned ' + res.status);
  return res.json();
}
function itemsFrom(rows) {
  const items = new Map();
  function visit(rows, parent = '') {
    for (const row of rows) {
      if (row.isDeleted) continue;
      const part = String(row.agendaObjectItemOutlineNumber || '').trim().replace(/\.$/, '');
      const number = [parent, part].filter(Boolean).join('.');
      if (!row.isSection && row.id && row.agendaObjectItemName) {
        const title = row.agendaObjectItemName
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&nbsp;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const file = String(row.id);
        if (title && !/^Changes and Additions to the Agenda/i.test(title))
          items.set(file, { file, title, number });
      }
      if (row.childItems?.length) visit(row.childItems, number);
    }
  }
  visit(rows);
  return [...items.values()];
}

async function readCity(request = get) {
  // Future meetings without agendas can fill an entire CivicClerk results page.
  let route = 'Events?$filter=categoryName%20eq%20%27City%20Council%27%20and%20agendaId%20gt%200&$orderby=eventDate%20desc&$top=60';
  const agendas = [];
  const seen = new Set();
  async function load(path) {
    try {
      return await request(path);
    } catch (error) {
      // A missing archive must not prevent a newly published agenda from appearing.
      if (!agendas.length) throw error;
      console.warn('Could not load older council agendas', error.message);
      return null;
    }
  }
  pages: while (route) {
    const events = await load(route);
    if (!events) break;
    for (const event of events.value) {
      if (/cancel/i.test(event.eventName) || event.isDeleted || event.isPublished !== 'Published') continue;
      const file = event.publishedFiles?.find((f) => f.type === 'Agenda' && f.fileId);
      if (!file || seen.has(event.agendaId)) continue;
      seen.add(event.agendaId);
      const meeting = await load('Meetings/' + event.agendaId);
      if (!meeting) break pages;
      if (!meeting.agendaIsPublish) continue;
      const items = itemsFrom(meeting.items);
      if (!items.length) continue;
      agendas.push({
        event: event.id,
        name: event.eventName,
        date: event.eventDate.slice(0, 10),
        items,
        url: 'https://sanramonca.portal.civicclerk.com/event/' + event.id + '/files/agenda/' + file.fileId,
      });
      if (agendas.length === 3) break pages;
    }
    const next = events['@odata.nextLink'];
    route = next?.startsWith(base + 'Events?') ? next.slice(base.length) : null;
  }
  const [agenda, ...previous] = agendas;
  if (!agenda) throw Error('No published agenda found');
  return { updated: new Date().toISOString(), agenda, previous };
}
module.exports = { readCity, itemsFrom };
