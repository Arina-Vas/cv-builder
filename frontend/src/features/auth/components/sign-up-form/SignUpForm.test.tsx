import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mockRouter, usePathname } from '@/test/next-navigation';
import { renderWithProviders } from '@/test/render';
import { SIGN_UP } from '../../api/auth.operations';
import { AuthRoute } from '../../auth.constants';
import { AuthSync } from '../auth-sync/AuthSync';
import { SignUpForm } from './SignUpForm';

const EMAIL = 'new@example.com';
const PASSWORD = 'secret123';

const request = {
  query: SIGN_UP,
  variables: { input: { email: EMAIL, password: PASSWORD, confirmPassword: PASSWORD } },
};

async function fill(ui: ReturnType<typeof renderWithProviders>['user'], confirm = PASSWORD) {
  await ui.type(screen.getByLabelText('Email'), EMAIL);
  await ui.type(screen.getByLabelText('Password'), PASSWORD);
  await ui.type(screen.getByLabelText('Confirm Password'), confirm);
}

describe('SignUpForm', () => {
  it('renders the spec texts', () => {
    renderWithProviders(<SignUpForm />);

    expect(screen.getByRole('heading', { name: 'Sign up now' })).toBeInTheDocument();
    expect(screen.getByText('Welcome! Sign up to continue')).toBeInTheDocument();
  });

  it('keeps Create account disabled until every field is valid', async () => {
    const { user } = renderWithProviders(<SignUpForm />);
    const submit = screen.getByRole('button', { name: 'Create account' });

    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText('Email'), EMAIL);
    await user.type(screen.getByLabelText('Password'), PASSWORD);
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText('Confirm Password'), PASSWORD);
    expect(submit).toBeEnabled();
  });

  it('requires matching passwords', async () => {
    const { user } = renderWithProviders(<SignUpForm />);

    await fill(user, 'different1');
    await user.tab();

    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
  });

  it('creates the account and goes to email verification', async () => {
    const { user } = renderWithProviders(<SignUpForm />, {
      mocks: [
        {
          request,
          result: {
            data: {
              signUp: {
                __typename: 'User',
                id: '2',
                email: EMAIL,
                role: 'EMPLOYEE',
                emailVerifiedAt: null,
              },
            },
          },
        },
      ],
    });

    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await expect.poll(() => mockRouter.replace).toHaveBeenCalledWith('/verify-email?sent=1');
  });

  // AuthSync is in the root layout and must not take this tab's own sign-up for one in another tab
  it('stays on the way to email verification with AuthSync on the page', async () => {
    usePathname.mockReturnValue(AuthRoute.signUp);
    const otherTab = new BroadcastChannel('cv-builder-auth');
    const onOtherTabMessage = vi.fn();
    otherTab.onmessage = ({ data }: MessageEvent<unknown>) => onOtherTabMessage(data);

    const { user } = renderWithProviders(
      <>
        <AuthSync />
        <SignUpForm />
      </>,
      {
        mocks: [
          {
            request,
            result: {
              data: {
                signUp: {
                  __typename: 'User',
                  id: '2',
                  email: EMAIL,
                  role: 'EMPLOYEE',
                  emailVerifiedAt: null,
                },
              },
            },
          },
        ],
      },
    );

    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    // the other tabs still get the event; by then an echo would have reached AuthSync too
    await waitFor(() => expect(onOtherTabMessage).toHaveBeenCalledWith('login'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockRouter.replace.mock.calls).toEqual([['/verify-email?sent=1']]);
    otherTab.close();
  });

  it('shows the duplicate email message under the field', async () => {
    const { user } = renderWithProviders(<SignUpForm />, {
      mocks: [
        {
          request,
          result: {
            errors: [
              {
                message: 'An account with this email already exists',
                extensions: { code: 'CONFLICT', field: 'email' },
              },
            ],
          },
        },
      ],
    });

    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
        'An account with this email already exists',
      ),
    );
    expect(screen.getByLabelText('Email')).toHaveValue(EMAIL);
    expect(screen.getByLabelText('Password')).toHaveValue(PASSWORD);
    expect(screen.getByLabelText('Confirm Password')).toHaveValue(PASSWORD);
  });

  it('shows the generic message on other errors', async () => {
    const { user } = renderWithProviders(<SignUpForm />, {
      mocks: [{ request, error: new Error('Network down') }],
    });

    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText('Something went wrong. Please try again later'),
    ).toBeInTheDocument();
  });

  it('goes to Sign In with I have an account', async () => {
    const { user } = renderWithProviders(<SignUpForm />);

    await user.click(screen.getByRole('button', { name: 'I have an account' }));

    expect(mockRouter.push).toHaveBeenCalledWith('/login');
  });

  it('sends one request even if the form is submitted again while creating the account', async () => {
    const result = vi.fn(() => ({
      data: {
        signUp: {
          __typename: 'User',
          id: '2',
          email: EMAIL,
          role: 'EMPLOYEE',
          emailVerifiedAt: null,
        },
      },
    }));
    const { user } = renderWithProviders(<SignUpForm />, {
      mocks: [{ request, result, delay: 50, maxUsageCount: 2 }],
    });

    await fill(user);
    const submit = screen.getByRole('button', { name: 'Create account' });
    await user.click(submit);
    expect(submit).toHaveAttribute('aria-busy', 'true');
    fireEvent.submit(submit.closest('form')!);

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
    expect(result).toHaveBeenCalledTimes(1);
  });
});
