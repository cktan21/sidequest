import {
  defaultPreferences, type CampusEvent, type Category, type DemoData, type Invite,
  type Person, type Preferences, type RegistrationStatus, type SharedPlan,
} from '../domain/model'

const prefix = 'demo-v3-campus-'
const studentId = (slug: string) => `${prefix}p-${slug}`
const hostId = (slug: string) => `${prefix}host-${slug}`
const organiserId = (slug: string) => `${prefix}o-${slug}`
const eventId = (slug: string) => `${prefix}e-${slug}`
const minute = 60_000
const day = 1440 * minute
const local = (stamp: string) => new Date(`2026-${stamp}:00+08:00`).toISOString()
const offset = (stamp: string, minutes: number) => new Date(Date.parse(stamp) + minutes * minute).toISOString()
const snapshot = local('11-12T10:00')
const colours = ['#354F63', '#824D54', '#47634E', '#665278', '#72562C', '#286761', '#64485E', '#566277']

type Sharing = 'friends' | 'campus' | 'both' | 'quiet' | 'numbers' | 'patches'
type StudentSpec = readonly [
  slug: string, name: string, initials: string, interests: readonly Category[], sharing: Sharing, bio: string,
  nickname?: string, availability?: Preferences['availability'],
]

// Fictional students, with distinct reasons for being here and independent sharing choices.
const studentSpecs: readonly StudentSpec[] = [
  ['sen', 'Sen Liew', 'SL', ['Arts', 'Skills', 'Culture'], 'both', 'I keep failed prints in a shoebox; the good ones become postcards.', 'Half Tone'],
  ['farah', 'Farah Noor', 'FN', ['Arts', 'Culture', 'Volunteering'], 'friends', 'I take the long way to class if there is a different stairwell to sketch.', 'Stairwell Sketch'],
  ['devika', 'Devika Pillai', 'DP', ['Arts', 'Career', 'Skills'], 'patches', 'In my last semester and finally getting around to the poster designs I have bookmarked since year one.'],
  ['leon', 'Leon Seah', 'LS', ['Arts', 'Sports'], 'campus', 'I shoot film slowly and play table tennis badly but cheerfully.', undefined, 'weekends'],
  ['ines', 'Ines Goh', 'IG', ['Arts', 'Skills'], 'quiet', 'Most weeks I can make one lunch-hour session. I like projects small enough to finish in one sitting.', undefined, 'weekdays'],
  ['adil', 'Adil Iskandar', 'AI', ['Sports', 'Volunteering', 'Skills'], 'both', 'Easy laps first, coffee after. Ask me about the indoor rain route.', 'Second Lap'],
  ['rui', 'Rui Koh', 'RK', ['Sports', 'Culture', 'Arts'], 'numbers', 'I started playing doubles to meet people who are not on my course.'],
  ['mira', 'Mira Fernandes', 'MF', ['Sports', 'Career'], 'friends', 'I lead with my left foot and have been told that matters in exactly one sport.'],
  ['darren', 'Darren Lim', 'DL', ['Sports', 'Skills', 'Career'], 'campus', 'I like sports sessions where nobody minds if you spend ten minutes practising the same serve.', undefined, 'weekdays'],
  ['abilash', 'Abilash Raj', 'AR', ['Sports', 'Culture'], 'quiet', 'Here for easy movement and any excuse to explore a neighbourhood on foot.', undefined, 'weekends'],
  ['nurul', 'Nurul Karim', 'NK', ['Volunteering', 'Culture', 'Skills'], 'both', 'Good at finding the spare marker. Better at writing down where I found it.', 'Label Maker'],
  ['yvette', 'Yvette Sim', 'YS', ['Volunteering', 'Arts', 'Career'], 'friends', 'I grew up shelving books in a shared hallway. A sorted table still makes me deeply happy.'],
  ['hashim', 'Hashim Zain', 'HZ', ['Volunteering', 'Sports'], 'campus', 'If a volunteer shift needs someone to carry the awkward box, I usually say yes.', undefined, 'weekends'],
  ['jolene', 'Jolene Tay', 'JT', ['Volunteering', 'Skills', 'Arts'], 'patches', 'I can do short shifts between classes and prefer a task with a clear finish.'],
  ['shi-yan', 'Shi Yan Pang', 'SP', ['Volunteering', 'Career', 'Culture'], 'quiet', 'I like listening to older neighbours tell you how the same street used to look.'],
  ['lyn', 'Lyn Teo', 'LT', ['Culture', 'Arts', 'Volunteering'], 'both', 'I save transit tickets even though the journey is never on the back of them.', 'Pocket Map'],
  ['marcus', 'Marcus Ho', 'MH', ['Culture', 'Skills', 'Sports'], 'numbers', 'Still settling into the city. I learn my way around by remembering where I ate.'],
  ['hana', 'Hana Yusuf', 'HY', ['Culture', 'Arts'], 'friends', 'Always up for comparing the different words people use for the same snack.'],
  ['emil', 'Emil Chia', 'EC', ['Culture', 'Career', 'Arts'], 'campus', 'I collect walking directions that begin with a landmark instead of a street name.', undefined, 'weekends'],
  ['riya', 'Riya Iyer', 'RI', ['Culture', 'Volunteering'], 'quiet', 'I signed up for one story table and stayed behind to help stack the chairs.'],
  ['imani', 'Imani Tan', 'IT', ['Skills', 'Arts', 'Volunteering'], 'both', 'My sewing box is an old biscuit tin. Most of the tools in it were gifts from workshops.', 'Biscuit Tin'],
  ['felix', 'Felix Ang', 'FA', ['Skills', 'Sports', 'Arts'], 'campus', 'Recovered from the overconfidence of a first-year hot glue gun purchase. Learning better joints now.'],
  ['shirin', 'Shirin Bose', 'SB', ['Skills', 'Career'], 'friends', 'I want to stop naming every file final-final. Open to any workshop that will help.', undefined, 'weekdays'],
  ['ji-ho', 'Ji-ho Park', 'JP', ['Skills', 'Culture', 'Career'], 'numbers', 'Spent the first semester making diagrams. Now I want to find out whether I can make what I drew.'],
  ['tess', 'Tess Wong', 'TW', ['Skills', 'Volunteering'], 'quiet', 'I am more likely to turn up if a friend tells me where the lift is first.'],
  ['dinesh', 'Dinesh Nair', 'DN', ['Career', 'Skills', 'Sports'], 'both', 'I am working on presenting without inspecting my shoes the entire time.', 'Short Version'],
  ['clara', 'Clara Heng', 'CH', ['Career', 'Arts', 'Culture'], 'friends', 'Work-study changes every term. I am figuring out how all the pieces fit on one page.'],
  ['samira', 'Samira Latif', 'SL', ['Career', 'Volunteering', 'Skills'], 'campus', 'I keep a list of questions I forgot to ask. It makes me considerably braver at the next session.'],
  ['bryan', 'Bryan Low', 'BL', ['Career', 'Culture', 'Volunteering'], 'patches', 'I like introductions that skip job titles and start with something people actually made.', undefined, 'weekdays'],
  ['malik', 'Malik Ibrahim', 'MI', ['Career', 'Sports'], 'quiet', 'I spend a lot of time on campus only because the bus queue is shorter after seven.'],
  ['chip', 'Chip Leong', 'CL', ['Arts', 'Sports', 'Culture'], 'campus', 'Taking a break from screens by making things I will probably photograph later.'],
  ['noor', 'Noor Nabilah', 'NN', ['Volunteering', 'Arts', 'Skills'], 'both', 'I like fixing the things other people have nearly thrown away. Even the chairs.', 'Still Useful'],
  ['jaya', 'Jaya Sethi', 'JS', ['Culture', 'Volunteering', 'Career'], 'numbers', 'I am on exchange and trying to build a list of memories that are not just places I visited.'],
  ['arden', 'Arden Yeo', 'AY', ['Sports', 'Skills'], 'friends', 'I make room for one active thing each week. Bonus if there is no team chat to keep up with.'],
  ['pei', 'Pei Jin Ng', 'PN', ['Skills', 'Career', 'Arts'], 'both', 'I prefer to learn beside someone rather than watch an entire tutorial first.'],
  ['caro', 'Caro Tan', 'CT', ['Culture', 'Sports', 'Arts'], 'campus', 'I can never remember the name of the room but I can describe the bench outside it.', undefined, 'weekends'],
  ['zaid', 'Zaid Hamzah', 'ZH', ['Career', 'Sports', 'Volunteering'], 'friends', 'I like a good debrief on the walk back to the MRT. Half my ideas happen there.'],
  ['mel', 'Mel Chong', 'MC', ['Arts', 'Volunteering'], 'quiet', 'This term I am noticing how much can happen in an otherwise empty forty minutes.'],
  ['salome', 'Salome Chew', 'SC', ['Culture', 'Arts', 'Skills'], 'both', 'I label recipes in my family cookbook with who taught me, not how long they take.', 'Extra Ginger'],
  ['leela', 'Leela Ganesan', 'LG', ['Skills', 'Volunteering', 'Sports'], 'patches', 'Looking for something practical to do with my hands after a whole day of seminars.'],
  ['mateo', 'Mateo Reyes', 'MR', ['Career', 'Culture', 'Arts'], 'campus', 'Still learning which campus doors lock before the rest. Ask me about the once-open shortcut.'],
  ['gladys', 'Gladys Chua', 'GC', ['Volunteering', 'Career', 'Culture'], 'both', 'I usually start in the background at a new event; moving chairs is my way into a conversation.'],
]

