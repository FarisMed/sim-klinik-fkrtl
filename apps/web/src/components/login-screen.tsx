'use client';

import { useState, type FormEvent } from 'react';
import { Button } from './ui/button';
import styles from './login-screen.module.css';

type LoginScreenProps = {
  restoring: boolean;
  username: string;
  password: string;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  loading: boolean;
  error: string | null;
};

function BrandLockup({ mobile = false }: { mobile?: boolean }) {
  return (
    <div className={mobile ? styles.mobileBrand : styles.brandLockup}>
      <span className={styles.mark} aria-hidden="true" />
      <div>
        <strong>Klinik Utama Faris Medika</strong>
        <small>SIM Klinik FKRTL</small>
      </div>
    </div>
  );
}

export function LoginScreen({
  restoring, username, password, onUsernameChange, onPasswordChange,
  onSubmit, loading, error,
}: LoginScreenProps) {
  const [visible, setVisible] = useState(false);
  // The badge is informational only and never infers access or integration mode.
  const environment = process.env.NEXT_PUBLIC_APP_ENV === 'uat'
    ? 'Lingkungan UAT'
    : process.env.NODE_ENV === 'development' ? 'Lingkungan Pengembangan' : null;

  return (
    <div className={styles.shell}>
      <aside className={styles.brand} aria-label="Identitas klinik">
        <BrandLockup />
        <div className={styles.brandCopy}>
          <div className={styles.brandLine} aria-hidden="true" />
          <p className={styles.brandTitle}>Sistem Informasi Klinik Terintegrasi</p>
          <p className={styles.brandDescription}>Kelola Pelayanan Pasien, Rekam Medis, dan Operasional Klinik dalam Satu Sistem.</p>
        </div>
        <div className={styles.brandFooter}>
          <span>Faris Medika</span>
          {environment && <span>{environment}</span>}
        </div>
      </aside>

      <main className={styles.main}>
        <div className={styles.top}>
          {environment && (
            <span className={styles.environment}>
              <span className={styles.dot} aria-hidden="true" />
              {environment}
            </span>
          )}
        </div>
        <div className={styles.center}>
          <section className={styles.formbox} aria-labelledby="login-title">
            <BrandLockup mobile />
            <p className={styles.eyebrow}>SIM KLINIK FKRTL</p>
            <h1 id="login-title">Masuk ke akun Anda</h1>
            {restoring ? (
              <p className={styles.intro} role="status">Memulihkan sesi…</p>
            ) : (
              <>
                <p className={styles.intro}>Gunakan akun resmi klinik untuk mengakses ruang kerja Anda.</p>
                <form onSubmit={(event) => {
                  if (loading) { event.preventDefault(); return; }
                  setVisible(false);
                  void onSubmit(event);
                }} aria-busy={loading}>
                  {error && <p id="login-error" className={styles.alert} role="alert">{error}</p>}
                  <div className={styles.field}>
                    <label htmlFor="login-username">Nama pengguna atau surel</label>
                    <input id="login-username" name="username" type="text"
                      autoComplete="username" autoCapitalize="none" spellCheck={false}
                      placeholder="Masukkan nama pengguna atau surel" value={username}
                      onChange={(event) => onUsernameChange(event.target.value)}
                      aria-describedby={error ? 'login-error' : undefined} required />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="login-password">Kata sandi</label>
                    <div className="relative">
                      <input id="login-password" name="password" className={styles.password}
                        type={visible ? 'text' : 'password'} autoComplete="current-password"
                        placeholder="Masukkan kata sandi" value={password}
                        onChange={(event) => onPasswordChange(event.target.value)}
                        aria-describedby={error ? 'login-error' : undefined} required />
                      <Button type="button" variant="ghost" className={styles.toggle}
                        aria-controls="login-password" aria-pressed={visible}
                        onClick={() => setVisible((current) => !current)}>
                        {visible ? 'Sembunyikan' : 'Tampilkan'}
                      </Button>
                    </div>
                  </div>
                  <Button type="submit" size="lg" disabled={loading} className={styles.submit}>
                    {loading ? 'Memproses…' : 'Masuk'}
                  </Button>
                  <span className="sr-only" role="status">{loading ? 'Memproses permintaan masuk.' : ''}</span>
                </form>
                <p className={styles.help}>Lupa nama pengguna atau kata sandi? <strong>Hubungi administrator.</strong></p>
              </>
            )}
          </section>
        </div>
        <footer className={styles.footer}>
          <span className={styles.lock} aria-hidden="true" />
          <span>Hanya untuk petugas klinik yang berwenang.</span>
        </footer>
      </main>
    </div>
  );
}
