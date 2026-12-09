import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { CommentService } from '../comment-service'
import type { RepoContext } from '../issue-service'

const mockRequest = mock(() => Promise.resolve({ data: {} }))
const mockAuth = mock(() => Promise.resolve({ tokenType: 'oauth' }))

const mockOctokit = {
  auth: mockAuth,
  request: mockRequest,
} as any

const repoContext: RepoContext = {
  owner: 'test-owner',
  repo: 'test-repo',
}

describe('CommentService', () => {
  let service: CommentService

  beforeEach(() => {
    mockAuth.mockClear()
    mockAuth.mockResolvedValue({ tokenType: 'oauth' })
    mockRequest.mockClear()
    mockRequest.mockResolvedValue({ data: {} })
    service = new CommentService(mockOctokit, repoContext)
  })

  describe('createComment', () => {
    it('should call the correct API endpoint', async () => {
      await service.createComment(123, 'Hello world')

      expect(mockRequest).toHaveBeenCalledWith(
        'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
        expect.objectContaining({
          owner: 'test-owner',
          repo: 'test-repo',
          issue_number: 123,
          body: 'Hello world',
        }),
      )
    })
  })

  it('skips an existing bot receipt found on a later page', async () => {
    mockRequest.mockResolvedValueOnce({
      data: Array.from({ length: 100 }, () => ({ body: 'Other' })),
    })
    mockRequest.mockResolvedValueOnce({
      data: [{ body: '<!-- receipt:123 -->', user: { type: 'Bot' } }],
    })
    await service.createCommentOnce(123, 'Received', '<!-- receipt:123 -->')
    expect(mockAuth).not.toHaveBeenCalled()
    expect(mockRequest).toHaveBeenCalledTimes(2)
    expect(
      mockRequest.mock.calls.every((call: unknown[]) =>
        String(call[0]).startsWith('GET '),
      ),
    ).toBe(true)
  })

  it('skips an existing comment posted by the personal token owner', async () => {
    const marker = '<!-- assignment-comment:123 -->'
    mockRequest.mockResolvedValueOnce({
      data: [
        {
          body: `Previous confirmation\n\n${marker}`,
          user: { id: 42, type: 'User' },
        },
      ],
    })
    mockRequest.mockResolvedValueOnce({ data: { id: 42 } })

    await service.createCommentOnce(123, 'Assigned', marker)

    expect(mockRequest).toHaveBeenCalledTimes(2)
    expect(mockRequest).toHaveBeenLastCalledWith('GET /user', expect.anything())
  })

  it('continues past another user’s matching marker', async () => {
    const marker = '<!-- assignment-comment:123 -->'
    mockRequest.mockResolvedValueOnce({
      data: [{ body: marker, user: { id: 101, type: 'User' } }],
    })
    mockRequest.mockResolvedValueOnce({ data: { id: 42 } })

    await service.createCommentOnce(123, 'Assigned', marker)

    expect(mockRequest).toHaveBeenCalledWith(
      'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
      expect.objectContaining({ body: `Assigned\n\n${marker}` }),
    )
  })

  it('skips the user endpoint for an installation token', async () => {
    const marker = '<!-- assignment-comment:123 -->'
    mockAuth.mockResolvedValueOnce({ tokenType: 'installation' })
    mockRequest.mockResolvedValueOnce({
      data: [{ body: marker, user: { id: 101, type: 'User' } }],
    })

    await service.createCommentOnce(123, 'Assigned', marker)

    expect(mockRequest).not.toHaveBeenCalledWith('GET /user', expect.anything())
    expect(mockRequest).toHaveBeenCalledWith(
      'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
      expect.objectContaining({ body: `Assigned\n\n${marker}` }),
    )
  })

  describe('createTemplatedComment', () => {
    it('should render template and post comment', async () => {
      await service.createTemplatedComment(
        123,
        'Hello {{name}}! You have {{count}} issues.',
        { name: 'John', count: 5 },
      )

      expect(mockRequest).toHaveBeenCalledWith(
        'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
        expect.objectContaining({
          body: 'Hello John! You have 5 issues.',
        }),
      )
    })

    it('should handle nested template variables', async () => {
      await service.createTemplatedComment(
        123,
        'Assigned to @{{handle}} for {{total_days}} days',
        { handle: 'testuser', total_days: 14 },
      )

      expect(mockRequest).toHaveBeenCalledWith(
        'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
        expect.objectContaining({
          body: 'Assigned to @testuser for 14 days',
        }),
      )
    })
  })

  describe('renderTemplate', () => {
    it('should render template without posting', () => {
      const result = service.renderTemplate('Hello {{name}}!', {
        name: 'World',
      })

      expect(result).toBe('Hello World!')
      expect(mockRequest).not.toHaveBeenCalled()
    })

    it('should handle empty data', () => {
      const result = service.renderTemplate('Static text', {})

      expect(result).toBe('Static text')
    })
  })
})
