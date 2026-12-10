import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/ui/BrandLogo.js';
import { ValidationField } from '../components/ui/ValidationField.js';

export const Route = createFileRoute('/reset-password')({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === 'string' ? search.token : '',
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setErrorMsg(null);
    if (!token) {
      setErrorMsg('Token reset tidak ditemukan pada URL.');
      return;
    }
    if (newPassword.length < 8 || newPassword !== confirmPassword) {
      setErrorMsg('Kata sandi baru minimal 8 karakter dan harus cocok.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(d.message || d.error || `HTTP ${res.status}`);
      }
      setDoneMsg('Kata sandi berhasil diperbarui. Mengalihkan ke halaman masuk...');
      setTimeout(() => {
        void navigate({ to: '/signin' });
      }, 1500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen museum-grid flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6 rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-7 shadow-sm">
        <Link to="/">
          <BrandLogo />
        </Link>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#1c1b1b]">Atur Ulang Kata Sandi</h1>
          <p className="mt-1 text-xs text-[#444748]">
            Buat kata sandi baru minimal 8 karakter untuk akun Anda.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <ValidationField
            label="Kata Sandi Baru"
            type="password"
            constraintHint="Minimal 8 karakter"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            errorMessage={newPassword.length < 8 ? 'Minimal 8 karakter.' : null}
            submitted={submitted}
            minLength={8}
            required
          />

          <ValidationField
            label="Konfirmasi Kata Sandi"
            type="password"
            constraintHint="Harus sama dengan kata sandi baru"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            errorMessage={
              confirmPassword !== newPassword ? 'Konfirmasi kata sandi belum cocok.' : null
            }
            submitted={submitted}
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

          {doneMsg && (
            <div
              role="status"
              className="rounded-xl border border-[#15803d]/30 bg-[#15803d]/10 px-3 py-2 text-xs text-[#15803d]"
            >
              {doneMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !token}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF4400] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" />
            {loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
          </button>
        </form>
      </div>
    </main>
  );
}
