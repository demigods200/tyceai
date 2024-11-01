'use client';

import { useRouter } from 'next/navigation';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';

export default function HomePage() {
  const router = useRouter();
  const supabase = createClientComponentClient();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace('/signin');
  };

  return (
    <div className="relative min-h-screen bg-black text-white">
      <button
        onClick={handleSignOut}
        className="absolute right-4 top-4 rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
      >
        Sign Out
      </button>
      <div className="flex min-h-screen items-center justify-center">
        <h1 className="text-4xl font-bold">Home</h1>
      </div>
    </div>
  );
}
