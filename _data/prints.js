const { execFileSync } = require('node:child_process');
const path = require('node:path');

module.exports = () => {
  const enabled = process.env.PRINT_PREVIEW === '1';
  const reader = path.join(__dirname, '../code/print_prices.py');
  const offers = enabled ? JSON.parse(execFileSync('python3', [reader], { encoding: 'utf8' })) : {};
  return { enabled, offers };
};
