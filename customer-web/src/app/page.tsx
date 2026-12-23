import { Before } from '@/components/home/Before';
import { ScaleStage } from '@/components/home/ScaleStage';
import { ShelfIndex } from '@/components/home/ShelfIndex';
import { Varieties } from '@/components/home/Varieties';

export default function Home() {
  return (
    <>
      <ScaleStage />
      <ShelfIndex />
      <Varieties />
      <Before />
    </>
  );
}
