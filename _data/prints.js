const { execFileSync } = require('node:child_process');
const path = require('node:path');

module.exports = () => {
  const reader = path.join(__dirname, '../code/print_prices.py');
  const offers = JSON.parse(execFileSync('python3', [reader], { encoding: 'utf8' }));
  return { enabled: true, offers };
};
