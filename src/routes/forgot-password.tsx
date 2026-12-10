import { Link, createFileRoute } from '@tanstack/react-router';
import { Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/ui/BrandLogo.js';
import { ValidationField } from '../components/ui/ValidationField.js';

export const Route = createFileRoute('/forgot-password')({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setErrorMsg(null);
    setDoneMsg(null);
    if (!email.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }

    setLoading(true);
    try {
      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/reset-password`
          : '/reset-password';
      const res = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), redirectTo }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(d.message || d.error || `HTTP ${res.status}`);
      }
      setDoneMsg(
        'Jika email terdaftar dan SMTP aktif, tautan atur ulang kata sandi telah dikirimkan.'
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim permintaan reset.');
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
          <h1 className="text-xl font-bold tracking-tight text-[#1c1b1b]">Lupa Kata Sandi</h1>
          <p className="mt-1 text-xs text-[#444748]">
            Masukkan email akun Anda untuk menerima tautan pengaturan ulang kata sandi.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <ValidationField
            label="Alamat Email"
            type="email"
            constraintHint="Email terdaftar di Mantra Forge"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            errorMessage={!email.includes('@') ? 'Masukkan alamat email yang valid.' : null}
            submitted={submitted}
            autoComplete="email"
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
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1c1b1b] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <Mail className="h-4 w-4" />
            {loading ? 'Mengirim permintaan...' : 'Kirim Tautan Reset'}
          </button>
        </form>

        <div className="border-t border-[#f0eded] pt-4 text-center text-xs">
          <Link to="/signin" className="font-semibold text-[#FF4400] hover:underline">
            Kembali ke halaman masuk
          </Link>
        </div>
      </div>
    </main>
  );
}
