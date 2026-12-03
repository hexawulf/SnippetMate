// Fictional demo data for the signed-out /demo workspace. Every publication,
// author, story and quote below is invented; URLs use the reserved .example TLD.
// 14 clips from 5 fictional publications, with tags, notes, dates, and two
// clips from the same article so the Sources facet and "same article" show.

const HOUR = 3600 * 1000
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString()

/**
 * @param {number} id
 * @param {number} hoursAgo
 * @param {{ title: string, quote: string, note?: string, url: string, publication: string, author: string, published: string, tags: string[] }} o
 */
function clip(id, hoursAgo, { title, quote, note, url, publication, author, published, tags }) {
  return {
    id,
    title,
    content: quote,
    note: note || null,
    source_url: url,
    publication,
    author,
    published_at: published,
    created_at: ago(hoursAgo),
    updated_at: ago(hoursAgo),
    tags
  }
}

export const DEMO_SNIPPETS = [
  clip(1, 5, {
    title: 'Harbour tolls to rise from March',
    quote:
      'The council voted 9 to 4 to raise harbour tolls for large vessels, saying the fee has not moved in eleven years and the pier repairs are already behind schedule.',
    note: 'Ask Mira about the resident exemption before the vote.',
    url: 'https://meridian-gazette.example/city/harbour-tolls-2026',
    publication: 'The Meridian Gazette',
    author: 'Ada Lindqvist',
    published: '2026-11-28',
    tags: ['city', 'tolls']
  }),
  clip(2, 5, {
    title: 'Harbour tolls: what the 9–4 vote actually decided',
    quote:
      'A clerk’s summary of the motion lists three deferred items, including the night-ferry surcharge, which was sent back to committee after residents packed the gallery.',
    note: 'Second clip from the same article — the deferred items matter more than the headline.',
    url: 'https://meridian-gazette.example/city/harbour-tolls-2026',
    publication: 'The Meridian Gazette',
    author: 'Ada Lindqvist',
    published: '2026-11-28',
    tags: ['city']
  }),
  clip(3, 26, {
    title: 'Grid operator warns of thin winter reserve',
    quote:
      'The grid operator said the reserve margin could fall below 4 percent in a cold snap, the lowest since the interconnect was upgraded, and asked large consumers to keep flexibility.',
    note: 'Check whether our supplier has a cold-snap tariff.',
    url: 'https://harbor-light-post.example/energy/winter-reserve-margin',
    publication: 'Harbor Light Post',
    author: 'Tomas Bergström',
    published: '2026-11-25',
    tags: ['energy']
  }),
  clip(4, 50, {
    title: 'Port retrofit scheme beats its first target',
    quote:
      'The port authority said the shore-power retrofit reached 61 of 80 berths ahead of schedule, cutting hoteling emissions at the quay by about a fifth.',
    url: 'https://harbor-light-post.example/climate/shore-power-retrofit',
    publication: 'Harbor Light Post',
    author: 'Ines Duarte',
    published: '2026-11-20',
    tags: ['climate', 'energy']
  }),
  clip(5, 70, {
    title: 'Alder Review names its book of the year',
    quote:
      'The Alder Review chose a debut novel about a lighthouse keeper’s ledger, praising the way quiet arithmetic carries the whole plot.',
    note: 'Buy the paperback; the library hold list is long.',
    url: 'https://alder-review.example/books/book-of-the-year',
    publication: 'The Alder Review',
    author: 'Petra Nilsen',
    published: '2026-11-30',
    tags: ['culture', 'books']
  }),
  clip(6, 96, {
    title: 'Night train adds a second couchette car',
    quote:
      'The operator added a second couchette car on the northern night train after weekend occupancy passed 90 percent for six weeks running.',
    note: 'Compare against the flight price for the January trip.',
    url: 'https://cobalt-straits.example/transport/night-train-couchette',
    publication: 'Cobalt Straits Times',
    author: 'Yusuf Adeyemi',
    published: '2026-11-27',
    tags: ['transport']
  }),
  clip(7, 120, {
    title: 'Fjord survey maps the kelp recovery',
    quote:
      'A volunteer survey counted kelp on 34 transects and found recovery strongest where boat traffic was restricted, with young fronds reappearing inside two seasons.',
    note: 'Send the link to the coastal group chat.',
    url: 'https://fjord-field.example/science/kelp-recovery-survey',
    publication: 'Fjord & Field Journal',
    author: 'Marit Solheim',
    published: '2026-11-18',
    tags: ['science', 'climate']
  }),
  clip(8, 10, {
    title: 'Markets steady as central bank holds',
    quote:
      'The central bank held its rate and said the next move depends on two more inflation prints, leaving traders to price a slow path either way.',
    note: 'Nothing to act on; keep for the year-end review.',
    url: 'https://meridian-gazette.example/markets/central-bank-holds',
    publication: 'The Meridian Gazette',
    author: 'Ravi Chandran',
    published: '2026-12-01',
    tags: ['markets']
  }),
  clip(9, 30, {
    title: 'Ferry operator pilots Sunday river shuttle',
    quote:
      'The shuttle will run every 40 minutes between the old mill quay and the university landing if the trial clears the safety review next week.',
    url: 'https://harbor-light-post.example/city/ferry-shuttle-trial',
    publication: 'Harbor Light Post',
    author: 'Ines Duarte',
    published: '2026-11-29',
    tags: ['city', 'transport']
  }),
  clip(10, 55, {
    title: 'Review: the quiet arithmetic of a good ledger',
    quote:
      'What saves the novel is not the lighthouse but the ledger: every entry earns its place, and the keeper’s small corrections become the plot’s turning points.',
    note: 'Pair with the Alder Review announcement.',
    url: 'https://alder-review.example/books/ledger-novel-review',
    publication: 'The Alder Review',
    author: 'Petra Nilsen',
    published: '2026-11-22',
    tags: ['culture', 'books']
  }),
  clip(11, 80, {
    title: 'Battery plant picks the old rail yard',
    quote:
      'The consortium chose the rail yard for its grid connection and rail access, and promised 400 jobs in a region that has lost two plants in a decade.',
    url: 'https://cobalt-straits.example/business/battery-plant-rail-yard',
    publication: 'Cobalt Straits Times',
    author: 'Yusuf Adeyemi',
    published: '2026-11-24',
    tags: ['markets', 'energy']
  }),
  clip(12, 140, {
    title: 'Kelp, counted: what the transects showed',
    quote:
      'Transect 12 had no kelp in 2023 and a dense fringe in 2026; the volunteers credit the traffic restriction, not luck, and want the same rules extended north.',
    note: 'Same survey as the Fjord & Field piece — methodology detail.',
    url: 'https://fjord-field.example/science/kelp-recovery-survey',
    publication: 'Fjord & Field Journal',
    author: 'Marit Solheim',
    published: '2026-11-18',
    tags: ['science']
  }),
  clip(13, 170, {
    title: 'Council budget: the line items that moved',
    quote:
      'The library renovation moved up two places after a public petition; the harbour ferry subsidy moved down one, which is what the 9–4 vote was really about.',
    note: 'Budget season — worth re-reading before February.',
    url: 'https://meridian-gazette.example/city/council-budget-lines',
    publication: 'The Meridian Gazette',
    author: 'Ada Lindqvist',
    published: '2026-11-15',
    tags: ['city', 'politics']
  }),
  clip(14, 200, {
    title: 'Why the night train fills up first',
    quote:
      'A couchette berth costs less than a hotel room and arrives before breakfast; the operator says demand is no longer weekend-only.',
    url: 'https://cobalt-straits.example/transport/night-train-couchette',
    publication: 'Cobalt Straits Times',
    author: 'Yusuf Adeyemi',
    published: '2026-11-27',
    tags: ['transport']
  })
]

export const DEMO_SOURCES = [
  { publication: 'The Meridian Gazette', count: 4 },
  { publication: 'Harbor Light Post', count: 3 },
  { publication: 'Cobalt Straits Times', count: 3 },
  { publication: 'The Alder Review', count: 2 },
  { publication: 'Fjord & Field Journal', count: 2 }
]

export const DEMO_TAGS = [
  'books',
  'city',
  'climate',
  'culture',
  'energy',
  'markets',
  'politics',
  'science',
  'tolls',
  'transport'
]
