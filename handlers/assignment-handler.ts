import { context } from '@actions/github'
import { createOctokitClient, getConfig } from '../core'
import { NewcomerChecker } from '../services/assignment'
import { postAssignmentComment } from '../services/assignment/assignment-comment'
import { CommentService, IssueService, StatsService } from '../services/github'

export async function handleAssignment(): Promise<void> {
  const { action, assignee, issue } = context.payload
  if (action !== 'assigned' || !issue || !assignee?.login) return
  if (issue.pull_request || assignee.type === 'Bot') return

  const config = getConfig()
  const octokit = createOctokitClient(config.githubToken)
  const repo = context.repo
  await postAssignmentComment(
    issue.number,
    assignee.login,
    config,
    {
      commentService: new CommentService(octokit, repo),
      newcomerChecker: new NewcomerChecker(new IssueService(octokit, repo)),
      statsService: new StatsService(octokit, repo),
    },
    `<!-- assignment-comment:${context.runId} -->`,
  )
}
