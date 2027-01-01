import { Suspense } from 'react';
import { MyGarden } from '@/garden/Pages';

export default function MyPlantsPage() {
  return <Suspense><MyGarden /></Suspense>;
}
