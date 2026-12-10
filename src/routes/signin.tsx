import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { LogIn } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/ui/BrandLogo.js';
import { ValidationField } from '../components/ui/ValidationField.js';
import { useAuth } from '../context/AuthContext.js';
import { authClient } from '../lib/authClient.js';

export const Route = createFileRoute('/signin')({
  component: SignInPage,
});

function SignInPage() {
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      void navigate({ to: '/studio' });
    }
  }, [navigate, user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setErrorMsg(null);
    if (!email.trim() || password.length < 8) {
      setErrorMsg('Email valid dan kata sandi minimal 8 karakter wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (res.error) {
        throw new Error(res.error.message || 'Email atau kata sandi salah.');
      }
      await refresh();
      await navigate({ to: '/studio' });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke akun.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen museum-grid flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6 rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-7 shadow-sm">
        <div className="flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link to="/studio" className="text-xs font-semibold text-[#FF4400] hover:underline">
            Coba Demo Tanpa Login
          </Link>
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#1c1b1b]">Masuk ke Mantra Forge</h1>
          <p className="mt-1 text-xs text-[#444748]">
            Akses Cloud Pack Library, riwayat preview 24 jam, dan endpoint MCP Streamable HTTP.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <ValidationField
            label="Alamat Email"
            type="email"
            constraintHint="Gunakan email terdaftar"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            errorMessage={!email.includes('@') ? 'Masukkan alamat email yang valid.' : null}
            submitted={submitted}
            autoComplete="email"
            placeholder="nama@domain.com"
            required
          />

          <ValidationField
            label="Kata Sandi"
            type="password"
            constraintHint="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            errorMessage={password.length < 8 ? 'Kata sandi minimal 8 karakter.' : null}
            submitted={submitted}
            autoComplete="current-password"
            placeholder="••••••••"
            minLength={8}
            required
          />

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#b91c1c]/30 bg-[#b91c1c]/10 px-3 py-2 text-xs text-[#b91c1c]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF4400] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'Memverifikasi...' : 'Masuk'}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0eded] pt-4 text-xs text-[#444748]">
          <Link to="/forgot-password" className="font-medium hover:text-[#1c1b1b] hover:underline">
            Lupa kata sandi?
          </Link>
          <span>
            Belum punya akun?{' '}
            <Link to="/signup" className="font-semibold text-[#FF4400] hover:underline">
              Daftar gratis
            </Link>
          </span>
        </div>
      </div>
    </main>
  );
}
