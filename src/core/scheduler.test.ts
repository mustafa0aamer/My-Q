import { describe, expect, it } from 'vitest'
import {
  applyItemUpdate,
  createQueueItem,
  scheduleItems,
  UNTRACKED_FILTER_KEY,
} from './scheduler'

const HOUR = 3_600_000
const NOW = 1_700_000_000_000

describe('My-Q Core OR & Data-Structure Scheduler', () => {
  it('supports zero-friction push with only a title and assigns safe-tail defaults', () => {
    const rawIdea = createQueueItem({ title: '  فكرة بحث جديدة في OR  ' }, NOW, 'id-1')
    expect(rawIdea.title).toBe('فكرة بحث جديدة في OR')
    expect(rawIdea.importance).toBeNull()
    expect(rawIdea.effortHours).toBeNull()
    expect(rawIdea.deadline).toBeNull()
    expect(rawIdea.status).toBe('active')

    const [scheduled] = scheduleItems([rawIdea], { mode: 'atc', nowMs: NOW })
    expect(scheduled.metrics.effectiveWeight).toBe(1)
    expect(scheduled.metrics.effectiveEffortHours).toBe(1)
    expect(scheduled.metrics.score).toBeCloseTo(1.0, 5)
    expect(scheduled.metrics.hasExplicitParams).toBe(false)
  })

  it('orders Stack (LIFO) strictly newest-first and Queue (FIFO) strictly oldest-first', () => {
    const first = createQueueItem({ title: 'First' }, NOW - 3 * HOUR, 'a')
    const second = createQueueItem({ title: 'Second' }, NOW - 2 * HOUR, 'b')
    const third = createQueueItem({ title: 'Third' }, NOW - 1 * HOUR, 'c')

    const stackOrder = scheduleItems([first, third, second], {
      mode: 'stack',
      nowMs: NOW,
    }).map((s) => s.item.id)
    expect(stackOrder).toEqual(['c', 'b', 'a'])

    const queueOrder = scheduleItems([first, third, second], {
      mode: 'queue',
      nowMs: NOW,
    }).map((s) => s.item.id)
    expect(queueOrder).toEqual(['a', 'b', 'c'])
  })

  it('preserves strict deadline monotonicity in Balanced ATC (adding a deadline never lowers score)', () => {
    const noDeadline = createQueueItem(
      { title: 'Open Project', importance: 3, effortHours: 2 },
      NOW,
      'open',
    )
    const farDeadline = createQueueItem(
      {
        title: 'Far Deadline Project',
        importance: 3,
        effortHours: 2,
        deadline: NOW + 30 * 24 * HOUR,
      },
      NOW,
      'far',
    )
    const nearDeadline = createQueueItem(
      {
        title: 'Near Deadline Project',
        importance: 3,
        effortHours: 2,
        deadline: NOW + 12 * HOUR,
      },
      NOW,
      'near',
    )
    const overdue = createQueueItem(
      {
        title: 'Overdue Assignment',
        importance: 3,
        effortHours: 2,
        deadline: NOW - 4 * HOUR,
      },
      NOW,
      'overdue',
    )

    const ranked = scheduleItems(
      [noDeadline, farDeadline, nearDeadline, overdue],
      { mode: 'atc', nowMs: NOW },
    )

    expect(ranked.map((r) => r.item.id)).toEqual([
      'overdue',
      'near',
      'far',
      'open',
    ])
    expect(ranked[0].metrics.score).toBeGreaterThan(ranked[1].metrics.score)
    expect(ranked[1].metrics.score).toBeGreaterThan(ranked[2].metrics.score)
    expect(ranked[2].metrics.score).toBeGreaterThan(ranked[3].metrics.score)
  })

  it('keeps raw unparameterized ideas peacefully in the safe tail below parameterized work in ATC', () => {
    const rawOldIdea = createQueueItem(
      { title: 'فكرة قديمة مخزنة' },
      NOW - 60 * 24 * HOUR,
      'old-idea',
    )
    const importantTask = createQueueItem(
      { title: 'مراجعة شابتر Simplex', importance: 3, effortHours: 1.5 },
      NOW - 1 * HOUR,
      'important-task',
    )
    const assignment = createQueueItem(
      {
        title: 'تسليم أسايمنت',
        importance: 2,
        effortHours: 2,
        deadline: NOW + 10 * HOUR,
      },
      NOW,
      'assignment',
    )

    const ranked = scheduleItems([rawOldIdea, importantTask, assignment], {
      mode: 'atc',
      nowMs: NOW,
    })

    expect(ranked[ranked.length - 1].item.id).toBe('old-idea')
  })

  it('surfaces large exams ahead of small tomorrow quizzes in MST when exam slack is tighter', () => {
    const quickQuizTomorrow = createQueueItem(
      {
        title: 'Quick Quiz Tomorrow',
        effortHours: 0.5,
        deadline: NOW + 24 * HOUR, // slack = 23.5h
      },
      NOW,
      'quiz',
    )
    const heavyExamInTwoDays = createQueueItem(
      {
        title: 'Heavy OR Midterm',
        effortHours: 30,
        deadline: NOW + 48 * HOUR, // slack = 18.0h (tighter!)
      },
      NOW,
      'exam',
    )
    const openIdea = createQueueItem({ title: 'No deadline idea' }, NOW, 'idea')

    const ranked = scheduleItems(
      [openIdea, quickQuizTomorrow, heavyExamInTwoDays],
      { mode: 'mst', nowMs: NOW },
    )

    expect(ranked.map((r) => r.item.id)).toEqual(['exam', 'quiz', 'idea'])
  })

  it('ranks Quick Wins (WSPT) by Smith’s Rule value density w_i / p_i', () => {
    const longProject = createQueueItem(
      { title: 'Long Project', importance: 5, effortHours: 10 }, // 0.5
      NOW,
      'long',
    )
    const quickHighImpact = createQueueItem(
      { title: '15m High Impact Fix', importance: 4, effortHours: 0.25 }, // 16.0
      NOW,
      'quick',
    )
    const mediumTask = createQueueItem(
      { title: 'Medium Task', importance: 3, effortHours: 1 }, // 3.0
      NOW,
      'medium',
    )

    const ranked = scheduleItems([longProject, quickHighImpact, mediumTask], {
      mode: 'wspt',
      nowMs: NOW,
    })

    expect(ranked.map((r) => r.item.id)).toEqual(['quick', 'medium', 'long'])
  })

  it('filters by life track, untracked items, search query, and active status', () => {
    const a = createQueueItem(
      { title: 'مذاكرة Integer Programming', track: 'دراسة' },
      NOW,
      'a',
    )
    const b = createQueueItem(
      { title: 'Deploy Cloudflare domain', track: 'شغل' },
      NOW,
      'b',
    )
    const c = createQueueItem({ title: 'فكرة عامة سريعة' }, NOW, 'c')
    const popped = {
      ...createQueueItem({ title: 'Done item', track: 'دراسة' }, NOW, 'd'),
      status: 'completed' as const,
    }

    expect(
      scheduleItems([a, b, c, popped], {
        mode: 'stack',
        trackFilter: 'دراسة',
      }).map((x) => x.item.id),
    ).toEqual(['a'])

    expect(
      scheduleItems([a, b, c, popped], {
        mode: 'stack',
        trackFilter: UNTRACKED_FILTER_KEY,
      }).map((x) => x.item.id),
    ).toEqual(['c'])

    expect(
      scheduleItems([a, b, c], {
        mode: 'stack',
        searchQuery: 'cloudflare',
      }).map((x) => x.item.id),
    ).toEqual(['b'])

    const updated = applyItemUpdate(c, { importance: 5, track: 'أفكار' }, NOW + 100)
    expect(updated.importance).toBe(5)
    expect(updated.track).toBe('أفكار')
    expect(updated.tracks).toEqual(['أفكار'])
  })

  it('supports multiple life tracks (tags) per task with comma splitting and multi-track filtering', () => {
    const multi = createQueueItem(
      {
        title: 'مشروع مشترك بين الكلية والشغل',
        tracks: ['دراسة', 'بحث علمي، مشاريع, دراسة'],
      },
      NOW,
      'multi-1',
    )

    expect(multi.tracks).toEqual(['دراسة', 'بحث علمي', 'مشاريع'])
    expect(multi.track).toBe('دراسة')

    // Appears under every track it belongs to
    expect(
      scheduleItems([multi], { mode: 'stack', trackFilter: 'دراسة' }).map(
        (x) => x.item.id,
      ),
    ).toEqual(['multi-1'])
    expect(
      scheduleItems([multi], { mode: 'stack', trackFilter: 'بحث علمي' }).map(
        (x) => x.item.id,
      ),
    ).toEqual(['multi-1'])
    expect(
      scheduleItems([multi], { mode: 'stack', trackFilter: 'مشاريع' }).map(
        (x) => x.item.id,
      ),
    ).toEqual(['multi-1'])
    expect(
      scheduleItems([multi], { mode: 'stack', trackFilter: 'غير موجود' }),
    ).toHaveLength(0)
  })
})
