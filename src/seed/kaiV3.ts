import type { AppNotice, DemoData, Invite, Registration, SharedPlan } from '../domain/model'

const at = (local: string) => new Date(`${local}:00+08:00`).toISOString()
const eventSlug = (id: string) => id.replace(/^(?:demo-v\d+-(?:campus-)?)?e-/, '')

/** Kevin's fictional semester: confirmed sessions, private notes, and a few things still to do. */
export function enrichKai(data: DemoData, kai: string, prefix: string) {
  const now = data.clock.at
  const campus = (slug: string) => `${prefix}campus-e-${slug}`
  const id = (kind: string, slug: string) => `${prefix}${kind}-kai-${slug}`
  const before = (hours: number) => new Date(Date.parse(now) - hours * 3_600_000).toISOString()
  const events = new Map(data.events.map(event => [event.id, event]))
  const hosts = new Map(data.people.filter(p => p.role === 'organiser').map(p => [p.organiserId, p.id]))
  const book = (eventId: string, createdAt: string, status: Registration['status'] = 'confirmed') => {
    if (!data.registrations.some(row => row.personId === kai && row.eventId === eventId)) {
      data.registrations.push({ id: id('r', eventSlug(eventId)), eventId, personId: kai, status, createdAt, updatedAt: createdAt })
    }
  }
  const walkIns = new Set(['e-pantry-01', 'e-language-01', campus('underpass-fieldnotes'), 'e-garden-01', campus('label-library'), 'demo-v2-e-pantry-evening'])
  const history = [
    'e-riso-01', campus('lantern-shadows'), 'demo-v2-e-two-colour-saturday', 'e-run-01',
    campus('community-in-90'), 'e-pantry-01', campus('tote-clinic'), 'e-language-01',
    campus('underpass-fieldnotes'), 'e-repair-01', 'e-badminton-01', 'demo-v2-e-repair-practice',
    'e-riso-03', campus('cardboard-joinery'), 'e-interview-01', 'e-photo-01', 'e-walk-01',
    campus('window-light'), 'e-garden-01', campus('label-library'), 'demo-v2-e-pantry-evening',
  ]
  for (const eventId of history) {
    const event = events.get(eventId)
    const actorId = hosts.get(event?.organiserId)
    if (!event || event.status !== 'published' || event.endAt > now || !actorId) {
      throw new Error(`Kevin's verified fixture needs a completed event and its host: ${eventId}`)
    }
    if (!walkIns.has(eventId)) book(eventId, new Date(Date.parse(event.startAt) - 3 * 86_400_000).toISOString())
    if (!data.attendance.some(row => row.personId === kai && row.eventId === eventId)) {
      data.attendance.push({ id: id('a', eventSlug(eventId)), personId: kai, eventId, status: 'confirmed',
        occurredAt: event.startAt, organiserId: event.organiserId, category: event.category, updatedAt: event.endAt,
        audit: [{ at: event.endAt, actorId, status: 'confirmed' }] })
    }
  }

  for (const [eventId, hoursAgo] of [
    ['e-run-02', 48], ['e-repair-02', 42], ['e-first-cv', 30], ['e-badminton-02', 20], ['demo-v2-e-garden-repeat', 8],
  ] as const) book(eventId, before(hoursAgo))
  book('e-pantry-shift', before(7), 'requested')

  for (const [eventId, hoursAgo] of [
    ['e-food-stories', 10], ['e-photo-02', 15], ['demo-v2-e-riso-night-repeat', 28], ['demo-v2-e-words-table-repeat', 5],
  ] as const) {
    if (!data.saves.some(row => row.personId === kai && row.eventId === eventId)) data.saves.push({ personId: kai, eventId, at: before(hoursAgo) })
  }
  for (const [eventId, leaveAt, from] of [
    ['e-run-02', '2026-11-15T07:38', 'North campus gate'],
    ['e-repair-02', '2026-11-16T17:35', 'Main library reading room'],
    ['demo-v2-e-garden-repeat', '2026-11-28T08:32', 'Bus stop by the west campus gate'],
  ] as const) {
    if (!data.arrivalPlans.some(row => row.personId === kai && row.eventId === eventId)) data.arrivalPlans.push({ personId: kai, eventId, leaveAt: at(leaveAt), from })
  }
  if (!data.goals.some(row => row.personId === kai)) data.goals.push({ personId: kai, startedAt: at('2026-11-11T16:00'), active: true })

  function remember(eventId: string, writtenAt: string, text: string, takeaway: string, nextTime: string, editedAt = writtenAt) {
    data.journals.push({ id: id('j', eventSlug(eventId)), ownerId: kai, eventId, text, takeaway, nextTime, createdAt: at(writtenAt), updatedAt: at(editedAt) })
  }
  remember('e-riso-01', '2026-10-07T20:50',
    'Jules slid a scrap of newsprint under my first pull when ink pooled at the edge. I almost started over, but the pale bit where blue and orange met looked exactly like the faded sign outside my block.',
    'Try a test pull before deciding a colour combination is wrong.', 'Leave a wider margin around the blue shape.')
  remember(campus('lantern-shadows'), '2026-10-08T22:05',
    'I cut a row of windows too close together. On the wall the gaps disappeared and the whole thing turned into a jagged roofline. That was better than the drawing, so I kept it.',
    'Check what the shadow looks like before cutting the next piece.', 'Try crisp and fuzzy edges on one sheet.')
  remember('e-run-01', '2026-10-12T21:10',
    'I picked the walking group and ended up talking about bus routes with Dev. We caught up with the runners at the fountain without anyone having to wait alone.',
    'Walking is an option, not a runner who gave up halfway.', 'Bring a smaller bottle I can carry comfortably.')
  remember(campus('community-in-90'), '2026-10-14T21:20',
    'My first intro was a list of tools we used for our group project. The second time I led with the student who couldn’t read the labels. My partner remembered that version even after we switched places.',
    'Explain who needed it before explaining how we made it.', 'Practice with a 90-second timer and leave room for a question.')
  remember('e-pantry-01', '2026-10-17T13:40',
    'Dev took the heavier boxes while I checked dates and matched labels. A few cans had the date on the seam instead of the lid. After that we checked both places before passing anything down the table.',
    'Tell the rest of the table where a tricky label is, not just the person beside me.', 'Ask where the unchecked items go before opening a new box.')
  remember(campus('tote-clinic'), '2026-10-20T21:00',
    'The tote strap was sound; it was the seam underneath that had worn through. I made a box of green stitches around the old seam. My first corner was crooked, but the strap finally carries my laptop without creaking.',
    'Look for stress on the surrounding fabric as well as the torn bit.', 'Keep a needle and a short length of thread in the tote.')
  remember(campus('underpass-fieldnotes'), '2026-10-24T14:30',
    'I drew the slope of the underpass before I noticed how the tiles change halfway through it. Someone who uses it every day pointed out which end stays dry when it rains. That went in the margin next to the steps.',
    'How a place is used belongs in the sketch too.', 'Ask before drawing someone’s regular spot or taking a photo there.')
  remember('e-badminton-01', '2026-10-29T20:45',
    'Jules made us aim for the back-left tramline instead of keeping score. We managed eight returns once, then dropped the next serve. Eight is staying in the notebook anyway.',
    'Giving a rally one small aim made it easier to reset.', 'Warm up my wrist before the first serve.')
  remember(campus('cardboard-joinery'), '2026-11-03T20:10',
    'My first little cardboard frame leaned so far it could barely stand. A neighbouring table showed me how they cut the slot a hair narrower than the scrap. With the next pair of pieces, the frame held without tape.',
    'Fit a test slot before committing to the whole cut list.', 'Bring the empty tea box from home and see if it is thick enough.', '2026-11-04T12:20')
  remember(campus('window-light'), '2026-11-09T19:15',
    'I kept getting a glare stripe across the cup until I moved it back from the glass. A scrap of pale card on the dark side was enough to lift the shadow. I took three pictures and kept the one before I adjusted it again.',
    'Move the subject or bounce the light before reaching for a filter.', 'Compare the same setup in the morning and late afternoon.')
  remember('e-garden-01', '2026-11-10T20:30',
    'We ran out of the long plant labels, so I wrote the names on cut-down blanks. Dev drew a line below each name for the watering day. I potted one basil seedling and mostly stuck to the label end of the bench.',
    'Small jobs count, especially the ones that make next week easier.', 'Bring a marker that still writes when the labels are damp.')
  remember(campus('label-library'), '2026-11-11T20:05',
    'The fun part was finding three copies of the same old cookbook with different pencilled notes. The useful part was leaving the checked and unchecked carts on opposite sides so the next shift could tell them apart.',
    'Make the handover legible to a person who has never worked this table.', 'Ask whether there is a sorting guide before taking the next stack.', '2026-11-12T08:20')

  data.recaps.push(
    { id: id('recap', 'making-noticing'), ownerId: kai,
      entryIds: ['riso-01', 'lantern-shadows', 'window-light'].map(slug => id('j', slug)),
      text: 'What happened: I kept the uneven first print, a shadow roofline I hadn’t planned, and one frame with a softer window shadow.\n\nTakeaway: Make a quick test, then look at what it actually does before correcting it.\n\nNext time: Keep the first try alongside the finished one and photograph both in window light.', createdAt: at('2026-11-10T12:10') },
    { id: id('recap', 'leaving-a-handover'), ownerId: kai,
      entryIds: ['pantry-01', 'garden-01', 'label-library'].map(slug => id('j', slug)),
      text: 'What happened: I checked tin dates, labelled basil, and helped make a clear handoff between two book-sorting shifts.\n\nTakeaway: A good sign or a spare label makes the next person’s job easier.\n\nNext time: Ask what the incoming shift needs and leave five minutes to set the table back up.', createdAt: at('2026-11-12T09:15') },
  )

  for (const [friendId, since] of [
    ['p-jules', '2026-10-02T12:30'], ['p-amira', '2026-10-08T10:15'], ['p-dev', '2026-10-12T20:00'],
    ['p-wei', '2026-10-21T14:30'], ['p-nisha', '2026-10-22T19:15'], ['p-aria', '2026-10-26T12:00'],
    ['p-mei', '2026-11-04T19:15'], ['p-zara', '2026-11-10T19:10'],
    [`${prefix}campus-p-sen`, '2026-11-09T18:20'], [`${prefix}campus-p-nurul`, '2026-11-11T15:20'],
  ] as const) {
    if (!data.friendships.some(row => row.personIds.includes(kai) && row.personIds.includes(friendId))) {
      data.friendships.push({ id: id('f', friendId.replace(/^(?:demo-v\d+-(?:campus-)?)?p-/, '')), personIds: [kai, friendId], at: at(since) })
    }
  }

  function invitation(slug: string, fromId: string, toId: string, eventId: string, status: Invite['status'], createdAt: string, updatedAt = createdAt) {
    const existing = data.invites.find(row => row.eventId === eventId && [row.fromId, row.toId].includes(fromId) && [row.fromId, row.toId].includes(toId))
    if (existing) return existing
    const invite: Invite = { id: id('i', slug), fromId, toId, eventId, status, createdAt, updatedAt }
    data.invites.push(invite)
    return invite
  }
  function meeting(slug: string, invite: Invite, creatorId: string, localTime: string, location: string, status: SharedPlan['status']) {
    if (data.sharedPlans.some(row => row.inviteId === invite.id)) return
    data.sharedPlans.push({ id: id('sp', slug), inviteId: invite.id, eventId: invite.eventId, creatorId,
      partnerId: creatorId === invite.fromId ? invite.toId : invite.fromId, at: at(localTime), location, status })
  }

  const printInvite = invitation('first-print', 'p-jules', kai, 'e-riso-01', 'accepted', at('2026-10-03T18:15'), at('2026-10-03T20:00'))
  meeting('first-print', printInvite, 'p-jules', '2026-10-07T17:45', 'Coral paper banner by the Paper Room entrance', 'accepted')
  const rallyInvite = invitation('first-rally', kai, 'p-jules', 'e-badminton-01', 'accepted', at('2026-10-24T18:30'), at('2026-10-25T10:00'))
  meeting('first-rally', rallyInvite, kai, '2026-10-29T18:15', 'Bench in the sports hall lobby, beside the racket cabinet', 'accepted')
  const repairInvite = invitation('mend-with-amira', kai, 'p-amira', 'e-repair-02', 'accepted', before(46), before(33))
  meeting('mend-with-amira', repairInvite, kai, '2026-11-16T17:50', 'Open Lab level 2 lift lobby, beside the mending samples', 'accepted')
  const runInvite = invitation('sunday-loop', 'p-jules', kai, 'e-run-02', 'accepted', before(40), before(25))
  meeting('sunday-loop', runInvite, 'p-jules', '2026-11-15T07:50', 'Campus Green fountain, on the covered walkway side', 'pending')
  invitation('recipe-table', 'p-nisha', kai, 'e-food-stories', 'pending', before(4))

  data.circles.push({ id: id('c', 'one-thing-after-class'), name: 'One thing after class', ownerId: kai,
    startAt: at('2026-11-08T12:00'), endAt: at('2026-12-08T12:00'), members: [
      { personId: kai, status: 'accepted', acceptedAt: at('2026-11-08T12:00') },
      { personId: 'p-amira', status: 'accepted', acceptedAt: at('2026-11-09T09:25') },
      { personId: 'p-nisha', status: 'accepted', acceptedAt: at('2026-11-09T12:10') },
      { personId: 'p-dev', status: 'pending' },
    ] })

  const notice = (slug: string, entry: Omit<AppNotice, 'id' | 'personId'>) => data.notices.push({ id: id('n', slug), personId: kai, ...entry })
  notice('sunday-loop', { kind: 'plan', eventId: 'e-run-02', title: 'Jules suggested where to meet',
    body: 'Meet at the Campus Green fountain at 07:50 on Sunday. Accept the meeting if it works for you; your run booking is already confirmed.', createdAt: before(3), href: '/friends#plans' })
  notice('recipe-table', { kind: 'invite', eventId: 'e-food-stories', title: 'Nisha invited you',
    body: 'Nisha is bringing a handwritten recipe to the commons on Saturday. Accepting the invitation does not reserve a place.', createdAt: before(4), href: '/friends#invitations' })
  notice('pantry-request', { kind: 'update', eventId: 'e-pantry-shift', title: 'Pantry shift request received',
    body: 'The host will check role suitability and confirm whether a place is available. This is not a booking yet.', createdAt: before(7), href: '/events/e-pantry-shift' })
  notice('pantry-confirmed', { kind: 'attendance', eventId: 'demo-v2-e-pantry-evening', title: 'Pantry attendance confirmed',
    body: 'The host confirmed your evening packing shift. It is now in your activity history.', createdAt: at('2026-11-11T19:30'), readAt: at('2026-11-11T20:10'), href: '/events/demo-v2-e-pantry-evening' })
  notice('mend-with-amira', { kind: 'plan', eventId: 'e-repair-02', title: 'Amira accepted your meeting plan',
    body: 'Meet by the mending samples at the Open Lab lift lobby at 17:50 on Monday. You each have a separate place.', createdAt: before(26), readAt: before(24), href: '/friends#plans' })
  notice('circle', { kind: 'plan', title: 'Nisha joined One thing after class',
    body: 'Three of four friends are in. Everyone chooses their own session, and only your group’s progress is shared.', createdAt: at('2026-11-09T12:10'), readAt: at('2026-11-09T15:00'), href: '/challenges#circles' })
}
