<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Flag, Flame, LockKeyhole, ShieldCheck, Star } from 'lucide-vue-next'
import PersonAvatar from '@/components/PersonAvatar.vue'
import { boardPeriod, studentNickname, studentProfileLink } from '@/domain/profileLinks'
import { addDays, sgDate, sgWeek } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import CirclePanel from '../friends/CirclePanel.vue'
import { areFriends } from '../friends/social'
import PatchEmblem from './PatchEmblem.vue'
import { boardPreference, leaderboard, patches, patchRarityLabel, previousSeasons, rankedAttendance, seasonAt, seasonScore, SEASON_LIMIT, streaks, verifiedAttendance, WEEKLY_LIMIT } from './selectors'
import type { BoardScope } from './selectors'

const demo = useDemoStore()
const route = useRoute()
const router = useRouter()
const scope = ref<BoardScope>(route.query.board === 'campus' ? 'campus' : 'friends')
const selection = ref(boardPeriod(route.query.season))
watch([scope, selection], ([next, period]) => {
  const board = next === 'campus' ? 'campus' : undefined
  const season = period !== 'current' ? period : undefined
  if (route.path === '/challenges' && (board !== route.query.board || season !== route.query.season)) {
    void router.replace({ path: '/challenges', query: { ...route.query, board, season }, hash: route.hash })
  }
})
const busy = ref(false)
const error = ref('')
const feedback = ref('')
const current = computed(() => seasonAt(demo.now))
const history = computed(() => previousSeasons(current.value))
const season = computed(() => history.value.find((period) => String(period.number) === selection.value) ?? current.value)
const isCurrent = computed(() => season.value.number === current.value.number)
const preference = computed(() => boardPreference(scope.value))
const enrolled = computed(() => demo.person.role === 'student' && demo.person.preferences[preference.value])
const boardName = computed(() => scope.value === 'friends' ? 'Friends' : 'Campus')
const medals = ['Gold', 'Silver', 'Bronze'] as const

const rows = computed(() => {
  const { data, now, person: viewer } = demo
  return leaderboard(data, viewer.id, scope.value, season.value, now).map(row => {
    const { person } = row
    const self = person.id === viewer.id
    const friend = areFriends(data, viewer.id, person.id)
    // Board enrollment allows identity and points. Other sharing requires its own consent for friends.
    const showStreak = self || (friend && person.preferences.shareStats)
    const showPatches = self || (friend && person.preferences.sharePatches)
    const featuredIds = showPatches ? [...new Set(person.featuredPatches)] : []
    const earned = featuredIds.length ? patches(data, person.id, now).filter(patch => patch.earned) : []
    return {
      ...row,
      self,
      medal: medals[row.rank - 1],
      profile: studentProfileLink(person.id, 'challenges', { board: scope.value, season: selection.value }),
      nickname: studentNickname(person),
      weeklyStreak: showStreak ? streaks(verifiedAttendance(data, person.id, now), now).current : undefined,
      featured: featuredIds.flatMap(id => {
        const patch = earned.find(candidate => candidate.id === id)
        return patch ? [{ id: patch.id, name: patch.name, rarity: patch.rarity }] : []
      }),
    }
  })
})
const personalScore = computed(() => seasonScore(demo.data, demo.person.id, season.value, demo.now))
const weeks = computed(() => {
  const ranked = rankedAttendance(verifiedAttendance(demo.data, demo.person.id, demo.now))
  const activeWeek = sgWeek(demo.now)
  return Array.from({ length: SEASON_LIMIT / WEEKLY_LIMIT }, (_, index) => {
    const date = addDays(season.value.startAt, index * 7)
    return { date, current: date === activeWeek, points: ranked.filter((record) => sgWeek(record.occurredAt) === date).length }
  })
})

function chooseScope(next: BoardScope) {
  scope.value = next
  error.value = ''
  feedback.value = ''
}

function periodDates(period: { startAt: string; endAt: string }) {
  return `${sgDate(period.startAt)} – ${sgDate(addDays(period.endAt, -1))}`
}