const collectives = {
  Arts: ['offcut', 'Offcut Studio', 'Open tables for printing, paper construction and small-format art.', 'Joanne Kwek', 'JK', 'I run the open table; come and look at the sample before picking a tool.'],
  Sports: ['half-court', 'Half Court Club', 'Student-led movement that makes room for beginners, breaks and slower practice.', 'Hanif Osman', 'HO', 'I split drills into shorter turns and keep a few spare rackets by the bench.'],
  Volunteering: ['mutual-shelf', 'Mutual Shelf', 'Neighbourhood projects built around small, practical volunteer shifts.', 'Charlene Ng', 'CN', 'I match people to useful tasks and make sure nobody clears a whole trolley alone.'],
  Culture: ['field-table', 'Field Table Society', 'Conversations about local places, languages and the objects people keep.', 'Nadine Swee', 'NS', 'I set out the first few prompts; bringing a story is always optional.'],
  Skills: ['workbench', 'Workbench Exchange', 'Peer-led sessions to practise useful techniques without buying a kit first.', 'Irfan Mahmud', 'IM', 'I keep a table of practice materials so nobody has to start on their own belongings.'],
  Career: ['peer-route', 'Peer Route', 'A student group for low-stakes practice; it is not a recruiter or a university career office.', 'Mabel Soh', 'MS', 'I run short turns with concrete feedback and leave time for questions at the end.'],
} as const satisfies Record<Category, readonly [string, string, string, string, string, string]>

const locations = {
  offcut: ['Offcut Studio, Level 2', 'Lift lobby beside the sample wall', 'Lift access, seated tables and a stool at the demonstration bench.'],
  print: ['Media Annex, Room 1', 'Window bench inside the Media Annex', 'Step-free doors and seats with backs; the room stays softly lit.'],
  hall: ['Campus Sports Hall, Court 1', 'Wooden bench inside the main entrance', 'Step-free hall with seating; shorter turns are available on request.'],
  court: ['Courtyard Courts', 'Water fountain by the south gate', 'Level paving with a shaded bench. Tell the host if you prefer a stationary drill.'],
  loop: ['Canal campus loop', 'Route map at the west campus gate', 'Paved route with shaded rest points. The host can share a segment-by-segment route before you start.'],
  shelf: ['Neighbourhood Reading Room', 'Returns counter, inside the glass doors', 'Step-free entrance and seated sorting tables. Lifting is optional.'],
  depot: ['Community Exchange Room', 'Reception desk by the trolley bay', 'Level entry and seated roles. The host can take over heavier lifting.'],
  garden: ['Herb Court Pavilion', 'Covered bench next to the garden gate', 'Paved ramp and adjustable table heights, with shaded seats.'],
  commons: ['Student Commons, Alcove B', 'Blue noticeboard near the commons entrance', 'Step-free alcove with backed chairs; you can participate by writing instead of speaking.'],
  steps: ['North Arcade and covered walkways', 'North arcade map at street level', 'Short step-free route, seats at the halfway point and a sheltered alternative in rain.'],
  archive: ['Library Project Room', 'Library help desk on the ground floor', 'Lift access to the room; written prompts and a low-noise table are available.'],
  bench: ['Exchange Workbench, Level 1', 'Tool return shelf beside the workroom door', 'Step-free room and adjustable work surface; tell the host if you need a pre-cut practice piece.'],
  lab: ['Learning Lab, Room 4', 'Lobby table outside Rooms 3 and 4', 'Lift access, desks with power, and printed copies of the exercises.'],
  seminar: ['Peer Learning Rooms, Level 3', 'Level 3 lift landing by the room directory', 'Lift access and seated practice. Written feedback or observing are both welcome.'],
} as const

type SessionOptions = { capacity?: number; screening?: boolean; cost?: number; experienced?: boolean; language?: string }
type SessionSpec = readonly [
  slug: string, title: string, category: Category, start: string, duration: number, location: keyof typeof locations,
  summary: string, details: string, firstMinutes: string, preparation: string, options?: SessionOptions,
]

