/* Heard San Ramon Cloud Functions: intake agent, group agents, city data refresh. */
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onRequest } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();
const FV = admin.firestore.FieldValue;
setGlobalOptions({ region: 'us-central1', maxInstances: 5, timeoutSeconds: 300, memory: '512MiB' });

const RUNWARE = 'https://api.runware.ai/v1/messages';
const FAST = process.env.RUNWARE_FAST_MODEL || 'anthropic:claude@haiku-5.5'; // intake triage + simulator voices: fast and cheap
const SMART = process.env.RUNWARE_SMART_MODEL || 'anthropic:claude@sonnet-5.5'; // hourly group briefs: better synthesis
const CONCERNS = ['housing', 'health', 'jobs', 'cost', 'safety', 'streets', 'transit', 'mental'];
const GROUPS = {
  seniors: 'Seniors',
  renters: 'Renters',
  families: 'Families with kids',
  immig: 'Immigrants & English learners',
  workers: 'Service & gig workers',
  smallbiz: 'Small business owners',
  youth: 'Youth, 16-24',
  unhoused: 'Unhoused neighbors',
};
const GROUP_QUERY = {
  seniors: 'San Ramon seniors Medicare cost',
  renters: 'San Ramon rent increase eviction',
  families: 'San Ramon childcare cost family',
  immig: 'San Ramon immigrant families',
  workers: 'San Ramon service workers wages',
  smallbiz: 'San Ramon small business closing',
  youth: 'San Ramon young adults jobs housing',
  unhoused: 'San Ramon homeless shelter housing',
};

/* ---------- helpers ---------- */
async function claude(system, user, maxTokens = 700, model = FAST) {
  if (!process.env.RUNWARE_API_KEY) throw Error('Missing Runware configuration');
  const r = await fetch(RUNWARE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RUNWARE_API_KEY}`,
      'content-type': 'application/json',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Runware ' + r.status);
  const text = (j.content || []).map((c) => c.text || '').join('');
  const a = text.indexOf('{'),
    b = text.lastIndexOf('}');
  if (a < 0 || b < 0) throw new Error('No JSON in model reply');
  return JSON.parse(text.slice(a, b + 1));
}

async function glasserReddit(query) {
  const r = await fetch('https://api.glasser.ai/v1/solutions/gtm/social_research', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GLASSER_API_KEY}`,
      'content-type': 'application/json',
      'Idempotency-Key': 'hs-' + Date.now() + '-' + Math.random().toString(36).slice(2),
    },
    body: JSON.stringify({ platform: 'reddit', mode: 'search', query }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Glasser ' + r.status);
  return ((j.output && j.output.items) || [])
    .slice(0, 8)
    .map((i) => ({
      title: (i.title || '').slice(0, 160),
      url: i.url,
      likes: i.likes || 0,
      text: (i.text || '').slice(0, 400),
      at: i.published_at || null,
    }));
}

const setAgent = (g, data) => db.doc('agents/' + g).set({ ...data, touched: Date.now() }, { merge: true });

