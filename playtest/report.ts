/**
 * What the testers did and said, next to each other. `node playtest/report.ts <name> [<name> ...]`
 * Add `--comments` for everything they said.
 */
import { BUILDING_IDS, buildingDef, levelDef } from '../src/lib/turf/buildings.ts';
import { load, type Hour, type Session } from './session.ts';

const args = process.argv.slice(2);
const sessions = args.filter((a) => !a.startsWith('--')).map((name) => load(name) ?? (console.error(`No game called "${name}".`), process.exit(1)));
const clock = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
const row = (label: string, value: (s: Session) => string | number) => console.log(`| ${label} | ${sessions.map(value).join(' | ')} |`);
const at = (s: Session, text: string) => {
	const entry = s.log.find((e) => e.kind === 'event' && e.text.startsWith(text));
	return entry ? clock(entry.t) : '–';
};
const count = (s: Session, text: string) => s.log.filter((e) => e.kind === 'event' && e.text.startsWith(text)).length;
const sum = (s: Session, of: (h: Hour) => number) => s.hours.reduce((n, h) => n + of(h), 0);
const share = (s: Session, of: (h: Hour) => number) => `${Math.round((100 * sum(s, of)) / Math.max(1, sum(s, (h) => h.samples)))}%`;

console.log(`| | ${sessions.map((s) => s.name).join(' | ')} |\n|---|${sessions.map(() => '---|').join('')}`);
row('Played (h:mm), of which away', (s) => `${clock(s.time)}, ${clock(s.away)}`);
row('Level 2 / 3 / 4 / 5', (s) => [2, 3, 4, 5].map((l) => at(s, `HOUSE LEVEL ${l}`)).join(' / '));
row('Way underground', (s) => at(s, 'WORLD underground'));
row('Coins earned by selling', (s) => sum(s, (h) => h.earned));
row('Coins per hour', (s) => s.hours.map((h) => h.earned).join(' '));
row('Nothing to spend on', (s) => share(s, (h) => h.dry));
row('Longest stretches of that', (s) => [...s.dry, ...(s.since === null ? [] : [{ from: s.since, seconds: s.time - s.since }])].sort((a, b) => b.seconds - a.seconds).slice(0, 4).map((d) => `${Math.round(d.seconds / 60)} min at ${clock(d.from)}`).join(', ') || '–');
row('Some worker had nothing to do', (s) => share(s, (h) => h.idle));
row('Some building had no worker', (s) => share(s, (h) => h.short));
row('Clicks to collect, per hour at the screen', (s) => Math.round(s.clicks / Math.max(0.1, (s.time - s.away) / 3600)));
row('Land opened', (s) => s.save.worlds.map((w) => w.land.length - w.home).join(' + '));
row('Nests destroyed / buildings wrecked / house fell', (s) => `${count(s, 'nest destroyed')} / ${count(s, 'wrecked')} / ${count(s, 'HOUSE FELL')}`);
for (const id of BUILDING_IDS.filter((id) => !buildingDef(id).fixed)) {
	row(Object.values(buildingDef(id).levels).map((l) => l.name).join(' / '), (s) => Object.keys(buildingDef(id).levels).map((l) => s.save.worlds.flatMap((w) => w.buildings).filter((b) => b.type === id && b.level === +l && levelDef(id, +l)).length).join(' / '));
}
if (args.includes('--comments')) for (const s of sessions) {
	console.log(`\n## ${s.name}\n`);
	for (const e of s.log) if (e.kind === 'said') console.log(`- **${clock(e.t)}** ${e.text}`);
}