// All dates are Singapore local time. These titles and logistics describe these specific sessions.
const sessions: readonly SessionSpec[] = [
  ['captain-free', 'Nobody needs to captain', 'Sports', '10-06T18:00', 65, 'court',
    'Practise receiving slow passes, then try short three-on-three games with rolling substitutions.', 'There is no score sheet. Each round lasts four minutes, with a chance to switch to the sideline skill station.',
    'Choose a coloured bib and practise a pass with the person beside you.', 'Bring water and shoes you can turn comfortably in.'],
  ['plain-language', 'Say what you actually did', 'Career', '10-07T12:15', 50, 'seminar',
    'Replace slippery project language with a plain account of one thing you did.', 'Compare a few anonymised examples, then edit your own bullet on paper before trying it aloud.',
    'Circle the most useful verb on a sample one-line project description.', 'Come with one project detail you can talk about without exposing client or group information.'],
  ['lantern-shadows', 'Lantern shadows', 'Arts', '10-08T18:15', 95, 'offcut',
    'Build a cut-paper silhouette and see how it changes when you move the light.', 'We use battery lights and tracing paper; there are no flames. Take your shadow panel home flat in a folder.',
    'Look at three shadows from the same cutout and pick a practice shape.', 'Bring an A4 folder if you want to carry your finished piece home.'],
  ['cable-bag', 'A little less cable spaghetti', 'Skills', '10-09T13:00', 55, 'bench',
    'Make removable cable wraps from scrap ties and learn how to store cords without tight bends.', 'Try a few fasteners with labelled sample cords before sizing a wrap for your own bag.',
    'Untangle the sample bundle and choose a fastener to test.', 'A charging cable is optional; sample cords are supplied.'],
  ['seed-envelopes', 'A hundred little envelopes', 'Volunteering', '10-10T09:30', 90, 'garden',
    'Label donated seed packets for the community garden exchange.', 'Some envelopes need folding, some need sorting. The batch log keeps varieties together so garden visitors know what they take home.',
    'Pick a folding or labelling seat and copy the first packet together.', 'Water and sun protection are useful; stationery is provided.'],
  ['detour-maps', 'Maps we draw for friends', 'Culture', '10-12T17:45', 75, 'commons',
    'Draw a route without street names and trade it with somebody who knows a different part of the city.', 'Compare the landmarks people remember, including what stays visible after dark or when shops close.',
    'Mark one memorable corner on a blank card, then meet the person across from you.', 'Bring a public route you know well. No home address or personal route is needed.'],
  ['community-in-90', 'Your project in ninety seconds', 'Career', '10-14T17:45', 75, 'seminar',
    'Practise a short introduction to a class or community project for someone outside your course.', 'Partners listen for the problem, the choice you made and what changed. Nobody takes recordings.',
    'Pick one of the sample introductions and put its three parts in order.', 'Think of a project you are comfortable summarising in public.'],
  ['charcoal-rain', 'Charcoal after rain', 'Arts', '10-15T16:30', 85, 'print',
    'Draw the same rainy-window reflection with three different pressure levels.', 'Test vine charcoal and a soft blending brush on scrap paper. The aim is one good shadow, not a finished scene.',
    'Try three marks on a small square before choosing a view from the window.', 'Wear something that can handle a charcoal smudge; sleeves can be rolled up.'],
  ['balance-break', 'Balance without the balancing act', 'Sports', '10-16T12:30', 45, 'hall',
    'Try simple balance drills with a wall or chair for support.', 'The session alternates short movement rounds with rests. No holding time is ranked or timed publicly.',
    'Stand or sit beside a chair and choose a comfortable range for the warm-up.', 'Wear comfortable shoes; no special clothing or gear is required.'],
  ['tote-clinic', 'Tote strap clinic', 'Skills', '10-20T17:30', 90, 'bench',
    'Learn to reinforce a loose bag strap with a hand-sewn box stitch.', 'The host will show where to place the stitches so the fabric around the strap bears some of the load.',
    'Inspect a worn sample tote and practise marking the stitch line on a swatch.', 'Bring an empty clean fabric bag or use a practice strap.'],
  ['umbrella-tags', 'The umbrella return stand', 'Volunteering', '10-21T18:00', 65, 'depot',
    'Sort umbrellas set aside for the community lending stand and tag the ones that work.', 'We check the condition at one table and make easy-to-read return tags at another. Bent frames go into a separate repair pile.',
    'Try opening one sample with the host, or look over the return-tag sample.', 'Closed shoes recommended; drying cloths and work gloves are supplied.'],
  ['job-ad-translation', 'When a role sounds like five jobs', 'Career', '10-23T12:15', 60, 'lab',
    'Read a fictional job ad and turn vague responsibility lists into questions worth asking.', 'Groups compare what is explicitly promised with what would need clarifying on workload, supervision and training.',
    'Underline one phrase in the sample post that could mean two things.', 'No job listing or CV needed; printed examples are ready for the table.'],
  ['underpass-fieldnotes', 'Underpass field notes', 'Culture', '10-24T10:30', 75, 'steps',
    'Spend a slow morning comparing signs, shopfronts and sounds around the covered arcade.', 'We stop in three places and note one detail at each. The conversation is about the shared space, not photographing people.',
    'Find the street-level map and choose a pocket notebook or larger field card.', 'Bring water. Notes can be written or sketched; no camera is needed.'],
  ['canal-coasting', 'Coasting along the canal', 'Sports', '10-25T08:15', 95, 'loop',
    'Follow a no-drop cycle loop at an easy pace, with two regrouping stops.', 'The ride is social, follows shared-path rules and uses hand signals demonstrated before departure. A shorter turn-back route is mapped.',
    'Complete a bike and helmet check, then practise the group stop signal off the path.', 'Bring a roadworthy bicycle, helmet and water. You should already ride independently.', { experienced: true }],
  ['radio-collage', 'Collage for imaginary radio', 'Arts', '10-26T18:15', 90, 'offcut',
    'Use type scraps and two colours to design an album cover for a made-up broadcast.', 'There is a box of paper ephemera, but no instructions about what the station has to sound like. Work at postcard or square-sleeve size.',
    'Pull three random type scraps and arrange them without glue.', 'Materials are provided. Bring scissors only if you prefer your own.'],
  ['tea-vessels', 'The cup somebody kept', 'Culture', '10-29T17:00', 70, 'commons',
    'Trade stories about a cup, flask or glass that has travelled with you.', 'Picture cards offer a starting point if you have no object with you. We are not brewing or serving drinks at the table.',
    'Look at the object cards and choose an image, or introduce a cup you brought.', 'A photo or safe-to-carry cup is optional; nothing needs to be valuable.'],
  ['quiet-recording', 'Pocket audio without the wind', 'Skills', '10-30T14:00', 65, 'print',
    'Compare three phone-mic positions and make a clear ten-second recording of a common object.', 'We record objects, not conversations. Partners can listen to a supplied clip instead of taking recordings.',
    'Play two sample clips and note which one makes the object easier to recognise.', 'Bring headphones and a phone if available; listening pairs can share the supplied kit.'],
  ['spare-chairs', 'A second life for spare chairs', 'Volunteering', '10-31T10:00', 95, 'depot',
    'Clean and label donated chairs for the next exchange day.', 'The host checks which seats are safe to circulate. Volunteers work on wipe-downs and inventory, not structural repair.',
    'Choose a wipe-down or stocktake station and look at the condition tags.', 'Closed shoes; gloves and cloths are provided.'],
  ['first-week-questions', 'What to ask in week one', 'Career', '11-02T12:30', 55, 'seminar',
    'Make a short list of questions to ask when you begin an internship or campus job.', 'Pairs compare example handovers and identify assumptions about who approves a decision, where files go and how to request feedback.',
    'Put an example onboarding question next to the person who could answer it.', 'Bring paper or use the question cards on the table.'],
  ['cardboard-joinery', 'Cardboard without the tape', 'Skills', '11-03T17:00', 90, 'bench',
    'Turn corrugated card into a slot-fit stand without glue or tape.', 'Compare the strength of cuts across and along the flutes, then see which joint travels best in a bag.',
    'Choose a pre-cut pair of slots and test which way the grain runs.', 'Card, scissors and pre-cut starter pieces are supplied.'],
  ['table-tennis-returns', 'Table tennis: return to sender', 'Sports', '11-04T18:30', 75, 'hall',
    'Work on returning slow serves and keeping a short rally going without counting points.', 'Use two-person practice lanes with breaks between turns. Extra paddles are available.',
    'Choose a paddle and try to land three gentle returns past a chalk mark.', 'Non-marking shoes and a water bottle; no personal equipment needed.'],
  ['shoes-at-the-door', 'At the doorstep', 'Culture', '11-05T17:15', 70, 'commons',
    'Compare small rituals that show when you are a guest and when you feel at home.', 'We talk about ordinary gestures, such as where a bag goes or who is offered a seat. Nobody has to explain a whole culture.',
    'Pick a scenario card or listen while someone else gets the table started.', 'No preparation. You can pass on any prompt or answer in writing.'],
  ['monotype-morning', 'Single-pull monotypes', 'Arts', '11-06T09:30', 90, 'offcut',
    'Draw into one wet ink layer, then lift a print that cannot be pulled twice.', 'We start on small plates so there is time to test pressure and make one unexpected second impression from the remaining ink.',
    'Try a cotton bud, a brush and a card edge on a single test plate.', 'Aprons are provided. Bring a thin folder for prints if you have one.'],
  ['lost-buttons', 'Lost buttons, found fastenings', 'Volunteering', '11-07T10:30', 90, 'depot',
    'Sort loose fastenings and make simple repair packs for a clothing exchange.', 'We work from a checklist of common packet sizes. You can count buttons, match colours, or annotate the finished packs.',
    'Check a sample pack and choose a task with the station lead.', 'No sewing skills needed. Bring reading glasses if you use them for close work.'],
  ['window-light', 'Window light, no flash', 'Arts', '11-09T16:00', 80, 'print',
    'Take three still-life photographs with a window as your only light source.', 'Groups rotate through a paper background, a translucent screen and a white reflector, using objects provided at the table.',
    'Choose an object and compare its shadow facing toward and away from the window.', 'Bring a charged camera or phone. Sharing photos is optional.'],
  ['bookmarks-offline', 'Find that link again', 'Skills', '11-10T13:00', 60, 'lab',
    'Build a small, searchable index for the useful links that never turn up when you need them.', 'We compare browser folders, plain text notes and tags through an anonymised set of campus resources.',
    'Sort five sample links into a group you would be able to find a week later.', 'A device is useful but paper examples work. Do not bring passwords or private workspace links.'],
  ['slow-ultimate', 'Ultimate at walking pace', 'Sports', '11-10T18:30', 65, 'court',
    'Try short disc throws in a walking-speed version of ultimate.', 'Instead of sprinting, the group practises making a clear passing lane. Small teams swap in after every few points.',
    'Start with short throws in pairs and choose a loose or firm disc to try.', 'Water and grippy shoes; loan discs are available.'],
  ['label-library', 'Labels for the lending shelf', 'Volunteering', '11-11T13:00', 75, 'shelf',
    'Sort donated books and write shelf labels that make returns easier.', 'The group checks donated books for loose pages, then makes short labels for the reading-room display. No records of borrowers are handled.',
    'Try putting three sample books in order with the returns table lead.', 'No supplies needed; tell the host if you prefer a seated station.'],
  ['alumni-email', 'An email somebody can say yes to', 'Career', '11-11T16:00', 70, 'seminar',
    'Draft a short, specific message asking for an informational conversation.', 'Peers mark the line that makes a request easy to answer. You leave with a draft, not a list of people to cold-message.',
    'Compare two sample subject lines and discuss what you would open.', 'Pick a field you are curious about; use fictional names for exercises.'],
  ['many-scripts', 'One sign, many scripts', 'Culture', '11-11T18:15', 75, 'archive',
    'Compare how a short welcome notice changes when you lay it out in different scripts.', 'Participants can examine spacing and direction without reading every language represented. Examples are provided by the student hosts.',
    'Choose two sample notices and look for what stays in the same place.', 'Bring a public sign example only if you want to.', { language: 'English facilitation; examples include Malay, Tamil, Mandarin and Arabic.' }],
  ['rain-talk', 'Everybody has a rain route', 'Culture', '11-14T18:15', 65, 'commons',
    'Trade the small route changes you make when it rains and draw a shared map of shelters.', 'This conversation happens indoors. Short route notes can go on the map without names or photos.',
    'Take a map sticker, then mark the first sheltered corner that comes to mind.', 'No umbrella required indoors. You can draw rather than speak.'],
  ['weekend-footwork', 'Footwork before the whistle', 'Sports', '11-14T08:30', 55, 'hall',
    'Try relaxed side steps and passing patterns without playing a full floorball match.', 'There are stick-free movement stations first and short turns with loan sticks later. A host demonstrates safe spacing.',
    'Check your shoes and pick one of two movement warm-ups.', 'Non-marking shoes and water are all you need.'],
  ['sheet-clinic', 'Spreadsheets that add up', 'Skills', '11-14T10:30', 80, 'lab',
    'Build a small club budget that somebody else can read and update.', 'Practise consistent labels, formulas and a handover note on a fictional event budget. There is a printed worksheet if you prefer to plan it by hand.',
    'Spot three inconsistencies in the sample budget before opening the template.', 'Bring a laptop if you have one; no paid software or financial information needed.'],
  ['internship-questions', 'Small questions, better offers', 'Career', '11-14T12:15', 75, 'seminar',
    'Practise asking concrete questions about supervision, learning and working hours before you commit.', 'Pairs work with fictional scenarios, then write one question that would change a decision. This is peer practice, not advice on a particular employer.',
    'Pick a scenario card and read the short offer without discussing it yet.', 'No application details or documents needed.'],
  ['paper-mobiles', 'A paper mobile that almost balances', 'Arts', '11-14T14:00', 95, 'offcut',
    'Cut and hang three lightweight forms, then adjust the balance by moving a single knot.', 'You can keep the piece monochrome or choose from the studio offcuts. The largest mobile fits inside a tote.',
    'Test a paper clip as a temporary counterweight before cutting your shapes.', 'Offcuts, cord and loan scissors are provided.', { cost: 3 }],
  ['donation-intake', 'From donation to display', 'Volunteering', '11-14T15:30', 90, 'depot',
    'Receive and label donated household goods for the swap shelf.', 'The host screens requests for this intake shift so every volunteer has an agreed station and safety briefing. Tasks include sorting clean items, checking labels and directing donors.',
    'Meet the intake lead by the trolley bay and collect the station checklist.', 'Wear closed shoes; request a seated label or tally station if you prefer.', { screening: true, capacity: 14 }],
  ['snack-wrappers', 'What the wrapper remembers', 'Culture', '11-15T12:30', 65, 'commons',
    'Look at the design and words on old snack packaging and compare memories of buying it.', 'There is no tasting: we use illustrations and clean wrappers only. Themes include portion sizes, gifts and the snacks you save for last.',
    'Pick a wrapper illustration and note one detail before the group shares.', 'Bring a clean empty wrapper or use a picture from the table.', { language: 'English facilitation, with optional words and examples in any language.' }],
  ['court-shuffle', 'Doubles without the scoreboard', 'Sports', '11-15T16:30', 70, 'court',
    'Practise moving together on a short court and swap doubles partners between rounds.', 'Fast shots are not the point. The host will show how to leave space for a partner and call a pass before you try two short games.',
    'Pick a marker colour and practise a sideways shuffle without equipment.', 'Water and shoes with grip. Loan equipment is included.'],
  ['zipper-pull', 'A new pull for an old zip', 'Skills', '11-16T12:30', 50, 'bench',
    'Make a soft replacement zipper pull from cord and learn a knot that stays put.', 'Try two short cord thicknesses; this fixes a missing pull tab, not a broken zipper mechanism.',
    'Look at the difference between a missing pull and a damaged slider.', 'A bag with a working zipper and missing tab is optional; practice hardware is supplied.'],
  ['wayfinding-review', 'Give directions that a stranger can use', 'Volunteering', '11-17T12:00', 60, 'archive',
    'Check plain-language directions to community facilities against a short map and an accessibility checklist.', 'The host collects suggestions into a draft for the reading room to review; volunteers do not need to know the local area beforehand.',
    'Circle one unclear landmark in a sample instruction and compare notes.', 'No materials needed; printed and large-print tasks are available.'],
  ['portfolio-caption', 'Put a useful caption under it', 'Career', '11-17T17:00', 75, 'seminar',
    'Write one portfolio caption that tells a reader what you made, how and for whom.', 'Bring an example or use a fictional project at the table. Feedback focuses on clarity, not whether the work looks polished.',
    'Read a caption without its picture and write what you can infer about the project.', 'A non-confidential sample is optional. No portfolio website needed.'],
  ['book-jackets', 'Book jackets for books that do not exist', 'Arts', '11-18T12:00', 60, 'offcut',
    'Design and fold a tiny paper jacket for an invented title.', 'Choose the title first, then show its mood with two colours and a line of improvised back-cover copy.',
    'Pick a tiny cardboard book and fold a blank jacket around it.', 'No equipment needed. Arrive with an invented title or draw one from the tin.'],
  ['mock-feedback', 'Feedback you can try tomorrow', 'Career', '11-19T12:30', 65, 'seminar',
    'Try a five-minute mock interview and ask for one piece of feedback you can act on.', 'Everyone gets a practice question in advance. You can opt to listen or give written rather than spoken feedback.',
    'Choose a question card and tell your partner what kind of feedback you want.', 'Any example from a project or part-time job works. No CV required.'],
  ['skipping-song', 'The tune you still know by heart', 'Culture', '11-20T18:15', 80, 'commons',
    'Talk about playground tunes, rhythms and games people remember from childhood.', 'Nobody needs to sing or perform. Draw a game layout, tap a pattern, write a line, or simply listen.',
    'Choose a story prompt and read the ground rules on asking about someone else’s memory.', 'No recordings or playback required.'],
  ['quiet-footwork', 'Quiet footwork for quick games', 'Sports', '11-21T10:45', 70, 'hall',
    'Work on landing softly, stopping in balance and restarting at a comfortable pace.', 'Try ladders made from tape marks and short partner drills. There is no jumping requirement.',
    'Show the host a comfortable stop and choose markers with the right spacing.', 'Bring non-marking shoes and water.'],
  ['pack-repair-kits', 'Stock the repair drawer', 'Volunteering', '11-21T15:00', 100, 'depot',
    'Assemble basic household repair kits for the next exchange table.', 'The host reviews applications before assigning seats at counting, sorting and labelling stations; handling small items can be optional.',
    'Collect one sample kit and note the checklist order with the table lead.', 'Closed shoes recommended. Supplies and seating provided.', { screening: true, capacity: 12 }],
  ['bag-knots', 'Two knots for an unruly tote', 'Skills', '11-22T11:00', 70, 'bench',
    'Learn two quick-release knots for tying an awkward bundle or roll to a bag.', 'Practice uses soft cotton cord and cardboard tubes; this does not teach climbing or load-bearing knots.',
    'Choose two contrasting cords so each turn of the knot is easy to follow.', 'No gear needed. Bring a length of clean spare cord if you want to practise with it.'],
  ['table-games', 'The rules differ by household', 'Culture', '11-22T15:00', 85, 'commons',
    'Show how your household plays a short table game and compare small rule changes.', 'Rotations are long enough to play one round, then note how rules shape who gets a turn. Games have no entry stakes or prizes.',
    'Pick a tabletop station and learn the house rules for the first round.', 'A non-digital game you can explain in two minutes is optional.'],
  ['listening-drawings', 'Draw what you hear', 'Arts', '11-23T12:30', 55, 'print',
    'Make line drawings from short original sound textures, then compare without looking for a correct answer.', 'The host has visual cue cards for each sample. You can work from the cue cards instead of listening.',
    'Test how a dotted, broken and solid line look on the same sheet.', 'All materials provided; ear defenders are fine.'],
  ['offer-grid', 'Compare an offer without the salary column first', 'Career', '11-24T17:45', 80, 'lab',
    'Make a side-by-side grid for fictional entry-level offers using non-pay factors you care about.', 'The exercise covers travel, supervision, progression and schedule. Participants are not asked what they earn.',
    'Select three example criteria and organise a blank comparison grid.', 'Use the supplied fictional offers. Bring a calculator only if you like using one.'],
  ['patch-a-poncho', 'Patch a rainy-day layer', 'Skills', '11-25T18:30', 85, 'bench',
    'Learn how to clean, round and press a patch onto a small tear in a rain layer.', 'We compare peel-and-stick examples and test adhesion on scrap material before touching a personal item.',
    'Look at three patch edges and identify which lifts most easily.', 'Bring a clean, dry item with a small tear or use the sample fabric.', { cost: 2 }],
  ['long-sit', 'A reset after the long sit', 'Sports', '11-26T18:00', 50, 'hall',
    'Try gentle balance and mobility exercises after a day at a desk.', 'Standing and seated versions use the same cues. Take any movement at your own pace, or watch and pick one to remember.',
    'Choose a chair or mat station and try a slow range-of-motion check.', 'Wear comfortable clothes. Mats and chairs are available.'],
  ['garden-inventory', 'What is left in the tool cupboard?', 'Volunteering', '11-28T10:30', 90, 'garden',
    'Inventory hand tools and restock the glove and label drawers before the garden handover.', 'We sort tools into ready, clean and follow-up piles. The host handles any sharp or damaged tools.',
    'Meet at the inventory table and check one drawer with your station partner.', 'Closed shoes, water and sun protection. Seated list-checking is available.'],
  ['repair-margin', 'Notes in the margin', 'Arts', '11-28T15:00', 85, 'offcut',
    'Use handmade endpapers to turn two sheets of offcuts into a pocket notebook.', 'Choose one paper grain, fold a short signature and test a length of binding thread. The notebook can be taken home untrimmed.',
    'Try folding scrap in both directions to see which makes a sharper crease.', 'Paper and thread are included; take one small flat paper offcut if you like.', { cost: 3 }],
]

