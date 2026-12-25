// Preview only. Keep these records separate from local and hosted submissions.
(() => {
  const concerns = {
    housing: [
      'I need a ground-floor apartment I can afford on a pension.',
      'My lease renewal costs $250 more a month. I work nearby and want to stay.',
      'Our kids share a bedroom. We haven’t found a three-bedroom rental in our school area.',
      'I need help understanding the fees in my lease before I sign.',
      'Landlords keep asking for fixed pay stubs. My shifts change every week.',
      'Two people on my team moved away because they couldn’t afford rent here.',
      'I can cover monthly rent with a roommate, but the deposit is too high.',
      'I need a place to stay within walking distance of a bus to work.',
    ],
    health: [
      'I skipped a prescription refill to cover my dental bill.',
      'After rent, there’s little left to pay my insurance deductible.',
      'Our pediatrician stopped taking our plan. The next closest office has a waitlist.',
      'I can’t tell which clinics offer interpreters at no charge.',
      'I lose half a shift every time I take a weekday appointment.',
      'The premium for our staff plan went up again this year.',
      'I need a low-cost dental exam while I’m between school and work.',
      'The clinic needs a mailing address before it can send me my coverage forms.',
    ],
    jobs: [
      'I’m looking for part-time work and need help with online applications.',
      'My wages haven’t kept up with my rent. I’d like training for a better-paying role.',
      'The training session ends after my child’s daycare closes.',
      'I need help getting my qualifications from abroad recognized.',
      'My hours change too often for a fixed weekly class.',
      'We have open positions but no time to run our own apprenticeship.',
      'Most entry-level jobs I’ve found ask for two years of experience.',
      'I don’t have a quiet place for video interviews.',
    ],
    cost: [
      'My utility bill takes a bigger share of my pension every month.',
      'Parking and trash fees make my apartment cost more than the advertised rent.',
      'After-school care for two kids costs almost as much as my take-home pay.',
      'I need information about recreation fee assistance in Spanish.',
      'Fuel costs eat into what I earn on deliveries.',
      'Higher supply costs are forcing us to raise prices.',
      'Textbooks and groceries used up my first paycheck.',
      'Laundry and a phone plan leave me little for meals.',
    ],
    safety: [
      'The walk signal changes before I can cross with my walker.',
      'The lights between our parking lot and apartment entrance are out.',
      'Drivers make fast turns through the crosswalk during school pickup.',
      'I couldn’t find evacuation instructions in my language.',
      'It’s hard to see cars when I leave work after dark.',
      'Delivery trucks block the view of people crossing outside our shop.',
      'Drivers pass too close when I bike home from school.',
      'I have nowhere secure to leave my belongings during appointments.',
    ],
    streets: [
      'A raised sidewalk slab catches the wheels of my walker.',
      'Trash piles up around our shared bins before collection day.',
      'We have to push the stroller into the road where the sidewalk ends.',
      'Our building needs clearer signs about which bins to use.',
      'Potholes near the loading zone make bike deliveries difficult.',
      'Customers have trouble getting around the bins on the sidewalk.',
      'Broken glass keeps turning up on the bike path.',
      'The public restroom closes before I can get there after work.',
    ],
    transit: [
      'I need a weekend bus to get to the pharmacy.',
      'I miss my connection to BART when the first bus runs late.',
      'Both kids are on the school bus waitlist. I drive them before work.',
      'The route change notice was only in English and I missed my stop.',
      'My shift ends after the last bus home.',
      'Staff who open our shop arrive before the first morning bus.',
      'Practice ends an hour after the school bus leaves.',
      'The nearest shelter is two transfers away.',
    ],
    mental: [
      'I’ve felt isolated since I stopped driving.',
      'I’m losing sleep over the possibility of another rent increase.',
      'The wait for a counselor who sees children is several months.',
      'I haven’t found a therapist who speaks my language and takes my plan.',
      'My work schedule conflicts with the weekly support group.',
      'I’d like to help my staff find affordable counseling.',
      'I need somewhere private to talk about exam stress.',
      'It’s hard to keep appointments when I don’t know where I’ll sleep.',
    ],
  };
  const ideas = {
    housing: ['Offer a deposit loan fund.', 'Hold tenant advice hours at the library.', 'List available below-market units in one place.', 'Offer evening housing application help.'],
    health: ['Bring mobile clinics to the neighborhood.', 'Publish cash prices for common visits.', 'Offer weekend health screenings.', 'Host a benefits enrollment day.'],
    jobs: ['Run a job fair at the library.', 'Offer evening computer classes.', 'Create a directory of paid internships.', 'Pair job seekers with local mentors.'],
    cost: ['Offer a monthly discount produce market.', 'Set up a tool lending library.', 'Host free repair workshops.', 'List utility discounts on one page.'],
    safety: ['Add a pedestrian refuge at wide crossings.', 'Check streetlights after sunset.', 'Put more reflective markings on crosswalks.', 'Run a neighborhood safety walk.'],
    streets: ['Add a covered bin by the trail entrance.', 'Schedule a weekend cleanup.', 'Repair the curb ramps by the park.', 'Clear leaves from the storm drains.'],
    transit: ['Add a later return trip.', 'Put a shelter at the bus stop.', 'Show arrival times at each stop.', 'Test a shuttle to the train station.'],
    mental: ['Fund walk-in counseling hours.', 'Run a free peer support group.', 'Offer appointments after work.', 'List providers accepting new patients.'],
  };
  HS.examples = [];
  HS.sampleCells = new Map();
  for (const { k: concern } of HS.CONCERNS) {
    HS.GROUPS.forEach(({ k: group }, i) => {
      for (let district = 1; district <= 4; district++) {
        const key = [group, district, concern].join('|');
        let seed = 0;
        for (const ch of key) seed = (Math.imul(31, seed) + ch.charCodeAt(0)) >>> 0;
        const rows = [concerns[concern][i]];
        for (let j = 0; j < (seed >>> 4) % 5; j++) {
          rows.push(ideas[concern][(j + i + district) % 4]);
        }
        const records = rows.map((quote, j) => ({
          concern, group, district, quote, kind: j ? 'idea' : 'concern', sample: true,
        }));
        HS.sampleCells.set(key, records);
        if (district === (i % 4) + 1 && HS.CONCERNS[(i + 1) % 8].k === concern) HS.examples.push(records[0]);
      }
    });
  }
})();
