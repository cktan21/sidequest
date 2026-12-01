import { defaultPreferences, type Attendance, type CampusEvent, type Category, type DemoData, type JournalEntry, type Person, type Registration } from '../domain/model'
import { enrichCommunity } from './communityV3'
import { enrichKai } from './kaiV3'
import { FIXTURE_REVISION, PRIMARY_DEMO_ID, PRIMARY_DEMO_NAME } from './revision'
import { refreshEventPosters } from './posters'

/** A fictional, resettable campus. Never represents university participation data. */
export const SEED_NOW = '2026-11-12T02:00:00.000Z'
export const FIXTURE_V2_PREFIX = 'demo-v2-'
export const FIXTURE_V3_PREFIX = 'demo-v3-'
export const SEED_IDS = {
  primary: PRIMARY_DEMO_ID, newcomer: `${FIXTURE_V3_PREFIX}p-robin`, student: 'p-amira', friend: 'p-jules', organiser: 'p-host',
  primaryEvent: 'e-riso-night', fullEvent: 'e-rooftop-film', screeningEvent: 'e-pantry-shift',
  pendingCheckInEvent: 'e-lunch-sketch', pendingAttendance: 'a-amira-lunch-sketch',
} as const

const at = (local: string) => new Date(`${local}:00+08:00`).toISOString()
const before = (hours: number) => new Date(Date.parse(SEED_NOW) - hours * 3_600_000).toISOString()

function amiraMemory(slug: string, eventId: string, writtenAt: string, text: string, takeaway: string, nextTime: string): JournalEntry {
  const createdAt = at(writtenAt)
  return { id: `${FIXTURE_V2_PREFIX}j-amira-${slug}`, ownerId: SEED_IDS.student, eventId, text, takeaway, nextTime, createdAt, updatedAt: createdAt }
}

function person(id: string, name: string, initials: string, colour: string, bio: string, interests: Category[], social = false, profile: Pick<Person, 'nickname' | 'featuredPatches'> = {}): Person {
  return { id, name, initials, colour, bio, role: 'student', ...profile, preferences: { ...defaultPreferences(), interests, shareStats: social, shareEvents: social, sharePatches: social, friendsBoard: social, campusBoard: social } }
}

type EventInput = Pick<CampusEvent, 'id' | 'title' | 'category' | 'organiserId' | 'summary'> & {
  start: string; hours?: number; art: string
} & Partial<Omit<CampusEvent, 'id' | 'title' | 'category' | 'organiserId' | 'summary' | 'startAt' | 'endAt'>>

function event(input: EventInput): CampusEvent {
  const { start, hours = 2, art, ...details } = input
  const startAt = at(start)
  return {
    description: `${input.summary} This is a small, student-run session. You can ask questions, take a break, or leave when you need to. The organiser will explain the activity before you begin.`,
    firstMinutes: 'Find the host at the meeting point, say hello, and hear a short introduction before joining the activity.',
    preparation: 'Bring a water bottle. Everything else needed for the session is provided.',
    accessibility: 'Step-free access to the listed meeting point. Contact the host in this demo for details about activity adjustments.',
    eligibility: 'Open to students, including exchange students. No club membership required.',
    language: 'English; ask the host about other language support.',
    beginnerFriendly: true, startAt,
    endAt: new Date(Date.parse(startAt) + hours * 3_600_000).toISOString(),
    venue: 'Campus activity studio', meetingPoint: 'Meet at the ground-floor entrance beside the event sign.',
    cost: 0, capacity: 12, screening: false, checkInCode: `SQ-${input.id.slice(2).replaceAll('-', '').slice(0, 6).toUpperCase()}`,
    poster: `/media/posters/${art}.svg`, posterAlt: `Original illustrated poster for ${input.title}; event details are repeated in text.`,
    serviceStatus: input.category === 'Volunteering' ? 'not-approved' : 'not-applicable', status: 'published',
    ...details,
  }
}