const sessionCapacity: Record<Category, number> = {
  Arts: 14, Sports: 16, Volunteering: 13, Culture: 16, Skills: 12, Career: 15,
}
const standbySessions = new Set(['paper-mobiles', 'book-jackets', 'table-games'])
const mutedStudents = new Set(['abilash', 'tess', 'emil', 'mel'])
// These students each have two authored, attended outings with the same friend below.
const togetherHighlights = new Set(['sen', 'farah', 'adil', 'nurul', 'yvette', 'lyn', 'hana', 'imani', 'dinesh', 'clara'])

function makeStudent(spec: StudentSpec, index: number): Person {
  const [slug, name, initials, interests, sharing, bio, nickname, availability = 'any'] = spec
  return {
    id: studentId(slug), name, initials, bio, colour: colours[index % colours.length]!, role: 'student',
    ...(nickname ? { nickname } : {}),
    ...(togetherHighlights.has(slug) ? { featuredPatches: ['together'] } : {}),
    preferences: {
      ...defaultPreferences(), interests: [...interests], availability,
      friendsBoard: sharing === 'friends' || sharing === 'both' || sharing === 'patches',
      campusBoard: sharing === 'campus' || sharing === 'both' || sharing === 'numbers',
      shareStats: sharing !== 'quiet' && sharing !== 'patches',
      shareEvents: sharing === 'both' || sharing === 'friends',
      sharePatches: sharing === 'both' || sharing === 'friends' || sharing === 'patches',
      reminders: index % 7 !== 4, reminderMinutes: index % 3 === 0 ? 30 : 120,
      muteInvites: mutedStudents.has(slug), reducedMotion: index % 10 === 6,
    },
  }
}

