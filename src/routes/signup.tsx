import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/ui/BrandLogo.js';
import { ValidationField } from '../components/ui/ValidationField.js';
import { useAuth } from '../context/AuthContext.js';
import { authClient } from '../lib/authClient.js';

export const Route = createFileRoute('/signup')({
  component: SignUpPage,
});

function SignUpPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [canClaimFirstAdmin, setCanClaimFirstAdmin] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/diagnostics', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { canClaimFirstAdmin?: boolean } | null) => {
        if (d?.canClaimFirstAdmin) setCanClaimFirstAdmin(true);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setErrorMsg(null);
    if (!name.trim() || !email.includes('@') || password.length < 8) {
      setErrorMsg('Nama lengkap, email valid, dan kata sandi minimal 8 karakter wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (res.error) {
        throw new Error(res.error.message || 'Pendaftaran gagal.');
      }
      if (canClaimFirstAdmin) {
        await fetch('/api/auth/claim-admin', { method: 'POST', credentials: 'include' }).catch(
          () => {}
        );
      }
      await refresh();
      await navigate({ to: '/studio' });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat akun baru.');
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
          <h1 className="text-xl font-bold tracking-tight text-[#1c1b1b]">Buat Akun Baru</h1>
          <p className="mt-1 text-xs text-[#444748]">
            Simpan context pack antar perangkat dan publikasikan preview terisolasi 24 jam.
          </p>
        </div>

        {canClaimFirstAdmin && (
          <div className="flex items-start gap-2 rounded-xl border border-[#FF4400]/30 bg-[#FF4400]/10 p-3 text-xs text-[#1c1b1b]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4400]" />
            <span>
              Belum ada akun admin di workspace ini. Akun pertama otomatis mendapat peran admin
              awal.
            </span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <ValidationField
            label="Nama Lengkap"
            constraintHint="Minimal 2 karakter"
            value={name}
            onChange={(e) => setName(e.target.value)}
            errorMessage={name.trim().length < 2 ? 'Nama wajib diisi minimal 2 karakter.' : null}
            submitted={submitted}
            autoComplete="name"
            placeholder="Yura Builder"
            required
          />

          <ValidationField
            label="Alamat Email"
            type="email"
            constraintHint="Format email aktif"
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
            autoComplete="new-password"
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
            <UserPlus className="h-4 w-4" />
            {loading ? 'Mendaftarkan akun...' : 'Daftar Akun'}
          </button>
        </form>

        <div className="border-t border-[#f0eded] pt-4 text-center text-xs text-[#444748]">
          Sudah punya akun?{' '}
          <Link to="/signin" className="font-semibold text-[#FF4400] hover:underline">
            Masuk di sini
          </Link>
        </div>
      </div>
    </main>
  );
}