function makeEvents(): CampusEvent[] {
  const original = [
    event({ id: 'e-riso-01', title: 'Two-colour beginnings', category: 'Arts', organiserId: 'o-paper', start: '2026-10-07T18:00', art: 'riso-01', summary: 'Make a two-colour print from simple shapes and see how inks overlap.', venue: 'Paper Room studio', meetingPoint: 'Studio entrance, Level 1; look for the coral paper banner.' }),
    event({ id: 'e-run-01', title: 'The conversational 3K', category: 'Sports', organiserId: 'o-motion', start: '2026-10-12T18:00', hours: 1, art: 'run-01', summary: 'A relaxed three-kilometre loop with a walking option and regrouping stops.', venue: 'Campus Green', meetingPoint: 'Water fountain at the west end of Campus Green.', preparation: 'Comfortable shoes, water, and a small towel.', accessibility: 'Paved route with kerb ramps. Walkers welcome; contact the host for the route map.' }),
    event({ id: 'e-pantry-01', title: 'Pantry packing table', category: 'Volunteering', organiserId: 'o-hands', start: '2026-10-17T10:00', art: 'pantry-01', summary: 'Sort and pack shelf-stable pantry items with a student volunteer team.', venue: 'Community packing room', meetingPoint: 'Ground-floor reception desk.', preparation: 'Closed-toe shoes; tell the host about handling or food-contact restrictions.', serviceStatus: 'not-approved' }),
    event({ id: 'e-riso-02', title: 'A postcard for nowhere', category: 'Arts', organiserId: 'o-paper', start: '2026-10-20T18:00', art: 'riso-02', repeatOf: 'e-riso-01', summary: 'Print a postcard for an imaginary place using cut paper and two inks.', venue: 'Paper Room studio', meetingPoint: 'Studio entrance, Level 1; look for the coral paper banner.' }),
    event({ id: 'e-language-01', title: 'Words around the table', category: 'Culture', organiserId: 'o-table', start: '2026-10-22T17:00', hours: 1.5, art: 'language-01', summary: 'Share a favourite everyday phrase and learn how someone else says it.', venue: 'Student commons, long table', meetingPoint: 'Round welcome sign beside the main commons entrance.', language: 'English facilitation; everyone may introduce words in a language they choose.' }),
    event({ id: 'e-repair-01', title: 'A stitch worth keeping', category: 'Skills', organiserId: 'o-lab', start: '2026-10-27T18:00', art: 'repair-01', summary: 'Learn a running stitch and mend one small tear with visible thread.', venue: 'Open Lab workroom', meetingPoint: 'Level 2 lift lobby, beside the workroom.', preparation: 'Bring one clean garment with a small tear, or use a practice swatch.' }),
    event({ id: 'e-badminton-01', title: 'Rally without the score', category: 'Sports', organiserId: 'o-motion', start: '2026-10-29T18:30', hours: 1.5, art: 'badminton-01', summary: 'Learn a serve, swap partners, and enjoy friendly rallies without a tournament.', venue: 'Campus sports hall, Court 2', meetingPoint: 'Bench beside the sports hall entrance.', preparation: 'Non-marking sports shoes and water. Loan rackets are available.', accessibility: 'Step-free hall and seated rest area; ask the host about adapted drills.' }),
    event({ id: 'e-riso-03', title: 'Overprint club', category: 'Arts', organiserId: 'o-paper', start: '2026-11-02T18:00', art: 'riso-03', repeatOf: 'e-riso-01', summary: 'Turn two loose layers into a small print with a surprising third colour.', venue: 'Paper Room studio', meetingPoint: 'Studio entrance, Level 1; look for the coral paper banner.' }),
    event({ id: 'e-interview-01', title: 'One story, out loud', category: 'Career', organiserId: 'o-career', start: '2026-11-04T17:30', hours: 1.5, art: 'interview-01', summary: 'Practise a short interview story with a peer and exchange specific feedback.', venue: 'Learning room 3', meetingPoint: 'Ground-floor lobby of the learning rooms.', preparation: 'Think of one project, job, or volunteering experience. No CV required.' }),
    event({ id: 'e-photo-01', title: 'Light on the ordinary', category: 'Arts', organiserId: 'o-paper', start: '2026-11-05T16:30', hours: 1.5, art: 'photo-01', summary: 'Find shapes and light around campus using any phone camera.', venue: 'Campus Green and covered walkways', meetingPoint: 'Campus Green information board.', preparation: 'Any charged camera or phone. No specialist kit needed.', accessibility: 'Short, step-free route; indoor option if it rains.' }),
    event({ id: 'e-walk-01', title: 'A campus in small stories', category: 'Culture', organiserId: 'o-table', start: '2026-11-07T10:00', hours: 1.5, art: 'walk-01', summary: 'Trade personal observations on a slow, guided walk around campus.', venue: 'Campus covered walkways', meetingPoint: 'Main library ground-floor entrance.', accessibility: 'Step-free route with seats and covered rest stops.' }),
    event({ id: 'e-garden-01', title: 'Small plots, shared care', category: 'Volunteering', organiserId: 'o-hands', start: '2026-11-10T17:00', hours: 1.5, art: 'garden-01', summary: 'Help repot herbs and tidy a community garden with guided tasks.', venue: 'Community garden courtyard', meetingPoint: 'Garden gate beside the ground-floor lift lobby.', preparation: 'Closed-toe shoes and water. Gloves provided.', accessibility: 'Paved access and raised beds. Seated tasks available.', serviceStatus: 'not-approved' }),
    event({ id: 'e-lunch-sketch', title: 'A page before lunch', category: 'Arts', organiserId: 'o-paper', start: '2026-11-12T09:00', art: 'lunch-sketch', summary: 'Start the day with loose lines and a shared table. Stay for a page or the whole session.', venue: 'Paper Room studio', meetingPoint: 'Studio entrance, Level 1; host Sam has the blue sketchbook.', firstMinutes: 'Sam will help you find a seat, offer a pencil, and demonstrate a two-minute warm-up.', checkInCode: 'PAGE12' }),
    event({ id: 'e-riso-night', title: 'Riso after hours', category: 'Arts', organiserId: 'o-paper', start: '2026-11-12T18:00', art: 'riso-night', repeatOf: 'e-riso-01', summary: 'Two inks. One small print. Try riso-inspired layering with the Paper Room crew.', description: 'Make an original A5 print with cut-paper shapes, a tabletop roller, and two water-based inks. We will show how overlapping layers create a third colour, then you can make your own composition. This beginner session uses hand-printing techniques; it does not require experience with a risograph machine. Materials and cleanup time are included. You can observe before trying, and a seated workspace is available.', firstMinutes: 'Meet Sam at the studio door. Choose a seat, see a five-minute print demo, then try one small practice layer.', preparation: 'Wear something you do not mind getting a little ink on. Aprons, paper and inks are included.', venue: 'Paper Room studio, Level 1', meetingPoint: 'Ground-floor studio door beside the coral paper banner. Sam will be there from 17:50.', accessibility: 'Step-free entrance, seated tables and a quiet break corner. Water-based inks have a mild smell; ask about observing or working away from the ink table.', cost: 4, capacity: 12, checkInCode: 'INK12', video: '/media/clips/riso-night.mp4', captions: '/media/clips/riso-night.vtt' }),
    event({ id: 'e-rooftop-film', title: 'Roof / frame', category: 'Arts', organiserId: 'o-paper', start: '2026-11-13T19:00', art: 'rooftop-film', summary: 'Student-made short films, an open sky, and time to talk after the credits.', description: 'An intimate screening of original short films shared by their student makers. The demo features no third-party film footage. There is a short introduction, a screening, and an optional conversation with the student hosts. This session is currently full; joining its waitlist does not reserve a seat.', firstMinutes: 'Check in with Sam at the lift lobby, find a seat, and hear a short introduction to the programme.', venue: 'Arts terrace, Level 3', meetingPoint: 'Level 3 lift lobby; the host will guide the group to the terrace.', preparation: 'Bring water and a light layer. The host will move the session indoors if it rains.', accessibility: 'Lift access and chairs with backs. English captions on all screened works in this fictional programme.', capacity: 3, checkInCode: 'FRAME13', video: '/media/clips/rooftop-film.mp4', captions: '/media/clips/rooftop-film.vtt' }),
    event({ id: 'e-food-stories', title: 'A recipe, a story', category: 'Culture', organiserId: 'o-table', start: '2026-11-14T11:00', hours: 1.5, art: 'food-stories', summary: 'Bring a food memory, sketch a recipe, and hear the stories around the table.', venue: 'Student commons, long table', meetingPoint: 'Main commons entrance; look for the illustrated recipe cards.', preparation: 'Bring a recipe idea or a photo if you like. No food purchase or sharing required.', language: 'English facilitation. You can write recipe names in any language and explain them in your own words.' }),
    event({ id: 'e-pantry-shift', title: 'Pack a little care', category: 'Volunteering', organiserId: 'o-hands', start: '2026-11-14T09:00', art: 'pantry-shift', repeatOf: 'e-pantry-01', summary: 'Request a place on a guided pantry-packing shift with Neighbourhood Hands.', firstMinutes: 'Meet the host at reception for a task briefing and a choice of seated or standing roles.', preparation: 'Closed-toe shoes. Tell the host about any food-contact restrictions before attending.', venue: 'Community packing room', meetingPoint: 'Ground-floor reception desk; host Dev arrives at 08:45.', screening: true, capacity: 6, eligibility: 'Students aged 18 or above. The host reviews each request and confirms task suitability before a place is reserved.', accessibility: 'Step-free packing room. Seated sorting and labelling roles available.', serviceStatus: 'not-approved' }),
    event({ id: 'e-run-02', title: 'Sunday, at talking pace', category: 'Sports', organiserId: 'o-motion', start: '2026-11-15T08:00', hours: 1, art: 'run-02', repeatOf: 'e-run-01', summary: 'A relaxed loop with walking and jogging groups, both finishing together.', venue: 'Campus Green', meetingPoint: 'Water fountain at the west end of Campus Green.', preparation: 'Comfortable shoes, water, and sun protection.', accessibility: 'Paved route with rest stops. A shorter walking route is available.' }),
    event({ id: 'e-repair-02', title: 'Keep the good shirt', category: 'Skills', organiserId: 'o-lab', start: '2026-11-16T18:00', art: 'repair-02', repeatOf: 'e-repair-01', summary: 'Give a well-loved shirt another chapter with a visible patch or simple repair.', venue: 'Open Lab workroom', meetingPoint: 'Level 2 lift lobby, beside the workroom.', preparation: 'Bring a clean garment or work on a provided swatch. Needles and thread supplied.' }),
    event({ id: 'e-improv', title: 'Yes, and a little more', category: 'Arts', organiserId: 'o-paper', start: '2026-11-17T18:30', hours: 1.5, art: 'improv', summary: 'Friendly theatre games for people who want to try, not audition.', venue: 'Black-box rehearsal room', meetingPoint: 'Ground-floor rehearsal room entrance.', firstMinutes: 'Learn names, try a gentle warm-up, and choose whether to join the first game or watch.', accessibility: 'Step-free room. All games can be adapted for seated participation. Watching is welcome.' }),
    event({ id: 'e-first-cv', title: 'A CV with a starting point', category: 'Career', organiserId: 'o-career', start: '2026-11-18T17:00', hours: 1.5, art: 'first-cv', repeatOf: 'e-interview-01', summary: 'Turn one real experience into a clear CV bullet with a peer.', venue: 'Learning room 3', meetingPoint: 'Ground-floor lobby of the learning rooms.', preparation: 'Bring a laptop or paper. A draft CV is optional; remove private contact details before sharing.', description: 'A student-led practice session, not a recruitment assessment. We will work from a simple example, then help one another describe a real contribution. You choose what to share and can work alone. Hosts provide peer feedback, not professional hiring advice.' }),
    event({ id: 'e-badminton-02', title: 'Rally, reset, repeat', category: 'Sports', organiserId: 'o-motion', start: '2026-11-19T18:30', hours: 1.5, art: 'badminton-02', repeatOf: 'e-badminton-01', summary: 'A beginner-friendly court session with loan rackets and plenty of resets.', venue: 'Campus sports hall, Court 2', meetingPoint: 'Bench beside the sports hall entrance.', preparation: 'Non-marking sports shoes and water. Rackets supplied.', capacity: 8 }),
    event({ id: 'e-photo-02', title: 'Five frames from here', category: 'Arts', organiserId: 'o-paper', start: '2026-11-20T16:30', hours: 1.5, art: 'photo-02', repeatOf: 'e-photo-01', summary: 'Find five small compositions on a slow photo walk through campus.', venue: 'Campus Green and covered walkways', meetingPoint: 'Campus Green information board.', preparation: 'Bring a charged phone or camera.', accessibility: 'Step-free route with indoor rain option. Sharing photos afterward is optional.' }),
    event({ id: 'e-garden-02', title: 'Room for one more leaf', category: 'Volunteering', organiserId: 'o-hands', start: '2026-11-21T09:00', hours: 1.5, art: 'garden-02', repeatOf: 'e-garden-01', summary: 'Repot herbs, label seedlings, and learn one small garden task.', venue: 'Community garden courtyard', meetingPoint: 'Garden gate beside the ground-floor lift lobby.', preparation: 'Closed-toe shoes and water. Gloves supplied.', accessibility: 'Raised beds and seated labelling tasks; paved, step-free access.', serviceStatus: 'not-approved' }),
    event({ id: 'e-rain-walk', title: 'Streets in small print', category: 'Culture', organiserId: 'o-table', start: '2026-11-22T10:00', hours: 1.5, art: 'rain-walk', repeatOf: 'e-walk-01', summary: 'A slow walk to notice the lettering and stories around campus.', venue: 'Campus covered walkways', meetingPoint: 'Main library ground-floor entrance.', status: 'cancelled', cancelReason: 'The student host is unavailable. No replacement date has been announced.' }),
    event({ id: 'e-zine-draft', title: 'Fold a tiny world', category: 'Arts', organiserId: 'o-paper', start: '2026-11-24T18:00', art: 'zine-draft', summary: 'A one-sheet zine workshop currently being planned by Paper Room.', venue: 'Paper Room studio', meetingPoint: 'Studio entrance, Level 1.', status: 'draft', capacity: 10 }),
  ]

  const repeatSlots = [
    { sourceId: 'e-riso-01', slug: 'two-colour-saturday', title: 'Two-colour beginnings · Saturday session', start: '2026-10-10T10:00', checkInCode: 'COLOUR10' },
    { sourceId: 'e-pantry-01', slug: 'pantry-sorting', title: 'Pantry packing table · Saturday shift', start: '2026-10-24T09:00', checkInCode: 'PACK24' },
    { sourceId: 'e-repair-01', slug: 'repair-practice', title: 'A stitch worth keeping · practice table', start: '2026-10-31T10:00', checkInCode: 'STITCH31' },
    { sourceId: 'e-pantry-01', slug: 'pantry-evening', title: 'Pantry packing table · evening shift', start: '2026-11-11T17:30', checkInCode: 'PACK11' },
    { sourceId: 'e-riso-night', slug: 'riso-night-repeat', title: 'Riso after hours · second session', start: '2026-11-23T18:00', checkInCode: 'INK23' },
    { sourceId: 'e-language-01', slug: 'words-table-repeat', title: 'Words around the table · second session', start: '2026-11-25T17:00', checkInCode: 'WORDS25' },
    { sourceId: 'e-photo-02', slug: 'photo-walk-repeat', title: 'Five frames from here · second walk', start: '2026-11-27T16:30', checkInCode: 'PHOTO27' },
    { sourceId: 'e-garden-02', slug: 'garden-repeat', title: 'Room for one more leaf · second session', start: '2026-11-28T09:00', checkInCode: 'GROW28' },
    { sourceId: 'e-repair-01', slug: 'mending-repeat', title: 'A stitch worth keeping · open table', start: '2026-12-01T18:00', checkInCode: 'STITCH01' },
    { sourceId: 'e-badminton-02', slug: 'rally-repeat', title: 'Rally, reset, repeat · second session', start: '2026-12-03T18:30', checkInCode: 'RALLY03' },
  ]
  const repeats = repeatSlots.map(({ sourceId, slug, title, start, checkInCode }): CampusEvent => {
    const { video, captions, ...source } = original.find(e => e.id === sourceId)!
    const startAt = at(start)
    const endAt = new Date(Date.parse(startAt) + Date.parse(source.endAt) - Date.parse(source.startAt)).toISOString()
    // This session receives its own date-specific artwork after all fixture events have been assembled.
    return { ...source, id: `${FIXTURE_V2_PREFIX}e-${slug}`, title, startAt, endAt, checkInCode,
      repeatOf: source.repeatOf ?? source.id, poster: '', posterAlt: '' }
  })
  return [...original, ...repeats]
}

