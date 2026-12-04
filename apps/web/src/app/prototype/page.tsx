import type { Metadata } from 'next';
import PrototypeApp from './PrototypeApp';
import './prototype.css';

export const metadata: Metadata = {
  title: 'Prototype UI SIM Klinik · Simulasi Lokal',
  description: 'Prototype antarmuka SIM Klinik dengan data sintetis dan interaksi lokal, terpisah dari API operasional.',
};

export default function PrototypePage() {
  return (
    <div className="clinic-prototype">
      <PrototypeApp />
    </div>
  );
}
