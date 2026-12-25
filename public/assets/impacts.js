// Program estimates are incremental to a baseline without the proposed work.
// q is elapsed quarters. Staffing and grant totals stop at their funding limits.
(() => {
  const epa = '<a target="_blank" rel="noopener" href="https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle">EPA tailpipe factors ↗</a>';
  const city = '<a target="_blank" rel="noopener" href="https://cdnsm5-hosted.civiclive.com/UserFiles/Servers/Server_10826046/File/Our%20City/Departments/Community%20Development/Project%20List/current_project%20list.pdf">City project list ↗</a>';
  const metric = (value, label, unit = '', digits = 0) => ({
    value: value.toLocaleString('en-US', { maximumFractionDigits: digits }), label, unit,
  });
  const money = (value, label) => ({ value: '$' + Math.round(value).toLocaleString('en-US'), label });
  const co2 = (carMiles, fleetMiles, kgPerMile) => {
    const net = (carMiles * 0.4 - fleetMiles * kgPerMile) / 1000;
    return metric(Math.abs(net), net < 0 ? 'Extra CO₂ emitted' : 'Net CO₂ avoided', 't', 1);
  };
  window.IMPACTS = {
    '7112': {
      scene: 'bus', controls: [['School buses', 1, 12, 1, 6], ['Students per bus', 5, 50, 1, 36]],
      method: 'Buses are assigned in route order, one per route before adding a second. Lines join selected stops. Travel distances are assumptions. Each student takes two rides per school day, 180 days a year. We assume 75% of rides replace separate three-mile car trips. Each diesel bus travels 24 miles a day at 7 mpg. Net metric tons of CO₂ subtract bus exhaust (10.18 kg per gallon) from avoided car exhaust (0.4 kg per mile). ' + epa,
      calculate(q, buses, load) {
        const students = buses * load, days = 45 * q;
        const trips = students * 2 * days * 0.75;
        return [
          metric(students, 'Daily student riders'), metric(students * 2 * days, 'Student rides'),
          metric(trips, 'Car trips avoided'), co2(trips * 3, buses * days * 24, 10.18 / 7),
        ];
      },
    },
    '7113': {
      scene: 'van', controls: [['Vans', 1, 12, 1, 4], ['People per van', 2, 10, 1, 7]],
      method: 'Each person, including the driver, switches from driving alone to sharing a 40-mile round trip, 220 days a year. Each van takes the same route at 18 mpg. Net CO₂ in metric tons uses 0.4 kg per car mile and 8.887 kg per gallon of gasoline. ' + epa,
      calculate(q, vans, load) {
        const days = q * 55, miles = vans * 40 * days;
        return [
          metric(vans * load, 'Daily commuters'), metric(vans * (load - 1), 'Cars off the road daily'),
          metric(miles * (load - 1), 'Vehicle miles avoided'), co2(miles * load, miles, 8.887 / 18),
        ];
      },
    },
    '8247': {
      scene: 'homes', controls: [['Build time (months)', 12, 60, 3, 36], ['Occupancy (%)', 50, 100, 5, 95]],
      method: 'The plan includes 40 main homes. Construction starts after a 12-month lead time, then homes finish at a steady rate over the selected build time. Each occupied home houses 2.5 people on average. Accessory units are excluded. ' + city,
      calculate(q, months, occupancy) {
        const built = Math.floor(40 * Math.min(1, Math.max(0, (3 * q - 12) / months)));
        const occupied = Math.round(built * occupancy / 100);
        return [
          metric(built, 'Homes completed'), metric(occupied, 'Households moved in'),
          metric(occupied * 2.5, 'People housed'), metric(40 - built, 'Homes remaining'),
        ];
      },
    },
    '9252': {
      scene: 'patrol', controls: [['Grant to patrols (%)', 10, 100, 5, 75], ['Cost per hour ($)', 60, 180, 5, 90]],
      method: 'The $51,840 grant is spent over one year. Each eight-hour shift uses one officer. Remaining funds cover education and outreach. The estimate counts funded activity only.',
      calculate(q, percent, rate) {
        const grant = 51840 * Math.min(1, q / 4), budget = grant * percent / 100;
        const hours = Math.floor(budget / rate);
        return [metric(hours, 'Patrol hours'), metric(Math.floor(hours / 8), 'Full shifts'),
          money(budget, 'Enforcement budget'), money(grant - budget, 'Outreach budget')];
      },
    },
    '7220': {
      scene: 'plans', controls: [['Review cost per hour ($)', 80, 240, 10, 160], ['Hours per plan', 2, 20, 1, 8]],
      method: 'Assumes the entire $800,000 contract goes to plan reviews at a constant hourly rate through 2029. Capacity counts complete reviews. One staff day is eight hours.',
      calculate(q, rate, hours) {
        const spent = 800000 * Math.min(1, q / 12), capacity = spent / rate;
        return [metric(Math.floor(capacity / hours), 'Plans reviewed'), metric(capacity, 'Review hours'),
          metric(capacity / 8, 'Staff days'), money(spent, 'Contract spending')];
      },
    },
    '7168': {
      scene: 'signals', controls: [['Daily vehicle trips', 1000, 30000, 1000, 12000], ['Seconds saved per trip', 5, 90, 5, 25]],
      method: 'Assumes the city retimes 12 signals at the start of year two. Each weekday trip crosses the corridor once, 250 days a year. Time savings apply to the entire trip.',
      calculate(q, trips, seconds) {
        const days = Math.max(0, q - 4) * 62.5;
        return [metric(days ? 12 : 0, 'Signals upgraded'), metric(trips * days, 'Trips improved'),
          metric(days ? seconds : 0, 'Saved per trip', 'sec'), metric(trips * days * seconds / 3600, 'Hours saved')];
      },
    },
  };
})();
