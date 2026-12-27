import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from '../../App.jsx';
import { request } from '../../lib/api/request.mjs';

vi.mock('../../lib/api/request.mjs', () => ({ request: vi.fn() }));

const session = {
  token: 'fixture',
  user: { id: 'applicant-one', role: 'applicant', name: 'Applicant' },
};
const apply = '/apply?campaignId=camp-2&positionId=pos-3';

beforeEach(() => {
  sessionStorage.clear();
  request.mockReset();
});
afterEach(cleanup);

test('starts email signup from Apply and restores the position after verification', async () => {
  request.mockImplementation(async (path) => {
    if (path === '/api/auth/capabilities') return { emailSignUp: true };
    if (path === '/api/auth/register/verify')
      return { ...session, returnTo: apply };
    return {};
  });
  window.history.replaceState(null, '', `#${apply}`);
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: 'Tạo tài khoản' }));
  fireEvent.change(await screen.findByLabelText('Họ và tên'), {
    target: { value: 'Applicant' },
  });
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'applicant@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture password phrase' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
  fireEvent.change(await screen.findByLabelText('Mã xác minh'), {
    target: { value: '12345678' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(window.location.hash).toBe(`#${apply}`));
  expect(request).toHaveBeenCalledWith(
    '/api/auth/register',
    expect.objectContaining({
      body: expect.objectContaining({ returnTo: apply }),
    }),
  );
});

test('exchanges Google completion once under StrictMode and refuses a privileged return', async () => {
  request.mockImplementation(async (path) =>
    path === '/api/auth/google/session'
      ? { ...session, returnTo: '/pa3/review' }
      : { notifications: [] },
  );
  window.history.replaceState(null, '', '#/auth/google/complete');
  render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  await waitFor(() => expect(window.location.hash).toBe('#/pa3/notifications'));
  expect(
    request.mock.calls.filter(([path]) => path === '/api/auth/google/session'),
  ).toHaveLength(1);
});

test('keeps password sign-in available with both signup capabilities disabled', async () => {
  request.mockResolvedValue({
    emailSignUp: false,
    googleSignIn: false,
    googleSignUp: false,
  });
  window.history.replaceState(null, '', '#/register');
  render(<App />);
  await screen.findByText('Đăng ký tài khoản hiện chưa mở.');
  expect(
    screen.queryByRole('button', { name: 'Tiếp tục với Google' }),
  ).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Về trang đăng nhập' }));
  expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeTruthy();
});

test('omits account type selector and registers directly as Applicant', async () => {
  request.mockImplementation(async (path) =>
    path === '/api/auth/capabilities'
      ? { emailSignUp: true, googleSignUp: true, executiveSignUp: true }
      : {},
  );
  window.history.replaceState(null, '', '#/register');
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Họ và tên'), {
    target: { value: 'Applicant' },
  });
  expect(screen.queryByLabelText('Loại tài khoản')).toBeNull();
  expect(screen.queryByLabelText('Mã mời Ban điều hành')).toBeNull();
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'applicant@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture password phrase' },
  });
  const googleForm = screen
    .getByRole('button', { name: 'Tiếp tục với Google' })
    .closest('form');
  expect(new FormData(googleForm).get('role')).toBe('applicant');
  expect(new FormData(googleForm).get('inviteCode')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
  await screen.findByLabelText('Mã xác minh');
  expect(request).toHaveBeenCalledWith(
    '/api/auth/register',
    expect.objectContaining({
      body: expect.objectContaining({ role: 'applicant' }),
    }),
  );
});

test('completes direct email signup immediately without verification code when emailVerify is false', async () => {
  request.mockImplementation(async (path) => {
    if (path === '/api/auth/capabilities')
      return { emailSignUp: true, emailVerify: false };
    if (path === '/api/auth/register') return { ...session, returnTo: apply };
    return {};
  });
  window.history.replaceState(null, '', `#${apply}`);
  render(<App />);
  fireEvent.click(await screen.findByRole('link', { name: 'Tạo tài khoản' }));
  fireEvent.change(await screen.findByLabelText('Họ và tên'), {
    target: { value: 'Applicant' },
  });
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'direct@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'fixture password phrase' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
  await waitFor(() => expect(window.location.hash).toBe(`#${apply}`));
  expect(screen.queryByLabelText('Mã xác minh')).toBeNull();
  expect(request).toHaveBeenCalledWith(
    '/api/auth/register',
    expect.objectContaining({
      body: expect.objectContaining({
        email: 'direct@example.test',
        role: 'applicant',
        returnTo: apply,
      }),
    }),
  );
});
