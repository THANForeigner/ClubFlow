import React from 'react';
import {
  BrandMark,
  Button,
  ButtonLink,
  Card,
} from '../../components/Shared.jsx';
import { request } from '../../lib/api/request.mjs';
import {
  ActionMessage,
  Input,
  useAction,
  useResource,
} from './shared.jsx';

export function authHref(route, returnTo) {
  return `#/${route}${returnTo ? `?${new URLSearchParams({ returnTo })}` : ''}`;
}

export function GoogleButton({ returnTo, className = '' }) {
  return (
    <form
      action="/api/auth/google/start"
      method="post"
      className={className ? 'w-full' : undefined}
    >
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="role" value="applicant" />
      <Button type="submit" variant="secondary" className={className}>
        Tiếp tục với Google
      </Button>
    </form>
  );
}

export function SignUpOptions({ returnTo }) {
  const { data } = useResource('/api/auth/capabilities');
  const canRegister = Boolean(data?.emailSignUp || data?.googleSignUp);
  const canGoogle = Boolean(data?.googleSignIn);
  if (!canRegister && !canGoogle) return null;
  return (
    <div
      className={`grid gap-2.5 ${canRegister && canGoogle ? 'sm:grid-cols-2' : 'grid-cols-1'}`}
    >
      {canRegister && (
        <ButtonLink
          variant="secondary"
          href={authHref('register', returnTo)}
          className="w-full"
        >
          Tạo tài khoản
        </ButtonLink>
      )}
      {canGoogle && <GoogleButton returnTo={returnTo} className="w-full" />}
    </div>
  );
}

export default function Registration({ returnTo, onSignIn }) {
  const capabilities = useResource('/api/auth/capabilities');
  const [verifying, setVerifying] = React.useState(false);
  const action = useAction();
  const fields = action.error?.fields;
  const signIn = authHref('signin', returnTo);

  function register(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    action.run(async () => {
      const result = await request('/api/auth/register', {
        method: 'POST',
        body: { ...body, returnTo, role: 'applicant' },
      });
      if (result?.token && result?.user) {
        onSignIn(result);
        return;
      }
      setVerifying(true);
    });
  }

  function verify(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    action.run(async () => {
      onSignIn(
        await request('/api/auth/register/verify', { method: 'POST', body }),
      );
    });
  }

  function resend() {
    action.run(
      () => request('/api/auth/register/resend', { method: 'POST', body: {} }),
      'Nếu địa chỉ có thể đăng ký, mã mới đã được gửi.',
    );
  }

  return (
    <div className="mx-auto max-w-md pt-2">
      <Card>
        <div className="border-b border-slate-200/80 bg-slate-50/55 px-6 py-5">
          <div className="flex items-center gap-3">
            <BrandMark className="h-10 w-10 rounded-xl" />
            <div>
              <p className="font-display text-base font-extrabold text-slate-900">
                Đăng ký tài khoản ClubFlow
              </p>
              <p className="text-sm text-slate-500">
                Tạo tài khoản mới để tham gia ứng tuyển
              </p>
            </div>
          </div>
        </div>
        <div className="space-y-4 p-6">
        {capabilities.loading && (
          <p role="status">Đang kiểm tra phương thức đăng ký…</p>
        )}
        {capabilities.error && (
          <div className="space-y-2">
            <p role="alert">Chưa kiểm tra được phương thức đăng ký.</p>
            <Button onClick={capabilities.retry}>Thử lại</Button>
          </div>
        )}
        {capabilities.data?.emailSignUp &&
          (verifying ? (
            <form className="space-y-4" onSubmit={verify}>
              <p role="status">
                Kiểm tra email để lấy mã hoặc đăng nhập nếu bạn đã có tài khoản.
              </p>
              <Input
                id="register-code"
                name="code"
                label="Mã xác minh"
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{8}"
                maxLength={8}
                error={fields?.code}
                required
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={action.busy}>
                  Xác nhận
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={resend}
                  disabled={action.busy}
                >
                  Gửi lại mã
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setVerifying(false)}
                  disabled={action.busy}
                >
                  Bắt đầu lại
                </Button>
              </div>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={register}>
              <Input
                id="register-name"
                name="name"
                label="Họ và tên"
                autoComplete="name"
                maxLength={120}
                error={fields?.name}
                required
              />
              <Input
                id="register-email"
                name="email"
                label="Email"
                type="email"
                autoComplete="email"
                maxLength={254}
                error={fields?.email}
                required
              />
              <div className="space-y-1.5">
                <Input
                  id="register-password"
                  name="password"
                  label="Mật khẩu"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Tối thiểu 15 ký tự"
                  minLength={15}
                  maxLength={72}
                  error={fields?.password}
                  required
                />
                <p className="text-xs text-slate-500">
                  Mật khẩu cần tối thiểu 15 ký tự để đảm bảo an toàn tài khoản.
                </p>
              </div>
              <Button type="submit" className="w-full" disabled={action.busy}>
                {capabilities.data?.emailVerify === false
                  ? 'Tạo tài khoản'
                  : 'Gửi mã xác minh'}
              </Button>
            </form>
          ))}
        <ActionMessage action={action} />
        {!verifying && capabilities.data?.googleSignUp && (
          <>
            {capabilities.data?.emailSignUp && (
              <div
                aria-hidden="true"
                className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                <span className="h-px flex-1 bg-slate-200" />
                <span>hoặc</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            )}
            <GoogleButton returnTo={returnTo} className="w-full" />
          </>
        )}
        {capabilities.data &&
          !capabilities.data.emailSignUp &&
          !capabilities.data.googleSignUp && (
            <p>Đăng ký tài khoản hiện chưa mở.</p>
          )}
        <ButtonLink variant="secondary" href={signIn} className="w-full">
          Về trang đăng nhập
        </ButtonLink>
      </div>
      </Card>
    </div>
  );
}

export function GoogleCompletion({ onSignIn }) {
  const exchange = React.useRef(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    exchange.current ??= request('/api/auth/google/session', {
      method: 'POST',
      body: {},
    });
    let active = true;
    exchange.current.then(
      (data) => {
        if (active) onSignIn(data);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [onSignIn]);
  return failed ? (
    <div className="university-card mx-auto max-w-md space-y-4 p-6">
      <p role="alert" className="font-semibold text-red-700">
        Phiên xác thực Google đã hết hạn hoặc chưa hoàn tất.
      </p>
      <ButtonLink href="#/signin">Đăng nhập lại</ButtonLink>
    </div>
  ) : (
    <div className="university-card mx-auto max-w-md p-6">
      <p role="status" className="font-semibold text-slate-600">
        Đang hoàn tất đăng nhập…
      </p>
    </div>
  );
}
