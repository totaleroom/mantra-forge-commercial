import { Link, createFileRoute } from '@tanstack/react-router';
import { BrandLogo } from '../components/ui/BrandLogo.js';

export const Route = createFileRoute('/$')({
  component: NotFoundPage,
});

function NotFoundPage() {
  return (
    <main className="min-h-screen museum-grid flex flex-col items-center justify-center px-4 py-16 text-center">
      <div className="max-w-md space-y-4 rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-8 shadow-sm">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <div className="font-mono text-xs font-semibold uppercase tracking-widest text-[#FF4400]">
          HTTP 404
        </div>
        <h1 className="text-2xl font-bold text-[#1c1b1b]">Halaman tidak ditemukan</h1>
        <p className="text-sm text-[#444748]">
          Rute yang Anda buka tidak tersedia. Anda dapat kembali ke beranda atau membuka Studio V3
          secara instan.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Link
            to="/"
            className="rounded-xl border border-[#eae7e7] px-4 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            Beranda
          </Link>
          <Link
            to="/studio"
            search={{ demo: 'saas-crm' }}
            className="rounded-xl bg-[#FF4400] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF5511]"
          >
            Buka Studio Demo
          </Link>
        </div>
      </div>
    </main>
  );
}