function makeEvent(spec: SessionSpec): CampusEvent {
  const [slug, title, category, start, duration, location, summary, description, firstMinutes, preparation, options = {}] = spec
  const [venue, meetingPoint, accessibility] = locations[location]
  const startAt = local(start)
  return {
    id: eventId(slug), title, category, organiserId: organiserId(collectives[category][0]),
    summary, description, firstMinutes, preparation, venue, meetingPoint, accessibility,
    eligibility: options.screening ? 'Students aged 18 or above. The host confirms task suitability before a seat is reserved.'
      : options.experienced ? 'Students who can safely cycle independently. No club membership required.'
        : 'Open to students, including exchange students. No club membership required.',
    language: options.language ?? 'English facilitation.', beginnerFriendly: !options.experienced,
    startAt, endAt: offset(startAt, duration), cost: options.cost ?? 0,
    capacity: options.capacity ?? (standbySessions.has(slug) ? 12 : sessionCapacity[category]),
    screening: !!options.screening, checkInCode: `CQ-${slug.toUpperCase()}`,
    // A text promo is intentional. Do not borrow the date-bearing art from a different event.
    poster: '', posterAlt: '', serviceStatus: category === 'Volunteering' ? 'not-approved' : 'not-applicable', status: 'published',
  }
}

type CircleSpec = readonly [
  slug: string, name: string, start: string, members: readonly [string, string, string, string],
  replies: readonly [Invite['status'], Invite['status'], Invite['status']],
]
const circleSpecs: readonly CircleSpec[] = [
  ['drying-racks', 'Drying Rack Regulars', '10-20T12:30', ['sen', 'farah', 'devika', 'ines'], ['accepted', 'accepted', 'pending']],
  ['warm-up', 'Ten Minutes to Warm Up', '11-02T10:00', ['adil', 'rui', 'mira', 'darren'], ['accepted', 'accepted', 'accepted']],
  ['spare-shelves', 'One Shelf at a Time', '10-08T17:00', ['nurul', 'yvette', 'hashim', 'jolene'], ['accepted', 'accepted', 'accepted']],
  ['downstairs', 'Meet at the Downstairs Map', '10-27T12:00', ['lyn', 'hana', 'marcus', 'riya'], ['accepted', 'pending', 'accepted']],
  ['borrow-tools', 'The Spare Tools Drawer', '10-28T15:00', ['imani', 'felix', 'shirin', 'ji-ho'], ['accepted', 'accepted', 'declined']],
  ['practice-runs', 'Practice Runs Only', '11-07T10:00', ['dinesh', 'clara', 'samira', 'bryan'], ['accepted', 'accepted', 'pending']],
  ['saturday-swap', 'Saturday Swap Crew', '10-21T12:00', ['noor', 'chip', 'jaya', 'leela'], ['accepted', 'accepted', 'pending']],
  ['later-train', 'We Can Take the Later Train', '11-10T19:00', ['gladys', 'mateo', 'salome', 'zaid'], ['accepted', 'pending', 'accepted']],
  ['route-notes', 'Between the Courts and the Canal', '11-04T12:00', ['arden', 'caro', 'leon', 'malik'], ['accepted', 'accepted', 'declined']],
]

