import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import TasksPage from '@/app/tasks/page';
import { TaskFormModal } from '@/components/TaskFormModal';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import * as tasksApi from '@/lib/tasks-api';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn() }),
  usePathname: () => '/tasks',
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/lib/tasks-api', () => ({
  getTasks: jest.fn(),
  createTask: jest.fn(),
  updateTask: jest.fn(),
  deleteTask: jest.fn(),
}));

jest.mock('@/lib/events-api', () => ({
  trackFrontendEvent: jest.fn().mockResolvedValue(undefined),
}));

const mockedUseAuth = jest.mocked(useAuth);
const mockedTasksApi = jest.mocked(tasksApi);

const aliceUser = {
  id: 'alice-1',
  name: 'Alice',
  email: 'alice@taskplatform.local',
  role: 'USER' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('Frontend Task Management UI', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: aliceUser,
      isLoading: false,
      authError: null,
      setUser: jest.fn(),
      refreshUser: jest.fn(),
      logout: jest.fn(),
    });
  });

  it('shows loading state, renders tasks, and supports filter/search/pagination', async () => {
    mockedTasksApi.getTasks.mockResolvedValue({
      data: [
        {
          id: 'task-1',
          title: 'Setup Prisma',
          description: 'PostgreSQL schema',
          status: 'TODO',
          priority: 'HIGH',
          createdBy: 'alice-1',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          creator: {
            id: 'alice-1',
            name: 'Alice',
            email: 'alice@taskplatform.local',
          },
          _count: { comments: 2 },
        },
      ],
      meta: { page: 1, limit: 10, total: 12, totalPages: 2 },
    });

    render(<TasksPage />);

    expect(screen.getByText('Loading tasks...')).toBeInTheDocument();
    expect(await screen.findByText('Setup Prisma')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter by status'), {
      target: { value: 'IN_PROGRESS' },
    });

    await waitFor(() => {
      expect(mockedTasksApi.getTasks).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          status: 'IN_PROGRESS',
        }),
      );
    });
    await screen.findByText('Setup Prisma');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(mockedTasksApi.getTasks).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 2,
          status: 'IN_PROGRESS',
        }),
      );
    });
    await screen.findByText('Setup Prisma');

    jest.useFakeTimers();
    fireEvent.change(screen.getByLabelText('Search tasks'), {
      target: { value: 'Prisma' },
    });
    act(() => {
      jest.advanceTimersByTime(350);
    });
    jest.useRealTimers();

    await waitFor(() => {
      expect(mockedTasksApi.getTasks).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          search: 'Prisma',
        }),
      );
    });
    await screen.findByText('Setup Prisma');
  });

  it('displays error state when fetching tasks fails', async () => {
    mockedTasksApi.getTasks.mockRejectedValue(
      new ApiError('Database unavailable', 500),
    );

    render(<TasksPage />);

    expect(
      await screen.findByText('Database unavailable'),
    ).toBeInTheDocument();
  });

  it('validates and submits TaskFormModal for create and update', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { container } = render(
      <TaskFormModal onClose={jest.fn()} onSubmit={onSubmit} />,
    );

    const form = container.querySelector('form')!;
    fireEvent.change(screen.getByLabelText('Title *'), {
      target: { value: 'ab' },
    });
    fireEvent.submit(form);

    expect(
      await screen.findByText('Title must be between 3 and 150 characters.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Title *'), {
      target: { value: 'Write Frontend Tests' },
    });
    fireEvent.change(screen.getByLabelText('Priority'), {
      target: { value: 'HIGH' },
    });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        title: 'Write Frontend Tests',
        description: null,
        status: 'TODO',
        priority: 'HIGH',
      });
    });
  });
});