/* ---------- 1. intake agent: every new resident report ---------- */
async function processSubmission(id, s) {
  const group = GROUPS[s.group] ? s.group : 'renters';
  const ref = db.doc('voices/' + id);
  if ((await ref.get()).exists) return;
  const district = Number.isInteger(s.district) && s.district >= 0 && s.district <= 4 ? s.district : 0;
  await setAgent(group, { status: `reading a new report${district ? ' from D' + district : ''}`, busy: true });
  let out;
  try {
    out = await claude(
      'You triage resident reports for a San Ramon civic listening tool. Reply with JSON only.',
      `Resident report (may be in any language):\n"""${String(s.text).slice(0, 2000)}"""\nSelf-described group: ${GROUPS[group]}. District: ${district || 'unknown'}.\n\nReturn JSON: {"concern": one of ${JSON.stringify(CONCERNS)}, "language": name of the language it was written in, "quote": a faithful first-person English rendering in at most 35 words with every name, address, phone number and other identifying detail removed, "urgency": 1-5, "publishable": false only if it is spam, abuse, or not about life in the city}`,
      400,
    );
    if (!CONCERNS.includes(out.concern)) throw Error('Missing topic');
  } catch (e) {
    console.error('triage failed', e.message);
    await ref.set({ failed: true, public: false });
    await setAgent(group, { busy: false, status: 'processing unavailable' });
    return;
  }
  const concern = out.concern;
  if (out.publishable !== true) {
    await ref.set({ failed: true, public: false });
    await setAgent(group, { busy: false, status: 'listening for new reports' });
    return;
  }
  const isPublic = s.consent === true && typeof out.quote === 'string';
  // Never expose original text, even when translation is needed.
  const quote = isPublic
    ? out.quote
        .slice(0, 300)
        .replace(/[\w.+-]+@[\w.-]+\.\w+|(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}/g, '[removed]')
    : null;
  await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return;
    tx.create(ref, {
      quote,
      concern,
      group,
      district,
      kind: s.kind === 'idea' ? 'idea' : 'concern',
      ts: Date.now(),
      public: isPublic,
      lang: isPublic ? String(out.language || 'English').slice(0, 40) : null,
    });
    tx.set(
      db.doc('stats/matrix'),
      { cells: { [[group, district, concern].join('|')]: FV.increment(1) }, total: FV.increment(1) },
      { merge: true },
    );
    tx.set(
      db.doc('agents/' + group),
      { status: 'listening for new reports', busy: false, reports: FV.increment(1) },
      { merge: true },
    );
  });
}
exports.onSubmission = onDocumentCreated('submissions/{id}', (ev) =>
  processSubmission(ev.params.id, ev.data.data()),
);

/* ---------- 2. group agents: hourly briefs ---------- */
async function runGroupAgent(g, { withGlasser }) {
  await setAgent(g, { status: 'reading recent reports', busy: true });
  const vs = await db.collection('voices').where('group', '==', g).orderBy('ts', 'desc').limit(40).get();
  const all = vs.docs.map((d) => d.data()),
    voices = all.filter((v) => v.quote);
  let web = (await db.doc('agents/' + g).get()).get('web') || [];
  if (withGlasser) {
    await setAgent(g, { status: 'pulling Reddit threads via Glasser', busy: true });
    try {
      web = await glasserReddit(GROUP_QUERY[g]);
    } catch (e) {
      console.error('glasser', g, e.message);
    }
  }
  await setAgent(g, { status: 'writing a brief with Claude via Runware', busy: true });
  const counts = {};
  all.forEach((v) => {
    counts[v.concern] = (counts[v.concern] || 0) + 1;
  });
  const brief = await claude(
    `You are the ${GROUPS[g]} agent for Heard San Ramon, a civic listening tool for San Ramon's City Council. You speak for this group faithfully: use only the reports and posts given, never invent facts or numbers. Reply with JSON only.`,
    `Resident reports from ${GROUPS[g]} (newest first):\n${voices.map((v) => `- D${v.district || '?'} [${v.concern}] ${v.quote}`).join('\n') || '(none yet)'}\n\nCounts by concern: ${JSON.stringify(counts)}\n\nRecent public Reddit posts found for this group:\n${web.map((w) => `- ${w.title} (${w.likes} upvotes)`).join('\n') || '(none)'}\n\nReturn JSON: {"headline": at most 12 words, the single most important thing the Council should hear from this group, "summary": at most 55 words, "topConcerns": [up to 3 of {"concern": one of ${JSON.stringify(CONCERNS)}, "note": at most 18 words}], "quietDistricts": district numbers (1-4) with few or no reports from this group, "outreach": at most 25 words on how to hear from the people missing from these reports}`,
    700,
    SMART,
  );
  await setAgent(g, {
    headline: String(brief.headline || '').slice(0, 140),
    summary: String(brief.summary || '').slice(0, 500),
    topConcerns: (brief.topConcerns || [])
      .filter((t) => CONCERNS.includes(t.concern))
      .slice(0, 3)
      .map((t) => ({ concern: t.concern, note: String(t.note || '').slice(0, 160) })),
    quiet: (brief.quietDistricts || []).filter((n) => n >= 1 && n <= 4).slice(0, 6),
    outreach: String(brief.outreach || '').slice(0, 240),
    web: web.slice(0, 5).map((w) => ({ title: w.title, url: w.url, likes: w.likes })),
    updated: Date.now(),
    status: 'listening for new reports',
    busy: false,
  });
}
async function runAgents() {
  const meta = await db.doc('stats/meta').get();
  const lastGlasser = meta.get('lastGlasser') || 0,
    withGlasser = !!process.env.GLASSER_API_KEY && Date.now() - lastGlasser > 6 * 3600e3; // paid data: at most every 6 hours
  for (const g of Object.keys(GROUPS)) {
    try {
      await runGroupAgent(g, { withGlasser });
    } catch (e) {
      console.error('agent', g, e.message);
      await setAgent(g, { status: 'listening for new reports', busy: false });
    }
  }
  if (withGlasser) await db.doc('stats/meta').set({ lastGlasser: Date.now() }, { merge: true });
}
exports.groupAgents = onSchedule({ schedule: 'every 60 minutes', timeoutSeconds: 540 }, runAgents);

