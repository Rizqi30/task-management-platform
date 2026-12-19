import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { TaskCommentsSection } from '@/components/TaskCommentsSection';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import * as commentApi from '@/lib/comment-api';

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/lib/comment-api', () => ({
  getTaskComments: jest.fn(),
  createTaskComment: jest.fn(),
  updateTaskComment: jest.fn(),
  deleteTaskComment: jest.fn(),
}));

const mockedUseAuth = jest.mocked(useAuth);
const mockedCommentApi = jest.mocked(commentApi);

const adminUser = {
  id: 'admin-1',
  name: 'Platform Admin',
  email: 'admin@taskplatform.local',
  role: 'ADMIN' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('Frontend Comment Management UI', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: adminUser,
      isLoading: false,
      authError: null,
      setUser: jest.fn(),
      refreshUser: jest.fn(),
      logout: jest.fn(),
    });
  });

  it('lists comments and supports search, author filtering, sorting, and pagination', async () => {
    mockedCommentApi.getTaskComments.mockResolvedValue({
      data: [
        {
          id: 'c-1',
          taskId: 'task-1',
          userId: 'alice-1',
          content: 'Schema verified',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          user: { id: 'alice-1', name: 'Alice Pratama', role: 'USER' },
        },
      ],
      meta: { page: 1, limit: 5, total: 8, totalPages: 2 },
    });

    render(
      <TaskCommentsSection
        taskId="task-1"
        taskCreator={{ id: 'alice-1', name: 'Alice Pratama' }}
      />,
    );

    expect(await screen.findByText('Schema verified')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(mockedCommentApi.getTaskComments).toHaveBeenLastCalledWith(
        'task-1',
        expect.objectContaining({ page: 2 }),
      );
    });

    fireEvent.change(screen.getByLabelText('Filter comments by author'), {
      target: { value: 'alice-1' },
    });
    await waitFor(() => {
      expect(mockedCommentApi.getTaskComments).toHaveBeenLastCalledWith(
        'task-1',
        expect.objectContaining({ page: 1, userId: 'alice-1' }),
      );
    });

    fireEvent.change(screen.getByLabelText('Sort comments'), {
      target: { value: 'createdAt:asc' },
    });
    await waitFor(() => {
      expect(mockedCommentApi.getTaskComments).toHaveBeenLastCalledWith(
        'task-1',
        expect.objectContaining({
          page: 1,
          sortBy: 'createdAt',
          sortOrder: 'asc',
        }),
      );
    });

    jest.useFakeTimers();
    fireEvent.change(screen.getByLabelText('Search comments'), {
      target: { value: 'verified' },
    });
    act(() => {
      jest.advanceTimersByTime(350);
    });
    jest.useRealTimers();

    await waitFor(() => {
      expect(mockedCommentApi.getTaskComments).toHaveBeenLastCalledWith(
        'task-1',
        expect.objectContaining({
          page: 1,
          search: 'verified',
        }),
      );
    });
  });

  it('validates empty comment, creates comment, and handles fetch error', async () => {
    mockedCommentApi.getTaskComments
      .mockResolvedValueOnce({
        data: [],
        meta: { page: 1, limit: 5, total: 0, totalPages: 0 },
      })
      .mockRejectedValueOnce(new ApiError('Forbidden task comments', 403));

    mockedCommentApi.createTaskComment.mockResolvedValue({
      comment: {
        id: 'c-2',
        taskId: 'task-1',
        userId: 'admin-1',
        content: 'New review note',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        user: { id: 'admin-1', name: 'Platform Admin', role: 'ADMIN' },
      },
    });

    const { container } = render(
      <TaskCommentsSection
        taskId="task-1"
        taskCreator={{ id: 'alice-1', name: 'Alice Pratama' }}
      />,
    );

    expect(await screen.findByText('No comments yet')).toBeInTheDocument();

    const form = container.querySelector('form')!;
    fireEvent.submit(form);
    expect(
      await screen.findByText('Comment content cannot be empty.'),
    ).toBeInTheDocument();
    expect(mockedCommentApi.createTaskComment).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Add a comment'), {
      target: { value: 'New review note' },
    });
    fireEvent.submit(form);

    expect(
      await screen.findByText('Comment posted successfully.'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Forbidden task comments'),
    ).toBeInTheDocument();
  });

  it('allows authorized user to edit and delete a comment', async () => {
    const initialComment = {
      id: 'c-10',
      taskId: 'task-1',
      userId: 'admin-1',
      content: 'Original comment',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      user: { id: 'admin-1', name: 'Platform Admin', role: 'ADMIN' as const },
    };

    mockedCommentApi.getTaskComments
      .mockResolvedValueOnce({
        data: [initialComment],
        meta: { page: 1, limit: 5, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: [{ ...initialComment, content: 'Updated comment' }],
        meta: { page: 1, limit: 5, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: [],
        meta: { page: 1, limit: 5, total: 0, totalPages: 0 },
      });

    mockedCommentApi.updateTaskComment.mockResolvedValue({
      comment: { ...initialComment, content: 'Updated comment' },
    });
    mockedCommentApi.deleteTaskComment.mockResolvedValue({
      message: 'Comment deleted successfully',
    });

    render(
      <TaskCommentsSection
        taskId="task-1"
        taskCreator={{ id: 'alice-1', name: 'Alice Pratama' }}
      />,
    );

    expect(await screen.findByText('Original comment')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Edit comment content'), {
      target: { value: 'Updated comment' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(mockedCommentApi.updateTaskComment).toHaveBeenCalledWith('c-10', {
        content: 'Updated comment',
      });
    });
    expect(await screen.findByText('Updated comment')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(mockedCommentApi.deleteTaskComment).toHaveBeenCalledWith('c-10');
    });
    expect(await screen.findByText('No comments yet')).toBeInTheDocument();
  });
});