const bridgeFriends: readonly (readonly [string, string])[] = [
  ['sen', 'lyn'], ['sen', 'felix'], ['sen', 'chip'], ['farah', 'jolene'], ['devika', 'shirin'], ['ines', 'mel'],
  ['adil', 'dinesh'], ['adil', 'abilash'], ['adil', 'arden'], ['rui', 'leon'], ['mira', 'malik'], ['darren', 'felix'],
  ['nurul', 'shi-yan'], ['nurul', 'lyn'], ['nurul', 'tess'], ['yvette', 'gladys'], ['hashim', 'adil'], ['jolene', 'noor'],
  ['lyn', 'emil'], ['lyn', 'salome'], ['marcus', 'emil'], ['riya', 'jaya'], ['hana', 'caro'],
  ['imani', 'noor'], ['imani', 'pei'], ['felix', 'pei'], ['ji-ho', 'samira'], ['shirin', 'pei'], ['shirin', 'tess'],
  ['clara', 'farah'], ['samira', 'gladys'], ['dinesh', 'mateo'], ['zaid', 'bryan'], ['salome', 'mel'],
  ['malik', 'abilash'], ['mateo', 'shi-yan'], ['pei', 'leela'], ['tess', 'mel'], ['abilash', 'emil'],
]

type OutingSpec = readonly [
  event: string, from: string, to: string, response: Invite['status'],
  plan?: SharedPlan['status'], location?: string,
]
const outings: readonly OutingSpec[] = [
  ['lantern-shadows', 'sen', 'farah', 'accepted', 'accepted', 'Level 2 lift, by the calendar board'],
  ['window-light', 'farah', 'sen', 'accepted', 'accepted', 'Media Annex window bench'],
  ['table-tennis-returns', 'adil', 'rui', 'accepted', 'accepted', 'Wooden bench inside the sports hall'],
  ['slow-ultimate', 'rui', 'adil', 'accepted', 'accepted', 'Courtyard Courts south gate'],
  ['seed-envelopes', 'nurul', 'yvette', 'accepted', 'accepted', 'Pavilion bench facing the herb garden'],
  ['label-library', 'yvette', 'nurul', 'accepted', 'accepted', 'Glass doors by the returns counter'],
  ['detour-maps', 'lyn', 'hana', 'accepted', 'accepted', 'Commons, in front of the blue board'],
  ['many-scripts', 'hana', 'lyn', 'accepted', 'accepted', 'Ground-floor library help desk'],
  ['tote-clinic', 'imani', 'felix', 'accepted', 'accepted', 'Ground-floor door opposite the tool shelf'],
  ['cardboard-joinery', 'felix', 'imani', 'accepted', 'accepted', 'Workbench door by the offcut box'],
  ['community-in-90', 'dinesh', 'clara', 'accepted', 'accepted', 'Third-floor lift landing, by the number signs'],
  ['alumni-email', 'clara', 'dinesh', 'accepted', 'accepted', 'Learning rooms directory'],
  ['spare-chairs', 'noor', 'leela', 'accepted', 'accepted', 'Community exchange reception'],
  ['paper-mobiles', 'sen', 'felix', 'accepted', 'accepted', 'Sample wall next to the lift lobby'],
  ['donation-intake', 'jolene', 'noor', 'accepted', 'pending', 'Trolley bay outside the reception desk'],
  ['weekend-footwork', 'adil', 'arden', 'accepted', 'accepted', 'Bench just inside the main hall entrance'],
  ['table-games', 'lyn', 'salome', 'accepted', 'accepted', 'Commons entrance under the blue board'],
  ['internship-questions', 'samira', 'gladys', 'accepted', 'declined', 'Campus Green covered steps'],
  ['offer-grid', 'dinesh', 'mateo', 'pending'],
  ['rain-talk', 'riya', 'jaya', 'pending'],
  ['bag-knots', 'pei', 'leela', 'pending'],
  ['mock-feedback', 'shirin', 'pei', 'declined'],
  ['wayfinding-review', 'shi-yan', 'nurul', 'pending'],
  ['repair-margin', 'salome', 'lyn', 'declined'],
  ['snack-wrappers', 'hana', 'caro', 'pending'],
  ['pack-repair-kits', 'noor', 'jolene', 'pending'],
  ['quiet-footwork', 'rui', 'leon', 'pending'],
]

// These memories are strictly owner-only journal rows, never copies on profile cards, feeds or notices.
type MemorySpec = readonly [student: string, session: string, text: string, takeaway: string, nextTime: string]
const memories: readonly MemorySpec[] = [
  ['sen', 'lantern-shadows', 'My first shape looked like a leaf up close and like a bus at the other end of the table. Farah held the tracing paper while I worked out which edge I needed to cut again.', 'A silhouette has to work at more than one distance.', 'Test the first cut against a wall before cutting the small bits.'],
  ['sen', 'window-light', 'The light looked flat until I put a piece of white paper under the cup. I took a plain frame of the handle that I liked more than anything I set out to make.', 'The background can be the brightest thing in the photograph.', 'Try moving the paper before moving the object.'],
  ['farah', 'charcoal-rain', 'I drew the railing three times and kept the palest one. It actually looked wet, whereas the hard version just looked like a pencil fence.', 'Leave a few light patches inside a dark reflection.', 'Carry a blending brush instead of using my sleeve.'],
  ['adil', 'table-tennis-returns', 'After three balls hit the edge of my paddle, Rui suggested the smallest possible adjustment. The next four returns landed without me swinging any harder.', 'Make one change at a time.', 'Spend the whole first drill returning to the same corner.'],
  ['rui', 'slow-ultimate', 'Walking speed made it obvious that I was looking for the longest pass first. The easy pass was usually behind me and it kept the group moving just fine.', 'Look for the available lane, not the impressive one.', 'Call a name and wait for eye contact before throwing.'],
  ['nurul', 'seed-envelopes', 'We were reaching around each other until Yvette put all the empty packets on the left and the labelled ones on the right. The table got quieter immediately.', 'The table layout can answer a question before anybody asks.', 'Take five minutes to set up a left-to-right flow.'],
  ['nurul', 'label-library', 'I wrote a lovely shelf label that could not be read from standing height. The volunteer at returns suggested cutting two words and going up a marker size.', 'Test a sign from where it will be read.', 'Make a large version first and trim the words before the paper.'],
  ['yvette', 'label-library', 'I nearly put a book in the wrong pile because I remembered the author but not the series number. The pencilled sorting rule kept me from reorganising a shelf that already made sense.', 'Find the existing system before trying to improve it.', 'Ask the returns lead where the odd-sized books belong.'],
  ['lyn', 'detour-maps', 'I gave directions from a bakery that closes early. Hana gave hers from the painted pillar. Once I pictured trying the walk at night I understood why the pillar worked better.', 'Directions should work even when the place is closed.', 'Walk my own route after class and check what is still visible.'],
  ['hana', 'many-scripts', 'The group spent longer on the blank space at the right edge than on the actual words. I had never noticed that a simple alignment choice can make one part look like an afterthought.', 'The layout can tell readers what is meant for them.', 'Keep two layouts instead of making every script fit the same box.'],
  ['imani', 'tote-clinic', 'The stitch stayed neat once I put two layers of scrap under the strap. I had been trying to fix it on my lap and blaming the wrong thing.', 'A stable work surface matters more than rushing the stitch.', 'Draw the stitch box before threading the needle.'],
  ['imani', 'cardboard-joinery', 'I made a wobbly phone stand by cutting both slots the same width. Turning one piece to line up with the flutes was better than making it thicker.', 'The direction of the material can do the work of reinforcement.', 'Keep a tiny test piece before cutting the full pattern.'],
  ['felix', 'cardboard-joinery', 'My stand held a notebook and gave out as soon as I tried the water bottle. The host showed me the crease already starting where the two pieces met.', 'Fail the prototype on purpose before calling it finished.', 'Take a second photo of the joint after each load test.'],
  ['dinesh', 'community-in-90', 'I used half my time explaining what the class was. Clara asked what we were fixing and I realised that was the first line I should have written.', 'Start with the problem instead of the course name.', 'Practise once with someone who has never heard of the project.'],
  ['dinesh', 'alumni-email', 'I wrote three paragraphs asking for a coffee and got it down to a twenty-minute conversation with a clear topic. It felt considerate rather than too brief.', 'Make the time request easy to understand.', 'Read the first sentence by itself and see if the purpose is clear.'],
  ['clara', 'first-week-questions', 'I used to ask where the documents were. The example handover made me realise that where to put an updated copy is a different question.', 'Ask about the next step, not only the current one.', 'Make a first-week list that separates finding, changing and sharing.'],
  ['noor', 'spare-chairs', 'I assumed a chair with a wobble was heading for the bin. Leela found the follow-up tag and showed me that we were only meant to record the fault, not decide its fate.', 'A clean handover can be more helpful than an improvised fix.', 'Write which joint wobbles instead of saying the whole chair is bad.'],
  ['jaya', 'shoes-at-the-door', 'I thought of moving my bag from the spare chair at home. Somebody else thought of keeping a chair empty on purpose. Neither story meant exactly what I expected.', 'A familiar gesture does not have a single meaning.', 'Ask whose habit it is before asking where it comes from.'],
  ['darren', 'balance-break', 'The coach got me to try the same movement with a hand on the wall. The wobble mostly disappeared and I could finally tell what my ankle was doing.', 'Support is a way to notice things, not a shortcut.', 'Start with the chair next time and change only one foot position.'],
  ['shirin', 'bookmarks-offline', 'I would never have looked for the room-booking link under Admin. A label called Rooms and keys would have saved me the ten minutes I spent opening other tabs last week.', 'Use the words I will look for on a busy day.', 'Rename three folders before adding another one.'],
]

