import { Aisles } from '@/components/home/Aisles';
import { AisleStage } from '@/components/home/AisleStage';
import { Before } from '@/components/home/Before';
import { Name } from '@/components/home/Name';
import { PhoneHome } from '@/components/home/PhoneHome';
import { Varieties } from '@/components/home/Varieties';

export default function Home() {
  return (
    <>
      <PhoneHome />
      <AisleStage />
      <Name />
      <Aisles />
      <Varieties />
      <Before />
    </>
  );
}
