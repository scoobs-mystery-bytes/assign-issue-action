import { add, format } from 'date-fns'
import type { ActionConfig } from '../../core'
import type { CommentService, StatsService } from '../github'
import type { NewcomerChecker } from './newcomer-checker'

export async function postAssignmentComment(
  issueNumber: number,
  username: string,
  config: ActionConfig,
  services: {
    commentService: CommentService
    newcomerChecker: NewcomerChecker
    statsService: StatsService
  },
  marker?: string,
): Promise<void> {
  const { commentService, newcomerChecker, statsService } = services
  const [isNewcomer, stats] = await Promise.all([
    newcomerChecker.isNewcomer(username),
    statsService.getContributorStats(username),
  ])
  const template = isNewcomer
    ? config.assignedNewcomerText || config.assignedText
    : config.assignedText
  const data = {
    total_days: config.daysUntilUnassign,
    unassigned_date: format(
      add(new Date(), { days: config.daysUntilUnassign }),
      'dd LLLL y',
    ),
    handle: username,
    pin_label: config.pinLabel,
    ...stats,
  }

  if (marker) {
    const body = commentService.renderTemplate(template, data)
    await commentService.createCommentOnce(issueNumber, body, marker)
  } else {
    await commentService.createTemplatedComment(issueNumber, template, data)
  }
}
