const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readCity, itemsFrom } = require('../functions/city');

function event(id, overrides) {
  return {
    id, agendaId: id + 100, eventDate: '2027-01-12T18:30:00Z',
    eventName: 'City Council Meeting', isPublished: 'Published',
    publishedFiles: [{ type: 'Agenda', fileId: id + 200 }],
    ...overrides,
  };
}

test('nested items keep their numbers and a single current title per ID', () => {
  const item = { id: 42, agendaObjectItemOutlineNumber: '2.', agendaObjectItemName: 'Original' };
  const rows = [
    { isSection: 1, agendaObjectItemOutlineNumber: '5.', childItems: [
      item, { ...item, agendaObjectItemName: 'Parks<br> &amp;  trails' },
      { id: 43, agendaObjectItemName: 'Changes and Additions to the Agenda' },
      { id: 44, agendaObjectItemName: 'Removed', isDeleted: true },
      { id: 45, agendaObjectItemName: '<br>&nbsp;' },
    ] },
    { isSection: 1, isDeleted: true, childItems: [{ ...item, id: 46 }] },
  ];
  assert.deepEqual(itemsFrom(rows), [{ file: '42', title: 'Parks & trails', number: '5.2' }]);
});

test('published meetings, additions, corrections and withdrawals follow the source', async () => {
  const events = [
    event(9, { publishedFiles: [] }), event(8, { eventName: 'Meeting - Cancelled' }),
    event(7, { isDeleted: true }), event(6, { isPublished: 'Draft' }),
  ];
  const items = [{ id: 1, agendaObjectItemName: 'Road repairs' }];
  const request = async (path) => {
    if (path.startsWith('Events?$filter')) return {
      value: events, '@odata.nextLink': 'https://sanramonca.api.civicclerk.com/v1/Events?$skiptoken=next',
    };
    if (path === 'Events?$skiptoken=next') return { value: [5, 4, 4, 3, 2, 1].map(id => event(id)) };
    if (path === 'Meetings/105') return { agendaIsPublish: false };
    assert.match(path, /^Meetings\/10[234]$/);
    return { agendaIsPublish: true, items };
  };
  const first = await readCity(request);
  assert.equal(first.agenda.event, 4);
  assert.match(first.agenda.url, /event\/4\/files\/agenda\/204$/);
  assert.deepEqual(first.previous.map(m => m.event), [3, 2]);
  items.push({ id: 2, agendaObjectItemName: 'Bus routes' });
  items[0].agendaObjectItemName = 'Street repairs';
  assert.deepEqual((await readCity(request)).agenda.items.map(i => i.title), ['Street repairs', 'Bus routes']);
  items[0].isDeleted = true;
  assert.deepEqual((await readCity(request)).agenda.items.map(i => i.file), ['2']);
});

test('no usable latest agenda rejects the refresh so the last snapshot survives', async () => {
  await assert.rejects(readCity(async () => ({ value: [] })), /No published agenda/);
  await assert.rejects(readCity(async () => { throw Error('offline'); }), /offline/);
});
