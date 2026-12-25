// Sensitivity model for the change attributable to the proposal alone.
// There are no measured probabilities or causal effect estimates in the agenda data.
(() => {
  const profiles = {
    homes: {
      gain: 'Access to new housing', loss: 'Noise and disruption during construction',
      basis: 'Benefits follow occupied homes. Costs follow months of construction after the first year.',
      volume(q, months, occupancy) {
        const elapsed = Math.max(0, 3*q - 12);
        const built = Math.floor(40 * Math.min(1, elapsed/months));
        return [Math.round(built * occupancy/100), Math.min(months, elapsed)];
      },
    },
    patrol: {
      gain: 'Safer trips during patrols', loss: 'Delays during traffic stops',
      basis: 'Both effects follow funded patrol hours. The grant ends after one year.',
      volume(q, share, rate) {
        const hours = Math.floor(51840 * Math.min(1,q/4) * share/100 / rate);
        return [hours, hours];
      },
    },
    plans: {
      gain: 'Shorter waits for permit applicants', loss: 'Less staff time for other services',
      basis: 'Benefits follow completed reviews. Costs assume that review hours displace other work through year three.',
      volume(q, rate, hours) {
        const capacity = 800000 * Math.min(1,q/12) / rate;
        return [Math.floor(capacity/hours), capacity];
      },
    },
    signals: {
      gain: 'Shorter waits on the main road', loss: 'Longer waits at side streets and crossings',
      basis: 'Both effects scale with traffic volume and the timing change starting in year two.',
      volume(q, trips, seconds) {
        const traffic = Math.max(0,q-4) * trips * seconds;
        return [traffic, traffic];
      },
    },
    bus: {
      gain: 'Time saved on school drop-offs', loss: 'Noise and delays near bus stops',
      basis: 'Benefits scale with student rides. Costs scale with the number of buses and school days.',
      volume: (q, buses, students) => [q*buses*students, q*buses],
    },
    van: {
      gain: 'Lower commuting costs', loss: 'Detours and less flexible schedules',
      basis: 'Benefits follow solo trips replaced. Costs follow the number of people sharing a fixed schedule.',
      volume: (q, vans, riders) => [q*vans*(riders-1), q*vans*riders],
    },
  };

  // Independent fixed draws keep the population matched across votes and slider changes.
  // Neither demographic group nor district is an input to the effect calculation.
  function exposure(random, person, sample, proposal) {
    return { benefitDraw: random(person, sample, proposal, 901), costDraw: random(person, sample, proposal, 902) };
  }
  // Split activity scaling equally between reach and magnitude. Their product
  // preserves the previous expected effect without counting program growth twice.
  function effects(program, q, a, b) {
    const profile = profiles[program.scene];
    const base = profile.volume(20, ...program.controls.map(c => c[4]));
    const [gain, loss] = profile.volume(q,a,b).map((value,i) =>
      Math.sqrt(Math.min(2, value / base[i])));
    return {
      benefit: 3 * gain, burden: 3 * loss,
      benefitChance: 0.25 * gain, burdenChance: 0.25 * loss,
    };
  }
  function expected(effects) {
    return effects.benefit * effects.benefitChance - effects.burden * effects.burdenChance;
  }
  function outcome(person, effects) {
    const gain = person.benefitDraw < effects.benefitChance ? effects.benefit : 0;
    const loss = person.costDraw < effects.burdenChance ? effects.burden : 0;
    const yes = gain - loss;
    const no = 0; // Status quo. Do not assume a trend in unrelated life outcomes.
    const diff = yes - no;
    const kind = Math.abs(diff) < 0.005 ? 'same' : diff > 0 ? 'gain' : 'loss';
    return {gain,loss,yes,no,diff,kind};
  }
  function summarize(rows) {
    const count = rows.length;
    const data = {count, yes:0, no:0, gain:0, same:0, loss:0, both:0};
    for (const row of rows) {
      data[row.kind]++;
      data.yes += row.yes;
      data.no += row.no;
      if (row.gain && row.loss) data.both++;
    }
    data.yes /= count || 1;
    data.no /= count || 1;
    data.diff = data.yes - data.no;
    return data;
  }
  window.Community = {profiles, exposure, effects, outcome, expected, summarize};
})();