const recaps = [
  ['sen', ['lantern-shadows', 'window-light'], 'Two ways of checking the light: I moved the lantern cutout to a wall and changed the background beneath the cup. Next time I want to test the setup before spending more time on the subject.'],
  ['nurul', ['seed-envelopes', 'label-library'], 'At both tables, testing the setup from somebody else’s spot worked better than explaining it again. Next time I will try reading the labels from the queue before we finish the batch.'],
  ['dinesh', ['community-in-90', 'alumni-email'], 'The useful line in both exercises came sooner when I cut the background first. I am keeping the first sentence and a time limit on one card.'],
] as const

const dateFloor = local('11-02T00:00')
const nextWeek = local('11-09T00:00')
const weeklyTarget = [3, 2, 1, 3, 2, 0, 1, 3]
const originStories = ['Library Project Room', 'Campus Green benches', 'North arcade café entrance', 'Student Commons study booth', 'West campus gate', 'Media Annex lobby']

interface RosterStudent { slug: string; person: Person; index: number; reserved: CampusEvent[]; pastCount: [number, number, number]; futureCount: number }

const conflictsWith = (event: CampusEvent, other: CampusEvent) => other.startAt < event.endAt && other.endAt > event.startAt

function openAt(student: RosterStudent, event: CampusEvent) {
  const weekday = new Date(Date.parse(event.startAt) + 8 * 60 * minute).getUTCDay()
  const weekend = weekday === 0 || weekday === 6
  const { availability } = student.person.preferences
  return (availability === 'any' || (availability === 'weekends') === weekend)
    && !student.reserved.some(other => conflictsWith(event, other))
}

function reserveRoster(data: DemoData, students: RosterStudent[], events: ReadonlyMap<string, CampusEvent>) {
  const cosigned = new Map<string, Set<string>>()
  const commitments = new Map<string, CampusEvent[]>()
  function ensureSeat(event: string, slug: string) {
    const people = cosigned.get(event) ?? new Set<string>()
    if (people.has(slug)) return
    people.add(slug)
    cosigned.set(event, people)
    const next = commitments.get(slug) ?? []
    next.push(events.get(event)!)
    commitments.set(slug, next)
  }
  for (const [slug, from, to, response] of outings) {
    ensureSeat(slug, from)
    if (response === 'accepted') ensureSeat(slug, to)
  }
  for (const [student, event] of memories) ensureSeat(event, student)

  for (const [slot, [slug, event]] of [...events].sort((a, b) => a[1].startAt.localeCompare(b[1].startAt)).entries()) {
    const isPast = event.endAt <= snapshot
    const period = event.startAt < dateFloor ? 0 : event.startAt < nextWeek ? 1 : 2
    const assigned = cosigned.get(slug) ?? new Set<string>()
    const invited = new Set(outings.filter(row => row[0] === slug && row[3] !== 'accepted').map(row => row[2]))
    const isPopular = standbySessions.has(slug)
    const target = isPast ? Math.min(event.capacity - 2, 7 + slot * 3 % 5)
      : isPopular ? event.capacity - 1 : 6 + slot % 4
    const desire = (student: RosterStudent) => {
      const interests = student.person.preferences.interests
      const categoryFit = interests.indexOf(event.category)
      const participation = isPast ? student.pastCount[period] : student.futureCount
      return (3 - categoryFit) * 4 - participation * 5 + (student.index * 7 + slot * 11) % 13
    }
    // Do not fill a generic roster with a student already committed to a later overlapping outing.
    const candidates = students.filter(student => !assigned.has(student.slug) && !invited.has(student.slug)
      && student.person.preferences.interests.includes(event.category) && openAt(student, event)
      && !commitments.get(student.slug)?.some(other => conflictsWith(event, other)))
      .sort((a, b) => desire(b) - desire(a) || a.index - b.index)
    const available = candidates.filter(student => !isPast
      || student.pastCount[period] < (period === 0 ? 3 + student.index % 3 : weeklyTarget[(student.index * 3 + period) % weeklyTarget.length]!))
    const anchors = students.filter(student => assigned.has(student.slug))
    const roster = [...anchors, ...available.slice(0, Math.max(0, target - anchors.length))]
    const seatHolders = new Set(roster.map(student => student.slug))

    function register(student: RosterStudent, status: RegistrationStatus, offeredUntil?: string) {
      const createdAt = isPast ? offset(event.startAt, -(800 + (student.index * 53 + slot * 47) % 3500))
        : offset(snapshot, -(420 + (student.index * 47 + slot * 139) % 5900))
      const updatedAt = status === 'offered' ? offset(snapshot, -70 - slot % 5)
        : status === 'declined' || (status === 'confirmed' && event.screening) ? offset(createdAt, 110) : createdAt
      data.registrations.push({ id: `${prefix}r-${student.slug}-${slug}`, personId: student.person.id, eventId: event.id, status,
        createdAt, updatedAt, ...(offeredUntil ? { offeredUntil } : {}) })
      if (status === 'confirmed' || status === 'offered') {
        student.reserved.push(event)
        if (!isPast) student.futureCount += 1
      }
    }

    for (const [seat, student] of roster.entries()) {
      register(student, 'confirmed')
      if (!isPast) continue
      const lastUnplanned = seat === roster.length - 1 && !assigned.has(student.slug)
      if (slot % 5 === 1 && lastUnplanned) continue // Booked, but did not turn up.
      const corrected = (slot === 8 || slot === 21) && lastUnplanned
      const confirmedAt = offset(event.endAt, 8 + seat)
      const updatedAt = corrected ? offset(confirmedAt, 35) : confirmedAt
      const actorId = hostId(collectives[event.category][0])
      data.attendance.push({ id: `${prefix}a-${student.slug}-${slug}`, personId: student.person.id, eventId: event.id,
        organiserId: event.organiserId, category: event.category, status: corrected ? 'corrected' : 'confirmed',
        occurredAt: event.startAt, updatedAt,
        audit: corrected ? [{ at: confirmedAt, actorId, status: 'confirmed' },
          { at: updatedAt, actorId, status: 'corrected', reason: slot === 8 ? 'Host checked the sign-in sheet; this student had only collected equipment.' : 'Host merged the duplicate name on the paper tally; this student was not in the session.' }]
          : [{ at: confirmedAt, actorId, status: 'confirmed' }],
      })
      if (!corrected) student.pastCount[period] += 1
    }

    const standby = candidates.filter(student => !seatHolders.has(student.slug))
    if (!isPast && isPopular && roster.length === event.capacity - 1) {
      const [offered, ...waiting] = standby
      if (offered) {
        const offeredUntil = offset(snapshot, 360 + slot % 7 * 30)
        register(offered, 'offered', offeredUntil)
        data.notices.push({ id: `${prefix}n-offer-${slug}`, personId: offered.person.id, eventId: event.id, kind: 'offer',
          title: `A place opened for ${event.title}`, body: 'Open the event to answer before the offer expires. This does not confirm your place yet.',
          createdAt: offset(snapshot, -70 - slot % 5), href: `/events/${event.id}` })
        waiting.slice(0, 2).forEach(student => register(student, 'waitlisted'))
      }
    } else if (event.screening) {
      standby.slice(0, 3).forEach((student, i) => register(student, i === 2 ? 'declined' : 'requested'))
    }
  }
}

