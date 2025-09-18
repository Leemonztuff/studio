
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LogisticsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard/warehouse');
  }, [router]);

  return null;
}
