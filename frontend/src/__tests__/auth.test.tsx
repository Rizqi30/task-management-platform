import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoginPage from '@/app/login/page';
import RegisterPage from '@/app/register/page';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AuthProvider } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import * as authApi from '@/lib/auth-api';

const mockReplace = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

jest.mock('@/lib/auth-api', () => ({
  getMeRequest: jest.fn(),
  loginRequest: jest.fn(),
  registerRequest: jest.fn(),
  logoutRequest: jest.fn(),
}));

const mockedAuthApi = jest.mocked(authApi);

describe('Frontend Authentication', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('redirects unauthenticated users from ProtectedRoute to /login', async () => {
    mockedAuthApi.getMeRequest.mockRejectedValue(
      new ApiError('Unauthorized', 401),
    );

    render(
      <AuthProvider>
        <ProtectedRoute>
          <div>Secret Dashboard</div>
        </ProtectedRoute>
      </AuthProvider>,
    );

    expect(screen.getByText(/Verifying session/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login');
    });
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
  });

  it('renders protected content when /auth/me returns authenticated user', async () => {
    mockedAuthApi.getMeRequest.mockResolvedValue({
      user: {
        id: 'u-1',
        name: 'Alice',
        email: 'alice@taskplatform.local',
        role: 'USER',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });

    render(
      <AuthProvider>
        <ProtectedRoute>
          <div>Secret Dashboard</div>
        </ProtectedRoute>
      </AuthProvider>,
    );

    expect(await screen.findByText('Secret Dashboard')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('validates login form and displays API error on invalid credentials', async () => {
    mockedAuthApi.getMeRequest.mockRejectedValue(
      new ApiError('Unauthorized', 401),
    );
    mockedAuthApi.loginRequest.mockRejectedValue(
      new ApiError('Invalid email or password', 401),
    );

    const { container } = render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    const form = container.querySelector('form')!;
    fireEvent.submit(form);

    expect(
      await screen.findByText('Email and password are required.'),
    ).toBeInTheDocument();
    expect(mockedAuthApi.loginRequest).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'alice@taskplatform.local' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrong-pass' },
    });
    fireEvent.submit(form);

    expect(
      await screen.findByText('Invalid email or password'),
    ).toBeInTheDocument();
  });

  it('validates register password length and submits valid registration', async () => {
    mockedAuthApi.getMeRequest.mockRejectedValue(
      new ApiError('Unauthorized', 401),
    );
    const createdUser = {
      id: 'u-2',
      name: 'Jane Doe',
      email: 'jane@taskplatform.local',
      role: 'USER' as const,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    mockedAuthApi.registerRequest.mockResolvedValue({ user: createdUser });
    mockedAuthApi.loginRequest.mockResolvedValue({ user: createdUser });

    const { container } = render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>,
    );

    const form = container.querySelector('form')!;
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Jane Doe' },
    });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'jane@taskplatform.local' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'short' },
    });
    fireEvent.submit(form);

    expect(
      await screen.findByText('Password must be at least 8 characters.'),
    ).toBeInTheDocument();
    expect(mockedAuthApi.registerRequest).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Password123!' },
    });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockedAuthApi.registerRequest).toHaveBeenCalledWith({
        name: 'Jane Doe',
        email: 'jane@taskplatform.local',
        password: 'Password123!',
      });
      expect(mockReplace).toHaveBeenCalledWith('/dashboard');
    });
  });
});