async function changeEnrollment(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const optIn = input.checked
  const personId = demo.person.id
  const setting = preference.value
  const label = boardName.value
  if (busy.value) return
  busy.value = true
  error.value = ''
  feedback.value = ''
  try {
    await demo.write((draft) => {
      const person = draft.people.find((candidate) => candidate.id === personId && candidate.role === 'student')
      if (!person) throw new Error('Only student profiles can join a board.')
      person.preferences[setting] = optIn
    })
    feedback.value = optIn ? `You joined the ${label} board.` : `You left the ${label} board. Your activity has not changed.`
  } catch (cause) {
    input.checked = enrolled.value
    error.value = cause instanceof Error ? cause.message : 'That change was not saved. Try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="sq-page stack" aria-labelledby="challenges-title">
    <header class="page-heading">
      <h1 id="challenges-title">Challenges</h1>
      <p class="lead">Try a season board or a circle quest. Neither changes which events you can join.</p>
    </header>

    <section class="season-sheet panel" aria-labelledby="season-title">
      <div class="season-head">
        <div>
          <h2 id="season-title"><Flag aria-hidden="true" /> Season boards</h2>
          <div v-if="season.number > 0" class="season-term">
            <strong>Season {{ season.number }}</strong>
            <p>{{ periodDates(season) }} <span class="season-zone">(Singapore time)</span></p>
          </div>
          <p v-else class="muted">Season 1 begins on 2 November 2026.</p>
        </div>
        <label v-if="history.length" class="season-picker">
          Results to show
          <select v-model="selection" class="field">
            <option value="current">Current season</option>
            <option v-for="period in history" :key="period.number" :value="String(period.number)">Season {{ period.number }} · {{ periodDates(period) }}</option>
          </select>
        </label>
      </div>

      <div v-if="season.number > 0" class="season-content">
        <div class="board-side">
          <fieldset class="scope" :disabled="busy">
            <legend class="sr-only">Choose a board</legend>
            <label :class="{ selected: scope === 'friends' }"><input type="radio" name="progress-board" value="friends" :checked="scope === 'friends'" @change="chooseScope('friends')" /> Friends</label>
            <label :class="{ selected: scope === 'campus' }"><input type="radio" name="progress-board" value="campus" :checked="scope === 'campus'" @change="chooseScope('campus')" /> Campus</label>
          </fieldset>
          <p class="scope-note muted">{{ scope === 'friends' ? 'Compare season points only with friends who joined this board.' : 'Compare season points with opted-in demo students across campus.' }}</p>
          <div v-if="demo.person.role === 'student'" class="enrolment-wrap">
            <label class="enrolment">
              <input type="checkbox" :checked="enrolled" :disabled="busy" aria-describedby="board-sharing" @change="changeEnrollment" />
              <span>Show my name and points on the {{ boardName }} board</span>
            </label>
            <p id="board-sharing" class="sharing-note muted">This also shows your avatar and nickname. Other sharing settings stay the same.</p>
          </div>
          <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
          <p v-if="feedback" class="muted" role="status">{{ feedback }}</p>

          <p v-if="!isCurrent" class="history-note muted">Past scores use current board membership and include any attendance corrections. Streaks and patches are current.</p>
          <table v-if="rows.length" class="standings">
            <caption class="sr-only">{{ boardName }} standings for Season {{ season.number }}. Tied scores share a rank.</caption>
            <thead>
              <tr><th class="rank-col" scope="col">Rank</th><th scope="col">Student</th><th class="points-col" scope="col">Points</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.person.id" :class="{ 'own-row': row.self, 'standing--gold': row.medal === 'Gold', 'standing--silver': row.medal === 'Silver', 'standing--bronze': row.medal === 'Bronze' }">
                <td class="rank-cell">
                  <span class="rank-number" :class="{ 'medal-stamp': row.medal }">{{ row.rank }}</span>
                  <span v-if="row.medal" class="medal-label">{{ row.medal }}</span>
                </td>
                <th class="student-cell" scope="row">
                  <RouterLink :to="row.profile" :data-profile-target="row.person.id" class="student-link">
                    <span class="student-avatar" aria-hidden="true"><PersonAvatar :person="row.person" /></span>
                    <span class="student-identity">
                      <span class="student-name">{{ row.person.name }}</span> <small v-if="row.self" class="self-label">(you)</small>
                      <span v-if="row.nickname" class="nickname">{{ row.nickname }}</span>
                    </span>
                  </RouterLink>
                  <p v-if="row.weeklyStreak !== undefined" class="weekly-streak"><Flame aria-hidden="true" /> {{ row.weeklyStreak }}-week streak</p>
                  <ul v-if="row.featured.length" class="featured-patches" aria-label="Featured earned patches" role="list">
                    <li v-for="patch in row.featured" :key="patch.id"><PatchEmblem :patch="patch" compact /> {{ patch.name }}<span class="sr-only">, {{ patchRarityLabel[patch.rarity] }}</span></li>
                  </ul>
                </th>
                <td class="points-cell"><span class="row-points"><Star aria-hidden="true" /> {{ row.points }}</span></td>
              </tr>
            </tbody>
          </table>
          <p v-else class="empty">{{ scope === 'friends' ? 'None of your friends are on this board yet.' : 'No students have joined the Campus board yet.' }}</p>
        </div>

        <aside class="season-ledger" aria-labelledby="season-ledger-title">
          <h3 id="season-ledger-title"><ShieldCheck aria-hidden="true" /> Your season record</h3>
          <p class="ledger-score"><strong>{{ personalScore }} of {{ SEASON_LIMIT }}</strong> ranked points</p>
          <ol class="weeks">
            <li v-for="week in weeks" :key="week.date" :aria-current="week.current ? 'date' : undefined">
              <span>{{ sgDate(week.date) }} <small v-if="week.current">This week</small></span>
              <span class="week-count">{{ week.points }}/{{ WEEKLY_LIMIT }}</span>
            </li>
          </ol>
          <p class="muted rules">One point per confirmed event, up to two each Singapore week. Extra events still count in My Activity. Monday starts a new week; a new season starts every four weeks. Ties share a rank.</p>
          <p class="privacy"><LockKeyhole aria-hidden="true" /> Boards never show journals, attendance details, or service hours.</p>
          <RouterLink to="/activity">See My Activity</RouterLink>
        </aside>
      </div>
    </section>

    <CirclePanel />
  </section>
</template>

<style scoped>
.page-heading { margin-block-end: .65rem; }
.season-sheet { padding: clamp(.8rem, 2.6vw, 1.7rem); }
.season-head { display: flex; justify-content: space-between; align-items: end; flex-wrap: wrap; gap: 1rem; padding-bottom: 1rem; border-bottom: 1px dashed var(--control-line); }
.season-head h2, .season-ledger h3 { display: flex; align-items: center; gap: .55rem; margin: 0 0 .3rem; }
.season-head svg, .season-ledger h3 svg { width: 1.15rem; height: 1.15rem; color: var(--action); }
.season-term { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .7rem; color: var(--muted); }
.season-term strong { color: var(--ink); }
.season-zone { white-space: nowrap; }
.season-picker { display: grid; font-weight: 600; gap: .25rem; min-width: 0; max-width: 100%; }
.season-content { display: grid; grid-template-columns: minmax(0, 2fr) minmax(15rem, 1fr); gap: clamp(1rem, 4vw, 2rem); align-items: start; padding-top: 1rem; }
.scope { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0 0 .55rem; padding: 0; border: 0; }
.scope label, .enrolment { display: inline-flex; align-items: center; min-height: 44px; cursor: pointer; gap: .45rem; }
.scope label { padding: 0 .8rem; font-weight: 700; border-bottom: 3px solid transparent; }
.scope label.selected { color: var(--action); border-color: var(--action); }
.scope input, .enrolment input { accent-color: var(--action); min-width: 1rem; min-height: 1rem; }
.enrolment-wrap { margin-block: .25rem .8rem; }
.enrolment { font-weight: 640; }
.sharing-note { font-size: .92rem; line-height: 1.32; padding-inline-start: calc(1rem + .45rem + 4px); }
.history-note { padding-block: .5rem; }

.standings { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0 .4rem; text-align: left; font-variant-numeric: tabular-nums; }
.standings thead th { color: var(--muted); font-size: .92rem; }
.standings thead .rank-col { width: 5rem; text-align: center; }
.standings thead .points-col { width: 5.5rem; text-align: end; padding-inline-end: .85rem; }
.standings :is(th, td) { padding-inline: .35rem; }
.standings tbody tr > * { background: var(--row-bg, var(--paper)); border: 1px solid var(--row-line, var(--line)); border-inline-width: 0; vertical-align: top; padding-block: .6rem; }
.standings tbody tr > :first-child { border-inline-start-width: 1px; border-radius: 8px 0 0 8px; }
.standings tbody tr > :last-child { border-inline-end-width: 1px; border-radius: 0 8px 8px 0; }
.own-row { --row-bg: var(--rail); }
.standing--gold { --row-bg: #f8de90; --row-line: #b58a32; --stamp-ink: #55350b; --stamp-bg: #ffebaa; }
.standing--silver { --row-bg: #e6eaeb; --row-line: #a8b5b9; --stamp-ink: #30464e; --stamp-bg: #f3f6f6; }
.standing--bronze { --row-bg: #f2d9c7; --row-line: #bd947b; --stamp-ink: #673b29; --stamp-bg: #fae6d4; }
.rank-cell { text-align: center; color: var(--stamp-ink, var(--ink)); }
.rank-number { display: grid; place-items: center; width: max-content; min-height: 44px; margin-inline: auto; font: 800 1.65rem/1 var(--font-display); }
.medal-stamp { width: 2.75rem; background: var(--stamp-bg); border: 3px double currentColor; border-radius: 50%; }
.medal-label { display: block; margin-top: .15rem; font-size: .82rem; font-weight: 760; line-height: 1.15; }
.student-cell { --avatar-size: 2.65rem; --avatar-gap: .6rem; text-align: left; overflow-wrap: anywhere; }
.student-link { display: grid; grid-template-columns: var(--avatar-size) minmax(0, 1fr); align-items: center; gap: var(--avatar-gap); width: fit-content; min-height: 44px; max-width: 100%; color: var(--ink); text-decoration: none; border-radius: 5px; line-height: 1.16; }
.student-avatar { --person-avatar-size: var(--avatar-size); display: grid; place-items: center; width: var(--avatar-size); height: var(--avatar-size); }
.student-identity { font-weight: 760; }
.student-name { text-decoration: underline; text-decoration-color: var(--stamp-ink, var(--action)); }
.student-link:hover .student-name { text-decoration-thickness: 2px; }
.self-label { color: var(--muted); font-size: .84rem; font-weight: 650; }
.nickname { display: block; margin-top: .15rem; color: var(--muted); font-size: .92rem; font-weight: 600; }
.weekly-streak, .featured-patches { margin-top: .3rem; margin-inline-start: calc(var(--avatar-size) + var(--avatar-gap)); }
.weekly-streak { display: flex; align-items: center; gap: .26rem; font-size: .88rem; font-weight: 650; line-height: 1.25; }
.weekly-streak svg { width: 1rem; height: 1rem; }
.featured-patches { display: flex; flex-wrap: wrap; gap: .3rem; list-style: none; padding: 0; margin-bottom: 0; }
.featured-patches li { display: flex; align-items: center; gap: .3rem; padding: .16rem .38rem; border: 1px solid var(--control-line); border-radius: 5px; font-size: .875rem; line-height: 1.14; font-weight: 700; background: var(--paper); }
.standings .points-cell { padding-inline-end: .85rem; text-align: end; }
.row-points { display: inline-flex; align-items: center; gap: .3rem; min-height: 44px; font: 800 1.65rem/1 var(--font-display); }
.row-points svg { color: var(--stamp-ink, var(--action)); width: 1rem; height: 1rem; }

.season-ledger { padding: 1rem; background: var(--rail); border-radius: var(--radius); }
.ledger-score { margin: .25rem 0 .7rem; }
.ledger-score strong { font-variant-numeric: tabular-nums; }
.weeks { margin: 0; padding: 0; list-style: none; }
.weeks li { display: flex; justify-content: space-between; gap: .75rem; padding: .36rem 0; border-bottom: 1px solid var(--line); }
.weeks small { color: var(--action); margin-inline-start: .3rem; }
.week-count { font-weight: 700; font-variant-numeric: tabular-nums; }
.rules { margin-block: .8rem; }
.privacy { display: flex; gap: .5rem; align-items: start; }
.privacy svg { width: 1rem; min-width: 1rem; height: 1rem; margin-top: .25rem; }
.season-ledger a { display: inline-flex; align-items: center; min-height: 44px; }
@media (max-width: 900px) {
  .season-content { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 460px) {
  .season-picker { width: 100%; }
  .standings thead .rank-col { width: 3.3rem; }
  .standings thead .points-col { width: 3.4rem; }
  .standings .points-col, .standings .points-cell { padding-inline-end: .43rem; }
  .medal-stamp { width: 2.45rem; min-height: 2.45rem; }
  .student-cell { --avatar-size: 2.2rem; --avatar-gap: .42rem; }
  .weekly-streak, .featured-patches { margin-inline-start: 0; }
  .row-points { font-size: 1.45rem; gap: .2rem; }
}
</style>
