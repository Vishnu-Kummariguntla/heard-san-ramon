const { readCity } = require('../functions/city');
readCity()
  .then((data) => {
    console.log(
      data.agenda.date,
      data.agenda.items.map((i) => i.file),
    );
    require('node:fs').writeFileSync(
      __dirname + '/../public/assets/city.js',
      'window.SR_CITY = ' + JSON.stringify(data, null, 2) + ';\n',
    );
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
