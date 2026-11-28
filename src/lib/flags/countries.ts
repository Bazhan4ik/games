export const CONTINENTS = {
	africa: 'Africa',
	asia: 'Asia',
	europe: 'Europe',
	'north-america': 'North America',
	'south-america': 'South America',
	oceania: 'Oceania'
} as const;
export type Continent = keyof typeof CONTINENTS;

/** A game is played on one continent or on the whole world. */
export type Region = Continent | 'world';
export const REGIONS: Record<Region, string> = { world: 'Whole world', ...CONTINENTS };

export const isRegion = (value: unknown): value is Region =>
	typeof value === 'string' && Object.hasOwn(REGIONS, value);

export interface Country {
	/** ISO 3166-1 alpha-2, lowercase (also the flag image name). */
	code: string;
	name: string;
	continent: Continent;
	/** Other accepted answers. */
	aliases: string[];
}

// [code, name, ...aliases]. Transcontinental countries sit where they're usually grouped.
// Central America and the Caribbean count as North America.
type Row = [string, string, ...string[]];
const DATA: Record<Continent, Row[]> = {
	africa: [
		['dz', 'Algeria'],
		['ao', 'Angola'],
		['bj', 'Benin'],
		['bw', 'Botswana'],
		['bf', 'Burkina Faso'],
		['bi', 'Burundi'],
		['cv', 'Cape Verde', 'Cabo Verde'],
		['cm', 'Cameroon'],
		['cf', 'Central African Republic', 'CAR'],
		['td', 'Chad'],
		['km', 'Comoros'],
		['cd', 'DR Congo', 'Democratic Republic of the Congo', 'Congo-Kinshasa', 'DRC', 'Zaire'],
		['cg', 'Republic of the Congo', 'Congo', 'Congo-Brazzaville'],
		['ci', 'Ivory Coast', "Côte d'Ivoire"],
		['dj', 'Djibouti'],
		['eg', 'Egypt'],
		['gq', 'Equatorial Guinea'],
		['er', 'Eritrea'],
		['sz', 'Eswatini', 'Swaziland'],
		['et', 'Ethiopia'],
		['ga', 'Gabon'],
		['gm', 'Gambia'],
		['gh', 'Ghana'],
		['gn', 'Guinea'],
		['gw', 'Guinea-Bissau'],
		['ke', 'Kenya'],
		['ls', 'Lesotho'],
		['lr', 'Liberia'],
		['ly', 'Libya'],
		['mg', 'Madagascar'],
		['mw', 'Malawi'],
		['ml', 'Mali'],
		['mr', 'Mauritania'],
		['mu', 'Mauritius'],
		['ma', 'Morocco'],
		['mz', 'Mozambique'],
		['na', 'Namibia'],
		['ne', 'Niger'],
		['ng', 'Nigeria'],
		['rw', 'Rwanda'],
		['st', 'São Tomé and Príncipe', 'Sao Tome'],
		['sn', 'Senegal'],
		['sc', 'Seychelles'],
		['sl', 'Sierra Leone'],
		['so', 'Somalia'],
		['za', 'South Africa', 'RSA'],
		['ss', 'South Sudan'],
		['sd', 'Sudan'],
		['tz', 'Tanzania'],
		['tg', 'Togo'],
		['tn', 'Tunisia'],
		['ug', 'Uganda'],
		['zm', 'Zambia'],
		['zw', 'Zimbabwe']
	],
	asia: [
		['af', 'Afghanistan'],
		['am', 'Armenia'],
		['az', 'Azerbaijan'],
		['bh', 'Bahrain'],
		['bd', 'Bangladesh'],
		['bt', 'Bhutan'],
		['bn', 'Brunei'],
		['kh', 'Cambodia'],
		['cn', 'China', "People's Republic of China", 'PRC'],
		['ge', 'Georgia'],
		['in', 'India'],
		['id', 'Indonesia'],
		['ir', 'Iran'],
		['iq', 'Iraq'],
		['il', 'Israel'],
		['jp', 'Japan'],
		['jo', 'Jordan'],
		['kz', 'Kazakhstan'],
		['kw', 'Kuwait'],
		['kg', 'Kyrgyzstan'],
		['la', 'Laos'],
		['lb', 'Lebanon'],
		['my', 'Malaysia'],
		['mv', 'Maldives'],
		['mn', 'Mongolia'],
		['mm', 'Myanmar', 'Burma'],
		['np', 'Nepal'],
		['kp', 'North Korea', 'DPRK'],
		['om', 'Oman'],
		['pk', 'Pakistan'],
		['ps', 'Palestine'],
		['ph', 'Philippines'],
		['qa', 'Qatar'],
		['sa', 'Saudi Arabia'],
		['sg', 'Singapore'],
		['kr', 'South Korea', 'Korea'],
		['lk', 'Sri Lanka'],
		['sy', 'Syria'],
		['tw', 'Taiwan'],
		['tj', 'Tajikistan'],
		['th', 'Thailand'],
		['tl', 'East Timor', 'Timor-Leste'],
		['tr', 'Turkey', 'Türkiye'],
		['tm', 'Turkmenistan'],
		['ae', 'United Arab Emirates', 'UAE', 'Emirates'],
		['uz', 'Uzbekistan'],
		['vn', 'Vietnam'],
		['ye', 'Yemen']
	],
	europe: [
		['al', 'Albania'],
		['ad', 'Andorra'],
		['at', 'Austria'],
		['by', 'Belarus'],
		['be', 'Belgium'],
		['ba', 'Bosnia and Herzegovina', 'Bosnia'],
		['bg', 'Bulgaria'],
		['hr', 'Croatia'],
		['cy', 'Cyprus'],
		['cz', 'Czechia', 'Czech Republic'],
		['dk', 'Denmark'],
		['ee', 'Estonia'],
		['fi', 'Finland'],
		['fr', 'France'],
		['de', 'Germany'],
		['gr', 'Greece'],
		['hu', 'Hungary'],
		['is', 'Iceland'],
		['ie', 'Ireland'],
		['it', 'Italy'],
		['xk', 'Kosovo'],
		['lv', 'Latvia'],
		['li', 'Liechtenstein'],
		['lt', 'Lithuania'],
		['lu', 'Luxembourg'],
		['mt', 'Malta'],
		['md', 'Moldova'],
		['mc', 'Monaco'],
		['me', 'Montenegro'],
		['nl', 'Netherlands', 'Holland'],
		['mk', 'North Macedonia', 'Macedonia'],
		['no', 'Norway'],
		['pl', 'Poland'],
		['pt', 'Portugal'],
		['ro', 'Romania'],
		['ru', 'Russia'],
		['sm', 'San Marino'],
		['rs', 'Serbia'],
		['sk', 'Slovakia'],
		['si', 'Slovenia'],
		['es', 'Spain'],
		['se', 'Sweden'],
		['ch', 'Switzerland'],
		['ua', 'Ukraine'],
		['gb', 'United Kingdom', 'UK', 'Great Britain', 'Britain'],
		['va', 'Vatican City', 'Vatican', 'Holy See']
	],
	'north-america': [
		['ag', 'Antigua and Barbuda', 'Antigua'],
		['bs', 'Bahamas'],
		['bb', 'Barbados'],
		['bz', 'Belize'],
		['ca', 'Canada'],
		['cr', 'Costa Rica'],
		['cu', 'Cuba'],
		['dm', 'Dominica'],
		['do', 'Dominican Republic'],
		['sv', 'El Salvador'],
		['gd', 'Grenada'],
		['gt', 'Guatemala'],
		['ht', 'Haiti'],
		['hn', 'Honduras'],
		['jm', 'Jamaica'],
		['mx', 'Mexico'],
		['ni', 'Nicaragua'],
		['pa', 'Panama'],
		['kn', 'Saint Kitts and Nevis', 'St Kitts and Nevis', 'St Kitts'],
		['lc', 'Saint Lucia', 'St Lucia'],
		['vc', 'Saint Vincent and the Grenadines', 'St Vincent and the Grenadines', 'St Vincent'],
		['tt', 'Trinidad and Tobago', 'Trinidad'],
		['us', 'United States', 'USA', 'US', 'United States of America', 'America']
	],
	'south-america': [
		['ar', 'Argentina'],
		['bo', 'Bolivia'],
		['br', 'Brazil'],
		['cl', 'Chile'],
		['co', 'Colombia'],
		['ec', 'Ecuador'],
		['gy', 'Guyana'],
		['py', 'Paraguay'],
		['pe', 'Peru'],
		['sr', 'Suriname'],
		['uy', 'Uruguay'],
		['ve', 'Venezuela']
	],
	oceania: [
		['au', 'Australia'],
		['fj', 'Fiji'],
		['ki', 'Kiribati'],
		['mh', 'Marshall Islands'],
		['fm', 'Micronesia'],
		['nr', 'Nauru'],
		['nz', 'New Zealand'],
		['pw', 'Palau'],
		['pg', 'Papua New Guinea', 'PNG'],
		['ws', 'Samoa'],
		['sb', 'Solomon Islands'],
		['to', 'Tonga'],
		['tv', 'Tuvalu'],
		['vu', 'Vanuatu']
	]
};

export const COUNTRIES: Country[] = Object.entries(DATA).flatMap(([continent, rows]) =>
	rows.map(([code, name, ...aliases]) => ({ code, name, continent: continent as Continent, aliases }))
);

export const countriesIn = (region: Region) =>
	region === 'world' ? COUNTRIES : COUNTRIES.filter((c) => c.continent === region);

/** Case, accents, punctuation, "the", "&"/"and" and "saint"/"st" don't matter. */
export function normalize(text: string) {
	return text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9]+/g, ' ')
		.replace(/\b(the|of)\b/g, ' ')
		.replace(/\bsaint\b/g, 'st')
		.replace(/\s+/g, '')
		.trim();
}

export const isAnswer = (country: Country, guess: string) => {
	const g = normalize(guess);
	return !!g && [country.name, ...country.aliases].some((n) => normalize(n) === g);
};

export const flagUrl = (code: string) => `https://flagcdn.com/${code}.svg`;
