import { describe, expect, it, mock } from 'bun:test'
import type { ContributorStats } from '../../github/stats-service'
import { postAssignmentComment } from '../assignment-comment'

describe('postAssignmentComment', () => {
  const stats: ContributorStats = {
    historyAvailable: true,
    prs_total: 2,
    prs_merged: 0,
    prs_unmerged: 2,
    prs_merged_percentage: 0,
  }

  for (const { name, welcome, historyAvailable } of [
    {
      name: 'the welcome template is empty for a newcomer',
      welcome: '',
      historyAvailable: true,
    },
    {
      name: 'the contributor history is unavailable',
      welcome: 'Welcome @{{handle}}!',
      historyAvailable: false,
    },
  ]) {
    it(`uses the assignment confirmation when ${name}`, async () => {
      const createTemplatedComment = mock(() => Promise.resolve())
      const getContributorStats = mock(() =>
        Promise.resolve({ ...stats, historyAvailable }),
      )

      await postAssignmentComment(
        42,
        'contributor',
        {
          assignedText: 'Assigned to @{{handle}}',
          assignedNewcomerText: welcome,
          daysUntilUnassign: 14,
          pinLabel: 'pinned',
        },
        {
          commentService: {
            createTemplatedComment,
            renderTemplate: mock(() => ''),
            createCommentOnce: mock(() => Promise.resolve()),
          },
          statsService: { getContributorStats },
        },
      )

      expect(getContributorStats).toHaveBeenCalledTimes(1)
      expect(getContributorStats).toHaveBeenCalledWith('contributor')
      expect(createTemplatedComment).toHaveBeenCalledWith(
        42,
        'Assigned to @{{handle}}',
        expect.objectContaining({ handle: 'contributor', prs_merged: 0 }),
      )
    })
  }
})
