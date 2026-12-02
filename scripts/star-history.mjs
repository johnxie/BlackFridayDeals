import { readFile, writeFile } from 'node:fs/promises';

const history = new URL('../docs/star-history.json', import.meta.url);
const chart = new URL('../docs/star-history.svg', import.meta.url);
const stats = new URL('../data/repository-stats.json', import.meta.url);
const repository = 'https://api.github.com/repos/vidhyav656/BlackFridayDeals';
const observations = JSON.parse(await readFile(history, 'utf8'));

if (process.argv[2] === '--refresh') {
  const response = await fetch(repository, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Deal-Index-star-history' },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  const { stargazers_count: stars, forks_count: forks } = await response.json();
  const date = new Date().toISOString().slice(0, 10);
  if (!Number.isSafeInteger(stars) || stars < 0) throw new Error('Invalid GitHub star count');
  if (!Number.isSafeInteger(forks) || forks < 0) throw new Error('Invalid GitHub fork count');
  if (observations.at(-1)?.date === date) observations.pop();
  observations.push({ date, stars });
  await writeFile(history, JSON.stringify(observations, null, 2) + '\n');
  await writeFile(stats, JSON.stringify({ date, stars, forks }, null, 2) + '\n');
}

const start = Date.parse(observations[0].date);
const last = observations.at(-1);
const span = Date.parse(last.date) - start;
const top = Math.max(1, ...observations.map(row => row.stars));
const points = observations.map(row => [
  span === 0 ? 350 : 50 + 600 * (Date.parse(row.date) - start) / span,
  167 - 69 * row.stars / top,
]);
const line = points.map(point => point.map(n => n.toFixed(2)).join(',')).join(' ');
await writeFile(chart, `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="228" viewBox="0 0 700 228" role="img" aria-labelledby="title desc">
<title id="title">Deal Index GitHub star history</title>
<desc id="desc">${observations.length} dated GitHub API observations. Latest count: ${last.stars} on ${last.date} UTC.</desc>
<rect width="700" height="228" rx="14" fill="#0d1117"/>
<g fill="#f8fafc" font-family="system-ui,sans-serif">
<text x="30" y="40" font-size="22" font-weight="700">GitHub stars over time</text>
<text x="30" y="68" font-size="14" fill="#abb7c5">Latest: ${last.stars} · ${last.date} UTC · ${observations.length} recorded ${observations.length === 1 ? 'observation' : 'observations'}</text>
</g>
<path d="M50 167H650M50 98H650" stroke="#30363d"/>
<g fill="#abb7c5" font-family="system-ui,sans-serif" font-size="12">
<text x="25" y="102">${top}</text><text x="25" y="171">0</text>
<text x="${span === 0 ? 350 : 50}" y="198" text-anchor="${span === 0 ? 'middle' : 'start'}">${observations[0].date}</text>
${span === 0 ? '' : `<text x="650" y="198" text-anchor="end">${last.date}</text>`}
</g>
<polyline points="${line}" fill="none" stroke="#facc15" stroke-width="3"/>
${points.map(([x, y]) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="5" fill="#facc15"/>`).join('')}
</svg>\n`);
