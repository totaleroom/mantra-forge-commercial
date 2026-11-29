import { redirect } from 'next/navigation';

/** Root redirects to login; middleware sends authenticated users to dashboard. */
export default function Home() {
  redirect('/login');
}
