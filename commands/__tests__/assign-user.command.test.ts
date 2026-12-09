import { expect, it, mock } from 'bun:test'
import { AssignUserCommand } from '../assign-user.command'
import {
  type CommandContext,
  type CommandServices,
  CommandType,
} from '../types'

it('posts directly for an existing assignee when assignment comments are deferred', async () => {
  const assignWithLabel = mock(() => Promise.resolve())
  const createTemplatedComment = mock(() => Promise.resolve())
  const issue = {
    number: 123,
    assignee: { login: 'other' },
    assignees: [{ login: 'other' }, { login: 'contributor' }],
  }
  const context = {
    issue,
    config: {
      assignedLabel: 'Assigned',
      assignedText: 'Thanks!',
      assignmentCommentOnEvent: true,
      daysUntilUnassign: 14,
    },
  } as CommandContext
  const services = {
    issueService: { assignWithLabel },
    commentService: { createTemplatedComment },
    statsService: {
      getContributorStats: () =>
        Promise.resolve({
          historyAvailable: true,
          prs_total: 1,
          prs_merged: 1,
          prs_unmerged: 0,
          prs_merged_percentage: 100,
        }),
    },
  } as unknown as CommandServices
  const command = new AssignUserCommand({
    type: CommandType.ASSIGN_USER,
    targetUsername: 'Contributor',
  })

  const result = await command.execute(context, services)

  expect(result.success).toBe(true)
  expect(assignWithLabel).toHaveBeenCalledWith(123, 'Contributor', 'Assigned')
  expect(createTemplatedComment).toHaveBeenCalledTimes(1)
  expect(createTemplatedComment).toHaveBeenCalledWith(
    123,
    'Thanks!',
    expect.objectContaining({ handle: 'Contributor' }),
  )
})