/** Each call is fresh, with an advancing clock anchored to the same fictional instant. */
export function createSeed(): DemoData {
  const people: Person[] = [
    person(SEED_IDS.primary, PRIMARY_DEMO_NAME, 'KT', '#005B55', 'Usually near a window with a camera or a half-mended tote. I like student-run things with a low-pressure start.', ['Arts', 'Skills'], true, { nickname: 'Window Seat', featuredPatches: ['explorer', 'familiar-face', 'together'] }),
    person(SEED_IDS.newcomer, 'Robin Lim', 'RL', '#786240', 'New here and looking for a friendly first event. Curious about making things and trying a practical skill.', ['Arts', 'Skills']),
    person('p-amira', 'Amira Rahman', 'AR', '#764248', 'Usually carrying a sketchbook. Happy to try something with a friend.', ['Arts', 'Volunteering', 'Culture'], true, { nickname: 'Ink Trail', featuredPatches: ['explorer', 'familiar-face', 'three-week'] }),
    person('p-jules', 'Jules Lim', 'JL', '#315A70', 'Small prints, long walks, and a badminton rally or two.', ['Arts', 'Sports'], true, { nickname: 'Blue Racket', featuredPatches: ['three-week', 'rhythm'] }),
    person('p-wei', 'Wei Chen', 'WC', '#69552B', 'Learning to repair things before replacing them.', ['Skills', 'Career'], true),
    person('p-nisha', 'Nisha Menon', 'NM', '#645081', 'Here for stories, theatre games, and a good conversation.', ['Culture', 'Arts'], true, { nickname: 'Story Sprout', featuredPatches: ['rhythm'] }),
    person('p-dev', 'Dev Kumar', 'DK', '#3B6653', 'Likes practical tasks and meeting the people behind them.', ['Volunteering', 'Sports'], true, { nickname: 'Basil Buddy', featuredPatches: ['familiar-face'] }),
    person('p-mei', 'Mei Wong', 'MW', '#835428', 'Trying a new activity when the timetable leaves room.', ['Career', 'Skills'], true),
    person('p-aria', 'Aria Tan', 'AT', '#42636D', 'Back after a busy few weeks. Keeping my own pace.', ['Arts', 'Culture']),
    person('p-zara', 'Zara Aziz', 'ZA', '#694C6C', 'One good first session so far. Looking for a second.', ['Volunteering', 'Culture']),
    { ...person('p-host', 'Sam Lee', 'SL', '#005B55', 'Student host with Paper Room. I will meet newcomers at the studio door.', ['Arts']), role: 'organiser', organiserId: 'o-paper' },
    { ...person(`${FIXTURE_V3_PREFIX}p-host-motion`, 'Halima Noor', 'HN', '#315A70', 'I lead the easy-pace group at Campus Motion.', ['Sports']), role: 'organiser', organiserId: 'o-motion' },
    { ...person(`${FIXTURE_V3_PREFIX}p-host-hands`, 'Elliot Koh', 'EK', '#3B6653', 'I set up the packing tables with Neighbourhood Hands.', ['Volunteering']), role: 'organiser', organiserId: 'o-hands' },
    { ...person(`${FIXTURE_V3_PREFIX}p-host-table`, 'Farah Nasir', 'FN', '#764248', 'I keep a spare chair at the Table Stories sessions.', ['Culture']), role: 'organiser', organiserId: 'o-table' },
    { ...person(`${FIXTURE_V3_PREFIX}p-host-lab`, 'Zhi Han Low', 'ZL', '#69552B', 'I run the beginner repair tables at Open Lab.', ['Skills']), role: 'organiser', organiserId: 'o-lab' },
    { ...person(`${FIXTURE_V3_PREFIX}p-host-career`, 'Sana Iqbal', 'SI', '#645081', 'I facilitate peer practice with Career Commons.', ['Career']), role: 'organiser', organiserId: 'o-career' },
  ]
  // One established student shares statistics, but not event history or patches.
  people.find(p => p.id === 'p-wei')!.preferences.shareEvents = false
  people.find(p => p.id === 'p-wei')!.preferences.sharePatches = false
  const events = makeEvents()
  const registrations: Registration[] = []
  const attendance: Attendance[] = []
  const recordId = (kind: 'r' | 'a', personId: string, eventId: string, newFixture: boolean) => {
    const slug = eventId.replace(FIXTURE_V2_PREFIX, '').slice(2)
    return `${newFixture ? FIXTURE_V2_PREFIX : ''}${kind}-${personId.slice(2)}-${slug}`
  }
  const register = (personId: string, eventId: string, status: Registration['status'] = 'confirmed', createdAt = before(30), newFixture = false) => {
    const row: Registration = { id: recordId('r', personId, eventId, newFixture), personId, eventId, status, createdAt, updatedAt: createdAt }
    registrations.push(row)
    return row
  }
  const attend = (personId: string, eventId: string, status: Attendance['status'] = 'confirmed', { newFixture = false, booked = true } = {}) => {
    const session = events.find(e => e.id === eventId)!
    if (booked) {
      const createdAt = new Date(Date.parse(session.startAt) - 3 * 86_400_000).toISOString()
      register(personId, eventId, 'confirmed', createdAt, newFixture)
    }
    const updatedAt = status === 'pending' ? at('2026-11-12T09:05') : session.endAt
    const audit: Attendance['audit'] = status === 'corrected'
      ? [{ at: session.endAt, actorId: 'p-host', status: 'confirmed' }, { at: updatedAt, actorId: 'p-host', status: 'corrected', reason: 'Host corrected an erroneous sign-in; the student did not attend this session.' }]
      : [{ at: updatedAt, actorId: status === 'pending' ? personId : 'p-host', status }]
    attendance.push({ id: recordId('a', personId, eventId, newFixture), personId, eventId, status,
      occurredAt: session.startAt, organiserId: session.organiserId, category: session.category, updatedAt,
      audit })
  }
  const history: Record<string, string[]> = {
    'p-amira': ['e-riso-01', 'e-run-01', 'e-pantry-01', 'e-riso-02', 'e-repair-01', 'e-riso-03', 'e-photo-01', 'e-walk-01'],
    'p-jules': ['e-riso-01', 'e-run-01', 'e-riso-02', 'e-badminton-01', 'e-riso-03', 'e-photo-01', 'e-garden-01'],
    'p-wei': ['e-repair-01', 'e-interview-01', 'e-photo-01'],
    'p-nisha': ['e-language-01', 'e-riso-03', 'e-walk-01'],
    'p-dev': ['e-pantry-01', 'e-run-01', 'e-garden-01'],
    'p-mei': ['e-interview-01'],
    'p-aria': ['e-riso-01', 'e-run-01', 'e-language-01'],
    'p-zara': ['e-garden-01'],
  }
  Object.entries(history).forEach(([personId, ids]) => ids.forEach(id => attend(personId, id)))
  // Verified history is independent of reservations (e.g. a host's walk-in roster).
  const addedAmiraHistory = [
    { eventId: `${FIXTURE_V2_PREFIX}e-two-colour-saturday`, booked: true },
    { eventId: 'e-language-01', booked: false },
    { eventId: `${FIXTURE_V2_PREFIX}e-pantry-sorting`, booked: false },
    { eventId: 'e-badminton-01', booked: false },
    { eventId: `${FIXTURE_V2_PREFIX}e-repair-practice`, booked: true },
    { eventId: 'e-interview-01', booked: false },
    { eventId: 'e-garden-01', booked: false },
    { eventId: `${FIXTURE_V2_PREFIX}e-pantry-evening`, booked: false },
  ]
  addedAmiraHistory.forEach(({ eventId, booked }) => attend('p-amira', eventId, 'confirmed', { newFixture: true, booked }))
  attend('p-dev', `${FIXTURE_V2_PREFIX}e-pantry-evening`, 'confirmed', { newFixture: true, booked: false })
  attend('p-amira', 'e-lunch-sketch', 'pending')
  attend('p-wei', 'e-badminton-01', 'corrected')
  ;['p-amira', 'p-jules', 'p-nisha'].forEach(id => register(id, 'e-riso-night'))
  ;['p-jules', 'p-wei', 'p-nisha'].forEach(id => register(id, 'e-rooftop-film'))
  register('p-amira', 'e-rooftop-film', 'waitlisted', before(24))
  register('p-dev', 'e-rooftop-film', 'waitlisted', before(12))
  register('p-zara', 'e-pantry-shift', 'requested', before(8))
  register('p-dev', 'e-pantry-shift', 'confirmed', before(48))
  register('p-mei', 'e-pantry-shift', 'declined', before(20))
  register('p-amira', 'e-repair-02', 'confirmed')
  register('p-jules', 'e-run-02', 'confirmed')
  register('p-wei', 'e-first-cv', 'confirmed')
  register('p-nisha', 'e-food-stories', 'confirmed')
  register('p-aria', 'e-improv', 'offered', before(1)).offeredUntil = at('2026-11-12T12:00')
  register('p-mei', 'e-badminton-02', 'offered', before(8)).offeredUntil = at('2026-11-12T09:00')
  register('p-zara', 'e-rain-walk', 'cancelled', before(3))
  const addedAmiraBookings = [
    { eventId: 'e-run-02', hoursAgo: 36 },
    { eventId: 'e-photo-02', hoursAgo: 28 },
    { eventId: `${FIXTURE_V2_PREFIX}e-words-table-repeat`, hoursAgo: 15 },
    { eventId: `${FIXTURE_V2_PREFIX}e-garden-repeat`, hoursAgo: 10 },
  ]
  addedAmiraBookings.forEach(({ eventId, hoursAgo }) => register('p-amira', eventId, 'confirmed', before(hoursAgo), true))
  const data: DemoData = {
    version: 1, fixtureRevision: FIXTURE_REVISION, activePersonId: SEED_IDS.primary,
    clock: { at: SEED_NOW, changedAt: Date.now(), frozen: false }, people,
    organisers: [
      { id: 'o-paper', name: 'Paper Room', bio: 'A fictional student arts collective for small prints, everyday pictures and trying things together.', contact: 'Ask Sam in the organiser demo workspace.', verified: true },
      { id: 'o-motion', name: 'Campus Motion', bio: 'A fictional student group for friendly movement and beginner sessions.', contact: 'Use the organiser contact option in this local demo.', verified: true },
      { id: 'o-hands', name: 'Neighbourhood Hands', bio: 'A fictional student volunteer group. Listed sessions do not grant approved service hours.', contact: 'Use the organiser contact option in this local demo.', verified: true },
      { id: 'o-table', name: 'Table Stories', bio: 'A fictional student cultural circle sharing words, recipes and everyday stories.', contact: 'Use the organiser contact option in this local demo.', verified: false },
      { id: 'o-lab', name: 'Open Lab', bio: 'A fictional student skills group for mending, making and learning together.', contact: 'Use the organiser contact option in this local demo.', verified: true },
      { id: 'o-career', name: 'Career Commons', bio: 'A fictional peer practice group, independent of any university career service.', contact: 'Use the organiser contact option in this local demo.', verified: false },
    ], events, registrations, attendance,
    saves: [{ personId: 'p-amira', eventId: 'e-garden-02', at: before(18) }, { personId: 'p-jules', eventId: 'e-repair-02', at: before(12) }, { personId: 'p-zara', eventId: 'e-food-stories', at: before(6) }],
    signals: [],
    friendships: [
      { id: 'f-amira-jules', personIds: ['p-amira', 'p-jules'], at: at('2026-10-01T12:00') },
      { id: 'f-amira-wei', personIds: ['p-amira', 'p-wei'], at: at('2026-10-20T12:00') },
      { id: 'f-amira-nisha', personIds: ['p-amira', 'p-nisha'], at: at('2026-10-22T12:00') },
      { id: 'f-jules-dev', personIds: ['p-jules', 'p-dev'], at: at('2026-10-10T12:00') },
    ],
    invites: [
      { id: 'i-riso-amira-jules', fromId: 'p-amira', toId: 'p-jules', eventId: 'e-riso-night', status: 'accepted', createdAt: before(48), updatedAt: before(36) },
      { id: 'i-repair-amira-wei', fromId: 'p-amira', toId: 'p-wei', eventId: 'e-repair-02', status: 'pending', createdAt: before(4), updatedAt: before(4) },
      { id: 'i-food-nisha-amira', fromId: 'p-nisha', toId: 'p-amira', eventId: 'e-food-stories', status: 'pending', createdAt: before(2), updatedAt: before(2) },
    ],
    sharedPlans: [{ id: 'sp-riso', inviteId: 'i-riso-amira-jules', eventId: 'e-riso-night', creatorId: 'p-amira', partnerId: 'p-jules', at: at('2026-11-12T17:45'), location: 'Main library ground-floor entrance, beside the return slot.', status: 'accepted' }],
    circles: [
      { id: 'c-small-adventures', name: 'Small adventures', ownerId: 'p-amira', startAt: at('2026-11-01T00:00'), endAt: at('2026-12-01T00:00'), members: [
        { personId: 'p-amira', status: 'accepted', acceptedAt: at('2026-11-01T09:00') },
        { personId: 'p-jules', status: 'accepted', acceptedAt: at('2026-11-01T10:00') },
        { personId: 'p-wei', status: 'accepted', acceptedAt: at('2026-11-06T10:00') },
        { personId: 'p-nisha', status: 'pending' },
      ] },
      { id: 'c-weekend-window', name: 'A weekend window', ownerId: 'p-jules', startAt: at('2026-11-08T00:00'), endAt: at('2026-12-08T00:00'), members: [
        { personId: 'p-jules', status: 'accepted', acceptedAt: at('2026-11-08T10:00') },
        { personId: 'p-dev', status: 'accepted', acceptedAt: at('2026-11-08T12:00') },
        { personId: 'p-amira', status: 'pending' },
      ] },
    ],
    arrivalPlans: [
      { personId: 'p-amira', eventId: 'e-riso-night', leaveAt: at('2026-11-12T17:30'), from: 'Main library study table' },
      { personId: 'p-amira', eventId: `${FIXTURE_V2_PREFIX}e-words-table-repeat`, leaveAt: at('2026-11-25T16:45'), from: 'Library reading room' },
      { personId: 'p-amira', eventId: `${FIXTURE_V2_PREFIX}e-garden-repeat`, leaveAt: at('2026-11-28T08:40'), from: 'West campus gate' },
    ],
    goals: [{ personId: 'p-zara', startedAt: at('2026-11-01T09:00'), active: true }, { personId: 'p-amira', startedAt: at('2026-10-01T09:00'), active: false }],
    notices: [
      { id: 'n-pending-amira', personId: 'p-amira', eventId: 'e-lunch-sketch', kind: 'attendance', title: 'Check-in received', body: 'Sam will confirm attendance after checking the session roster. No points are added while it is pending.', createdAt: at('2026-11-12T09:05'), href: '/events/e-lunch-sketch' },
      { id: 'n-invite-amira', personId: 'p-amira', eventId: 'e-food-stories', kind: 'invite', title: 'Nisha invited you', body: 'Take a look at A recipe, a story. Accepting this invitation does not reserve a place.', createdAt: before(2), href: '/events/e-food-stories' },
      { id: 'n-invite-wei', personId: 'p-wei', eventId: 'e-repair-02', kind: 'invite', title: 'Amira invited you', body: 'Keep the good shirt is on Monday. You can choose whether to register.', createdAt: before(4), href: '/events/e-repair-02' },
      { id: 'n-offer-aria', personId: 'p-aria', eventId: 'e-improv', kind: 'offer', title: 'A place is available', body: 'Accept your offered place by 12:00 SGT today. The offer is not a confirmed reservation.', createdAt: before(1), href: '/events/e-improv' },
      { id: 'n-cancel-zara', personId: 'p-zara', eventId: 'e-rain-walk', kind: 'update', title: 'Streets in small print was cancelled', body: 'The host is unavailable. Your booking has been cancelled; no replacement date is announced.', createdAt: before(3), href: '/events/e-rain-walk' },
      { id: 'n-plan-jules', personId: 'p-jules', eventId: 'e-riso-night', kind: 'plan', title: 'Your meeting plan is set', body: 'Meet Amira at the main library entrance at 17:45. Each of you still has a separate reservation.', createdAt: before(12), readAt: before(10), href: '/events/e-riso-night' },
    ],
    journals: [
      { id: 'j-amira-riso', ownerId: 'p-amira', eventId: 'e-riso-03', text: 'I layered a coral circle over a blue cutout and liked the unexpected shape in the overlap. Jules helped me hold the paper steady. My first print smudged, so I made a second one more slowly.', takeaway: 'Leaving some empty space made the print easier to read.', nextTime: 'Try a smaller roller and bring a sketch of two shapes.', createdAt: at('2026-11-02T21:00'), updatedAt: at('2026-11-02T21:00') },
      { id: 'j-amira-photo', ownerId: 'p-amira', eventId: 'e-photo-01', text: 'I took five photos of shadows along the covered walkway. The host suggested moving a little closer instead of zooming. I kept one frame of a railing shadow.', takeaway: 'A simple shape can be enough for a photograph.', nextTime: 'Try the same spot in the morning.', createdAt: at('2026-11-05T20:00'), updatedAt: at('2026-11-05T20:00') },
      { id: 'j-jules-garden', ownerId: 'p-jules', eventId: 'e-garden-01', text: 'I labelled six herb pots and repotted a small basil plant. Dev showed me how to loosen the roots gently.', takeaway: 'Do the small steps carefully rather than rushing through every task.', nextTime: 'Choose another seated labelling task.', createdAt: at('2026-11-10T20:00'), updatedAt: at('2026-11-10T20:00') },
      amiraMemory('two-colour-saturday', `${FIXTURE_V2_PREFIX}e-two-colour-saturday`, '2026-10-10T14:15',
        'I returned to the print table with a shape I had drawn on the bus. The first pull was too dark; someone lent me a scrap to test a lighter pass before I tried again.',
        'A small test is worth the extra sheet of paper.', 'Save one offcut from each print as a colour reference.'),
      amiraMemory('pantry-table', 'e-pantry-01', '2026-10-17T15:00',
        'I started by checking tins, then packed a row of boxes with Dev. Once we put the labels facing the same way, it was much easier to spot what was missing.',
        'Ask how the next person uses the work before changing the setup.', 'Try the sorting table as well as packing.'),
      amiraMemory('words-table', 'e-language-01', '2026-10-22T20:00',
        'I brought a phrase my aunt says when she hands me a second helping. At first I gave a literal translation; it made more sense when I told the story about the kitchen.',
        'The story behind a phrase can matter more than a perfect translation.', 'Ask someone which phrase they grew up hearing.'),
      amiraMemory('running-stitch', 'e-repair-01', '2026-10-27T21:10',
        'I practised on a swatch, then repaired the inside pocket of my tote. The first stitches bunched because I pulled them tight; the pocket lay flat once I loosened my grip.',
        'Thread only needs enough tension to hold the two edges together.', 'Bring the shirt with the frayed cuff next time.'),
      amiraMemory('covered-walk', 'e-walk-01', '2026-11-07T13:00',
        'Nisha pointed out how the sound changed under the covered walkway after rain. I usually hurry between buildings; at a slower pace I noticed two benches I had never seen.',
        'A familiar route feels different when someone else leads.', 'Take a quieter walk here before the next early class.'),
      amiraMemory('pantry-evening', `${FIXTURE_V2_PREFIX}e-pantry-evening`, '2026-11-11T20:30',
        'I took the labelling spot and showed a new volunteer where to find the markers. We kept the spare labels at the centre of the table so the next shift could find them.',
        'Leaving the next shift a clear table is part of the work.', 'Take five minutes at the end to restock before leaving.'),
    ],
    recaps: [{ id: 'recap-amira-print', ownerId: 'p-amira', entryIds: ['j-amira-riso'], text: 'What happened: I layered a coral circle over a blue cutout.\nTakeaway: Leaving some empty space made the print easier to read.\nNext time: Try a smaller roller and bring a sketch of two shapes.', createdAt: at('2026-11-03T10:00') }],
  }
  enrichCommunity(data)
  enrichKai(data, SEED_IDS.primary, FIXTURE_V3_PREFIX)
  refreshEventPosters(data.events)
  return data
}