/* Published council agenda. Keep the previous snapshot if upstream is unavailable. */
const { readCity } = require('./city');
async function refreshCity() {
  const data = await readCity();
  await db.doc('city/summary').set(data);
  return data;
}
exports.cityData = onSchedule('every 30 minutes', refreshCity);
exports.admin = onRequest({ timeoutSeconds: 540 }, async (req, res) => {
  if (
    req.method !== 'POST' ||
    !process.env.ADMIN_KEY ||
    req.get('Authorization') !== 'Bearer ' + process.env.ADMIN_KEY
  ) {
    res.status(403).send('forbidden');
    return;
  }
  const what = req.query.what || 'city';
  if (!['city', 'agents', 'all'].includes(what)) {
    res.status(400).send('unknown task');
    return;
  }
  if (what !== 'agents') await refreshCity();
  if (what !== 'city') await runAgents();
  res.json({ ok: true });
});

/* ---------- 5. simulator voices: residents explain their two futures ---------- */
exports.simVoices = onRequest({ maxInstances: 3, timeoutSeconds: 60 }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('POST only');
    return;
  }
  const b = req.body || {},
    people = Array.isArray(b.people) ? b.people.slice(0, 3) : [];
  if (!people.length || typeof b.proposal !== 'string') {
    res.status(400).json({ error: 'bad request' });
    return;
  }
  try {
    const out = await claude(
      'You write short first-person quotes for simulated San Ramon residents in a council decision simulator. Each quote must follow only the facts given for that person. Plain, specific, human; no names, no statistics, no politics. Reply with JSON only.',
      `Council proposal: ${b.proposal.slice(0, 300)}\nFor each simulated resident below, write what they would say comparing the future where the proposal passes with the future where it is rejected (at most 32 words each).\n${people.map((p, i) => `${i + 1}. ${String(p.who).slice(0, 120)}. If passed: ${String(p.yes).slice(0, 200)}. If rejected: ${String(p.no).slice(0, 200)}.`).join('\n')}\n\nReturn JSON: {"quotes": [one string per resident, in order]}`,
      500,
    );
    res.json({
      quotes: (out.quotes || []).slice(0, people.length).map((q) => String(q).slice(0, 260)),
      model: FAST,
    });
  } catch (e) {
    console.error('simVoices', e.message);
    res.status(502).json({ error: 'model unavailable' });
  }
});
