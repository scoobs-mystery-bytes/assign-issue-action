import * as core from '@actions/core'
import { add, format } from 'date-fns'
import type { ActionConfig } from '../../core'
import type { CommentService, StatsService } from '../github'

export async function postAssignmentComment(
  issueNumber: number,
  username: string,
  config: Pick<
    ActionConfig,
    'assignedText' | 'assignedNewcomerText' | 'daysUntilUnassign' | 'pinLabel'
  >,
  services: {
    commentService: Pick<
      CommentService,
      'renderTemplate' | 'createCommentOnce' | 'createTemplatedComment'
    >
    statsService: Pick<StatsService, 'getContributorStats'>
  },
  marker?: string,
): Promise<void> {
  const { commentService, statsService } = services
  const { historyAvailable, ...stats } =
    await statsService.getContributorStats(username)
  const isNewcomer = historyAvailable && stats.prs_merged === 0
  const useWelcome = isNewcomer && Boolean(config.assignedNewcomerText)
  const template = useWelcome
    ? config.assignedNewcomerText
    : config.assignedText
  if (historyAvailable) {
    core.info(
      `@${username} is ${isNewcomer ? 'a newcomer' : 'a returning contributor'} with ${stats.prs_total} PRs (${stats.prs_merged} merged, ${stats.prs_merged_percentage}%). Using the ${useWelcome ? 'welcome' : 'assignment confirmation'} template.`,
    )
  } else {
    core.info(
      `Using the assignment confirmation template for @${username} because PR history is unavailable.`,
    )
  }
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