function addSocial(data: DemoData, students: ReadonlyMap<string, Person>, events: ReadonlyMap<string, CampusEvent>) {
  const seenPairs = new Set<string>()
  function connect(a: string, b: string, at: string) {
    const [left, right] = [a, b].sort()
    const key = `${left}-${right}`
    if (seenPairs.has(key)) return
    seenPairs.add(key)
    data.friendships.push({ id: `${prefix}f-${key}`, personIds: [studentId(left!), studentId(right!)], at })
  }
  // These course, club and commute ties predate the meetup histories.
  bridgeFriends.forEach(([a, b], i) => connect(a, b, offset(local('09-29T12:00'), 37 * i)))
  for (const [i, [slug, name, start, [owner, ...invitees], replies]] of circleSpecs.entries()) {
    const startAt = local(start)
    const ownerId = studentId(owner)
    for (const [a, left] of [owner, ...invitees].entries()) {
      for (const right of [owner, ...invitees].slice(a + 1)) connect(left, right, offset(local('09-30T17:00'), i * 45 + 12 * a))
    }
    data.circles.push({ id: `${prefix}c-${slug}`, name, ownerId, startAt, endAt: offset(startAt, 30 * day / minute),
      members: [{ personId: ownerId, status: 'accepted', acceptedAt: startAt }, ...invitees.map((member, position) => {
        const status = replies[position]!
        const personId = studentId(member)
        const acceptedAt = offset(startAt, 35 + 50 * position)
        data.notices.push({ id: `${prefix}n-circle-${slug}-${member}`, personId, kind: 'invite',
          title: `${students.get(owner)!.name} invited you to ${name}`,
          body: 'Three friends can complete the circle in thirty days. Only the group total is shared.',
          createdAt: startAt, ...(status !== 'pending' ? { readAt: acceptedAt } : {}), href: '/challenges#circles' })
        return status === 'accepted' ? { personId, status, acceptedAt } : { personId, status }
      })],
    })
  }
  for (const [i, [slug, from, to, status, plan, location]] of outings.entries()) {
    const event = events.get(slug)!
    const fromId = studentId(from)
    const toId = studentId(to)
    const id = `${prefix}i-${slug}-${from}-${to}`
    const isPast = event.endAt <= snapshot
    const createdAt = offset(isPast ? event.startAt : snapshot, -(1200 + i % 8 * 175))
    const updatedAt = status === 'pending' ? createdAt : offset(createdAt, 95 + i * 8)
    data.invites.push({ id, fromId, toId, eventId: event.id, status, createdAt, updatedAt })
    data.notices.push({ id: `${prefix}n-invite-${slug}-${to}`, personId: toId, eventId: event.id, kind: 'invite',
      title: `${students.get(from)!.name} invited you`, body: `Take a look at ${event.title}. An invitation is separate from a booking.`,
      createdAt, ...(status !== 'pending' ? { readAt: updatedAt } : {}), href: '/friends#invitations' })
    if (!plan || !location) continue
    data.sharedPlans.push({ id: `${prefix}sp-${slug}-${from}-${to}`, inviteId: id, creatorId: fromId, partnerId: toId,
      eventId: event.id, at: offset(event.startAt, -(10 + i % 4 * 5)), location, status: plan })
    data.notices.push({ id: `${prefix}n-meet-${slug}-${from}`, personId: toId, eventId: event.id, kind: 'plan',
      title: plan === 'accepted' ? 'You agreed on a meeting point' : plan === 'declined' ? 'Meeting suggestion declined' : 'A friend suggested a meeting point',
      body: `${location}. Your event booking is unchanged.`, createdAt: offset(updatedAt, 15),
      ...(plan !== 'pending' ? { readAt: offset(updatedAt, 35) } : {}), href: '/friends#plans' })
  }
}

function addPersonalActivity(data: DemoData, students: RosterStudent[], events: ReadonlyMap<string, CampusEvent>) {
  const upcoming = [...events.values()].filter(event => event.startAt > snapshot)
  for (const student of students) {
    const { slug, person, index, reserved } = student
    const placed = new Map(data.registrations.filter(row => row.personId === person.id).map(row => [row.eventId, row.status]))
    const browse = upcoming.filter(event => person.preferences.interests.includes(event.category) && !placed.has(event.id) && openAt(student, event))
    const pivot = index % Math.max(1, browse.length)
    const ordered = [...browse.slice(pivot), ...browse.slice(0, pivot)]
    for (const [bookmark, event] of ordered.slice(0, index % 3 === 0 ? 2 : 1).entries()) {
      data.saves.push({ personId: person.id, eventId: event.id, at: offset(snapshot, -(35 + index * 13 + bookmark * 17)) })
    }
    if (index % 3 === 1) {
      const passedOn = upcoming.find(event => !placed.has(event.id) && !person.preferences.interests.includes(event.category))
      if (passedOn) data.signals.push({ id: `${prefix}s-less-${slug}`, personId: person.id, eventId: passedOn.id,
        category: passedOn.category, at: offset(snapshot, -(37 + index * 27)) })
    }
    if (index % 4 <= 1) {
      const next = reserved.find(event => event.startAt > snapshot && placed.get(event.id) === 'confirmed')
      if (next) data.arrivalPlans.push({ personId: person.id, eventId: next.id, leaveAt: offset(next.startAt, -(12 + index % 6 * 5)), from: originStories[index % originStories.length]! })
    }
    if (index % 6 === 1 || index % 7 === 4) {
      data.goals.push({ personId: person.id, startedAt: offset(nextWeek, 600 + index * 13), active: index % 7 !== 4 })
    }
  }

  for (const [i, [owner, slug, text, takeaway, nextTime]] of memories.entries()) {
    const event = events.get(slug)!
    const createdAt = offset(event.endAt, 52 + i * 5)
    data.journals.push({ id: `${prefix}j-${owner}-${slug}`, ownerId: studentId(owner), eventId: event.id,
      text, takeaway, nextTime, createdAt, updatedAt: createdAt })
  }
  for (const [owner, slugs, text] of recaps) {
    data.recaps.push({ id: `${prefix}recap-${owner}`, ownerId: studentId(owner),
      entryIds: slugs.map(slug => `${prefix}j-${owner}-${slug}`), text, createdAt: local('11-12T09:15') })
  }
}

/** Append the fictional campus cohort without changing any existing records or the demo clock. */
export function enrichCommunity(data: DemoData): void {
  const students = studentSpecs.map((spec, index): RosterStudent => ({ slug: spec[0], person: makeStudent(spec, index),
    index, reserved: [], pastCount: [0, 0, 0], futureCount: 0 }))
  const people = new Map(students.map(student => [student.slug, student.person]))
  const events = new Map(sessions.map(spec => [spec[0], makeEvent(spec)]))
  data.people.push(...people.values())
  for (const [i, [slug, name, bio, host, initials, hostBio]] of Object.values(collectives).entries()) {
    const id = organiserId(slug)
    data.organisers.push({ id, name, bio, contact: `Ask ${host.split(' ')[0]} at the listed meeting point in this fictional demo.`, verified: i !== 3 && i !== 5 })
    data.people.push({ id: hostId(slug), name: host, initials, bio: hostBio, role: 'organiser', organiserId: id,
      colour: colours[i]!, preferences: defaultPreferences() })
  }
  data.events.push(...events.values())
  reserveRoster(data, students, events)
  addSocial(data, people, events)
  addPersonalActivity(data, students, events)
}
