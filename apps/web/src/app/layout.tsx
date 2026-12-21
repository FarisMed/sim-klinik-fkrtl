import './globals.css';
import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'SIM Klinik Utama FKRTL',
  description: 'Sistem Informasi Manajemen Klinik Utama FKRTL (Data Dummy)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, backgroundColor: '#f8fafc' }}>
        {children}
      </body>
    </html>
  );
}
