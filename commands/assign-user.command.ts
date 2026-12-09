import * as core from '@actions/core'
import { postAssignmentComment } from '../services/assignment/assignment-comment'
import type {
  Command,
  CommandContext,
  CommandResult,
  CommandServices,
  ParsedCommand,
} from './types'

export class AssignUserCommand implements Command {
  constructor(private readonly parsedCommand: ParsedCommand) {}

  async execute(
    context: CommandContext,
    services: CommandServices,
  ): Promise<CommandResult> {
    const { issue, config } = context
    const { issueService } = services

    const targetUsername = this.parsedCommand.targetUsername?.trim()

    core.info(`Starting issue assignment to user`)

    if (!targetUsername) {
      core.info(`No valid user handle found after /assign command`)
      core.setOutput('assigned', 'no')
      return { success: false, message: 'No target username provided' }
    }

    core.info(`🤖 Assigning @${targetUsername} to issue #${issue?.number}`)

    const issueNumber = Number(issue?.number)
    await issueService.assignWithLabel(
      issueNumber,
      targetUsername,
      config.assignedLabel,
    )

    const targetLogin = targetUsername.toLowerCase()
    const alreadyAssigned =
      issue?.assignees?.some(
        ({ login }: { login: string }): boolean =>
          login.toLowerCase() === targetLogin,
      ) || issue?.assignee?.login.toLowerCase() === targetLogin
    if (!config.assignmentCommentOnEvent || alreadyAssigned) {
      await postAssignmentComment(issueNumber, targetUsername, config, services)
    }

    core.info(`🤖 Issue #${issue?.number} assigned!`)
    core.setOutput('assigned', 'yes')

    return {
      success: true,
      message: `Assigned @${targetUsername} to issue #${issue?.number}`,
    }
  }
}
