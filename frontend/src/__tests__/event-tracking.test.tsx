import { StrictMode } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import TasksPage from '@/app/tasks/page';
import { useAuth } from '@/context/AuthContext';
import { usePageViewTracking } from '@/hooks/usePageViewTracking';
import * as eventsApi from '@/lib/events-api';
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
const mockedEventsApi = jest.mocked(eventsApi);

function DummyPage() {
  usePageViewTracking('/dashboard');
  return <div>Dashboard</div>;
}

describe('Frontend Event Tracking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: {
        id: 'alice-1',
        name: 'Alice',
        email: 'alice@taskplatform.local',
        role: 'USER',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      isLoading: false,
      authError: null,
      setUser: jest.fn(),
      refreshUser: jest.fn(),
      logout: jest.fn(),
    });
  });

  it('prevents duplicate page.viewed events under React StrictMode and re-renders', () => {
    const { rerender } = render(
      <StrictMode>
        <DummyPage />
      </StrictMode>,
    );

    rerender(
      <StrictMode>
        <DummyPage />
      </StrictMode>,
    );

    expect(mockedEventsApi.trackFrontendEvent).toHaveBeenCalledTimes(1);
    expect(mockedEventsApi.trackFrontendEvent).toHaveBeenCalledWith(
      'page.viewed',
      { path: '/dashboard' },
    );
  });

  it('debounces task.searched and tracks task.filtered only on filter change', async () => {
    mockedTasksApi.getTasks.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    render(<TasksPage />);
    await screen.findByText('No tasks found');

    // Initial mount sends only 1 page.viewed
    expect(mockedEventsApi.trackFrontendEvent).toHaveBeenCalledTimes(1);
    expect(mockedEventsApi.trackFrontendEvent).toHaveBeenCalledWith(
      'page.viewed',
      { path: '/tasks' },
    );

    // Rapid typing triggers only one debounced task.searched
    jest.useFakeTimers();
    const searchInput = screen.getByLabelText('Search tasks');
    fireEvent.change(searchInput, { target: { value: 'J' } });
    fireEvent.change(searchInput, { target: { value: 'JW' } });
    fireEvent.change(searchInput, { target: { value: 'JWT' } });

    expect(mockedEventsApi.trackFrontendEvent).not.toHaveBeenCalledWith(
      'task.searched',
      expect.anything(),
    );

    act(() => {
      jest.advanceTimersByTime(350);
    });
    jest.useRealTimers();

    await waitFor(() => {
      expect(mockedEventsApi.trackFrontendEvent).toHaveBeenCalledWith(
        'task.searched',
        { search: 'JWT' },
      );
    });
    await screen.findByText('No tasks found');

    fireEvent.change(screen.getByLabelText('Filter by priority'), {
      target: { value: 'HIGH' },
    });

    expect(mockedEventsApi.trackFrontendEvent).toHaveBeenCalledWith(
      'task.filtered',
      expect.objectContaining({ priority: 'HIGH' }),
    );
    await screen.findByText('No tasks found');
  });
});