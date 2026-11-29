import { Suspense } from 'react';
import LoginForm from './login-form';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh flex items-center justify-center text-[#79747e]">Memuat...</div>}>
      <LoginForm />
    </Suspense>
  );
}
