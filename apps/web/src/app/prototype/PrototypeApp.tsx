'use client';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Activity, BarChart3, BedDouble, Bell, ChevronDown, ClipboardList, HeartPulse, LayoutDashboard, Menu, MessageCircle, Microscope, Pill, PlugZap, Receipt, Search, Settings2, ShieldCheck, Stethoscope, UserRoundPlus, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Bed, InvoiceCharge, LabOrder, MedicineBatch, NursingDraft, Patient, Prescription, PrescriptionItem, QueueStatus, WhatsAppReminder } from './data';
import { initialBeds, initialInvoices, initialLabOrders, initialMedicineBatches, initialPrescriptions, initialWhatsAppReminders, medicationCatalog, patients } from './data';
import { Avatar, Button, Modal } from './components/Shared';
import Overview from './pages/Overview';
import Admissions from './pages/Admissions';
import Inpatient from './pages/Inpatient';
import Records from './pages/Records';
import Nursing from './pages/Nursing';
import Pharmacy from './pages/Pharmacy';
import Billing from './pages/Billing';
import Reports from './pages/Reports';
import Integrations from './pages/Integrations';
import Laboratory from './pages/Laboratory';
import WhatsApp from './pages/WhatsApp';
import type { Invoice } from './data';

type PageKey = 'overview' | 'admissions' | 'inpatient' | 'records' | 'nursing' | 'laboratory' | 'pharmacy' | 'billing' | 'reports' | 'whatsapp' | 'integrations';

const navigation: { group: string; items: { key: PageKey; label: string; icon: LucideIcon }[] }[] = [
  { group: 'RINGKASAN', items: [{ key: 'overview', label: 'Dashboard', icon: LayoutDashboard }] },
  { group: 'PELAYANAN', items: [
    { key: 'admissions', label: 'Pendaftaran & antrean', icon: ClipboardList },
    { key: 'inpatient', label: 'Rawat inap', icon: BedDouble },
    { key: 'records', label: 'Rekam medis', icon: Stethoscope },
    { key: 'nursing', label: 'Keperawatan', icon: HeartPulse },
    { key: 'laboratory', label: 'Laboratorium', icon: Microscope },
    { key: 'pharmacy', label: 'Farmasi & resep', icon: Pill },
    { key: 'billing', label: 'Kasir & billing', icon: Receipt },
  ] },
  { group: 'MANAJEMEN', items: [{ key: 'reports', label: 'Laporan & analitik', icon: BarChart3 }, { key: 'whatsapp', label: 'Pemasaran & WhatsApp', icon: MessageCircle }] },
  { group: 'SISTEM', items: [{ key: 'integrations', label: 'Status integrasi', icon: PlugZap }] },
];

const pageLabels: Record<PageKey, string> = {
  overview: 'Dashboard', admissions: 'Pendaftaran & antrean', inpatient: 'Rawat inap', records: 'Rekam medis', nursing: 'Keperawatan', laboratory: 'Laboratorium', pharmacy: 'Farmasi & resep', billing: 'Kasir & billing', reports: 'Laporan & analitik', whatsapp: 'Pemasaran & WhatsApp', integrations: 'Status integrasi',
};

const statusCycle: QueueStatus[] = ['Menunggu', 'Dipanggil', 'Dalam layanan', 'Selesai'];

export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('overview');
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [patientsList, setPatientsList] = useState<Patient[]>(patients);
  const [beds, setBeds] = useState<Bed[]>(initialBeds);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(initialPrescriptions);
  const [labOrders, setLabOrders] = useState<LabOrder[]>(initialLabOrders);
  const [whatsAppReminders, setWhatsAppReminders] = useState<WhatsAppReminder[]>(initialWhatsAppReminders);
  const [medicineBatches, setMedicineBatches] = useState<MedicineBatch[]>(initialMedicineBatches);
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [nursingDrafts, setNursingDrafts] = useState<Record<string, NursingDraft>>({});
  const [newPatient, setNewPatient] = useState({ name: '', clinic: 'Penyakit Dalam', payer: 'BPJS Kesehatan', visitType: 'Rawat jalan' as Patient['visitType'] });

  const availableMedicationStock = medicationCatalog.reduce<Record<string, number>>((stock, medicine) => {
    const onHand = medicineBatches.filter((batch) => batch.sku === medicine.sku).reduce((sum, batch) => sum + batch.stock, 0);
    const reserved = prescriptions.filter((prescription) => prescription.status !== 'Siap diserahkan').flatMap((prescription) => prescription.items ?? []).filter((item) => item.sku === medicine.sku).reduce((sum, item) => sum + item.quantity, 0);
    stock[medicine.sku] = Math.max(0, onHand - reserved);
    return stock;
  }, {});

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (message: string) => setToast(message);
  const navigate = (page: string) => {
    if (page in pageLabels) setActivePage(page as PageKey);
    setMenuOpen(false);
    setQuery('');
  };

  const advanceQueue = (patientId: string) => {
    setPatientsList((current) => current.map((patient) => {
      if (patient.id !== patientId) return patient;
      const next = statusCycle[Math.min(statusCycle.indexOf(patient.status) + 1, statusCycle.length - 1)];
      if (next !== patient.status) notify(`Status ${patient.name} diperbarui menjadi “${next}” pada sesi demo.`);
      return { ...patient, status: next };
    }));
  };

  const moveBedPatient = (sourceId: string) => {
    const source = beds.find((bed) => bed.id === sourceId);
    const destination = beds.find((bed) => bed.status === 'Kosong');
    if (!source || !destination) {
      notify('Tidak ada tempat tidur kosong pada daftar simulasi.');
      return;
    }
    setBeds((current) => current.map((bed) => {
      if (bed.id === source.id) return { ...bed, status: 'Kosong', patient: undefined, since: undefined };
      if (bed.id === destination.id) return { ...bed, status: 'Terisi', patient: source.patient ?? 'Pasien simulasi', since: '04 Des' };
      return bed;
    }));
    notify(`Perpindahan pasien simulasi ke kamar ${destination.room} berhasil.`);
  };

  const setBedReady = (bedId: string) => {
    setBeds((current) => current.map((bed) => bed.id === bedId ? { ...bed, status: 'Kosong' } : bed));
    notify('Status tempat tidur diubah menjadi siap digunakan pada demo.');
  };

  const advancePrescription = (prescriptionId: string) => {
    const prescription = prescriptions.find((item) => item.id === prescriptionId);
    if (!prescription) return;
    const next = prescription.status === 'Menunggu' ? 'Diracik' : prescription.status === 'Diracik' ? 'Siap diserahkan' : prescription.status;
    if (next === prescription.status) return;
    if (next === 'Siap diserahkan' && prescription.items?.length) {
      const required = prescription.items.reduce<Record<string, number>>((totals, item) => {
        totals[item.sku] = (totals[item.sku] ?? 0) + item.quantity;
        return totals;
      }, {});
      const otherReservations = prescriptions.filter((item) => item.id !== prescriptionId && item.status !== 'Siap diserahkan').flatMap((item) => item.items ?? []).reduce<Record<string, number>>((totals, item) => {
        totals[item.sku] = (totals[item.sku] ?? 0) + item.quantity;
        return totals;
      }, {});
      for (const [sku, quantity] of Object.entries(required)) {
        const onHand = medicineBatches.filter((batch) => batch.sku === sku).reduce((sum, batch) => sum + batch.stock, 0);
        if (onHand < quantity + (otherReservations[sku] ?? 0)) {
          notify(`Stok ${prescription.items.find((item) => item.sku === sku)?.medicine ?? sku} tidak cukup untuk resep ini sekaligus menjaga reservasi resep lain.`);
          return;
        }
      }
      const updatedBatches = [...medicineBatches];
      for (const [sku, requested] of Object.entries(required)) {
        let remaining = requested;
        const indices = updatedBatches.map((batch, index) => ({ batch, index })).filter(({ batch }) => batch.sku === sku && batch.stock > 0).sort((a, b) => a.batch.expiryDays - b.batch.expiryDays);
        for (const { index } of indices) {
          const used = Math.min(updatedBatches[index].stock, remaining);
          updatedBatches[index] = { ...updatedBatches[index], stock: updatedBatches[index].stock - used };
          remaining -= used;
          if (remaining === 0) break;
        }
      }
      setMedicineBatches(updatedBatches);
    }
    setPrescriptions((current) => current.map((item) => item.id === prescriptionId ? { ...item, status: next } : item));
    notify(`Status resep ${prescription.id} berubah menjadi “${next}” pada sesi demo.${next === 'Siap diserahkan' && prescription.items?.length ? ' Stok batch FEFO telah dikurangi.' : ''}`);
  };

  const createPrescription = (patient: Patient, items: PrescriptionItem[]) => {
    const requested = items.reduce<Record<string, number>>((totals, item) => {
      totals[item.sku] = (totals[item.sku] ?? 0) + item.quantity;
      return totals;
    }, {});
    for (const [sku, quantity] of Object.entries(requested)) {
      if (quantity > (availableMedicationStock[sku] ?? 0)) {
        notify(`Stok tersedia tidak cukup untuk ${items.find((item) => item.sku === sku)?.medicine ?? sku}. Sesuaikan jumlah resep.`);
        return false;
      }
    }
    if (!items.length) {
      notify('Pilih setidaknya satu obat dari stok tersedia.');
      return false;
    }
    const prescriptionId = `RSP-PLAN-${Date.now().toString().slice(-6)}`;
    const totalCharge = items.reduce((sum, item) => sum + item.quantity * item.pricePerUnit, 0);
    const prescription: Prescription = {
      id: prescriptionId,
      patientId: patient.id,
      patient: patient.name,
      doctor: patient.doctor,
      medication: items.map((item) => item.medicine).join(' · '),
      count: `${items.length} item · ${items.reduce((sum, item) => sum + item.quantity, 0)} ${items[0]?.unit ?? 'unit'}`,
      status: 'Menunggu',
      priority: 'Reguler',
      items,
      totalCharge,
    };
    const charges: InvoiceCharge[] = items.map((item, index) => ({
      id: `${prescriptionId}-${index + 1}`,
      prescriptionId,
      label: item.medicine,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.pricePerUnit,
      amount: item.quantity * item.pricePerUnit,
    }));
    setPrescriptions((current) => [prescription, ...current]);
    setInvoices((current) => {
      const existing = current.find((invoice) => invoice.patientId === patient.id);
      if (existing) {
        return current.map((invoice) => {
          if (invoice.id !== existing.id) return invoice;
          const total = invoice.total + totalCharge;
          const due = Math.max(0, total - invoice.paid);
          const status: Invoice['status'] = due === 0 ? 'Lunas' : invoice.paid > 0 ? 'Sebagian' : 'Belum dibayar';
          return { ...invoice, total, due, status, charges: [...(invoice.charges ?? []), ...charges] };
        });
      }
      const id = `INV-26-${Date.now().toString().slice(-6)}`;
      return [{ id, patientId: patient.id, patient: patient.name, room: patient.room ?? `Rawat jalan · ${patient.clinic}`, total: totalCharge, deposit: 0, paid: 0, due: totalCharge, status: 'Belum dibayar', date: '04 Des 2026', charges }, ...current];
    });
    notify(`Resep ${prescriptionId} dikirim ke antrean farmasi dan tagihan simulasi pasien (${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(totalCharge)}) ditambahkan.`);
    return true;
  };

  const markInvoicePaid = (invoiceId: string) => {
    setInvoices((current) => current.map((item) => item.id === invoiceId ? { ...item, paid: item.total, due: 0, status: 'Lunas' } : item));
    notify('Invoice ditandai lunas pada simulasi. Pembayaran nyata tidak diproses.');
  };

  const consumeFefoBatch = () => {
    const reservations = prescriptions.filter((item) => item.status !== 'Siap diserahkan').flatMap((item) => item.items ?? []).reduce<Record<string, number>>((total, item) => {
      total[item.sku] = (total[item.sku] ?? 0) + item.quantity;
      return total;
    }, {});
    const reservedRemaining = { ...reservations };
    const freeBatches = [...medicineBatches].sort((a, b) => a.expiryDays - b.expiryDays).map((batch) => {
      const reservedHere = Math.min(batch.stock, reservedRemaining[batch.sku] ?? 0);
      reservedRemaining[batch.sku] = Math.max(0, (reservedRemaining[batch.sku] ?? 0) - reservedHere);
      return { ...batch, availableToDispense: batch.stock - reservedHere };
    });
    const batch = freeBatches.filter((item) => item.availableToDispense > 0).sort((a, b) => a.expiryDays - b.expiryDays)[0];
    if (!batch) {
      notify('Tidak ada batch dengan stok tersedia pada demo.');
      return;
    }
    setMedicineBatches((current) => current.map((item) => item.batch === batch.batch ? { ...item, stock: item.stock - 1 } : item));
    notify(`1 ${batch.unit} ${batch.name} diambil dari batch ${batch.batch} sesuai FEFO simulasi.`);
  };

  const advanceLabOrder = (orderId: string) => {
    const cycle: LabOrder['status'][] = ['Menunggu sampel', 'Sampel diterima', 'Dalam pemeriksaan', 'Hasil tersedia'];
    setLabOrders((current) => current.map((order) => {
      if (order.id !== orderId) return order;
      const next = cycle[Math.min(cycle.indexOf(order.status) + 1, cycle.length - 1)];
      notify(`Status ${order.id} diperbarui menjadi “${next}” pada sesi demo.`);
      return { ...order, status: next };
    }));
  };

  const addLabOrder = (patient: Patient, tests: string[]) => {
    const id = `LAB-PLAN-${Date.now().toString().slice(-6)}`;
    const includesUrine = tests.includes('Urinalisis');
    const specimen = includesUrine && tests.length > 1 ? 'Darah + urin' : includesUrine ? 'Urin' : 'Darah';
    const order: LabOrder = { id, patientId: patient.id, patient: patient.name, clinic: patient.clinic, orderedBy: patient.doctor, orderedAt: '08:30', tests, specimen, status: 'Menunggu sampel' };
    setLabOrders((current) => [order, ...current]);
    notify(`Order ${id} ditambahkan ke antrean laboratorium lokal.`);
  };

  const simulateWhatsAppSend = (reminderId: string) => {
    const reminder = whatsAppReminders.find((item) => item.id === reminderId);
    if (!reminder || !reminder.consent) {
      notify('Simulasi kirim diblokir: persetujuan pasien belum tercatat.');
      return;
    }
    setWhatsAppReminders((current) => current.map((item) => item.id === reminderId ? { ...item, status: 'Simulasi terkirim' } : item));
    notify('Status diperbarui menjadi simulasi terkirim. Tidak ada pesan yang dikirim ke WhatsApp.');
  };

  const submitRegistration = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newPatient.name.trim();
    if (!name) return;
    const id = `RM-${10820 + patientsList.length}`;
    const visit: Patient = {
      id,
      name,
      age: 35,
      sex: 'P',
      clinic: newPatient.clinic,
      doctor: newPatient.clinic === 'Jantung' ? 'dr. Bima Santoso, Sp.JP' : 'dr. Rani Putri, Sp.PD',
      payer: newPatient.payer,
      visitType: newPatient.visitType,
      status: 'Menunggu',
      arrival: '07:34',
      lastVisit: '—',
      diagnosis: 'Belum ditetapkan',
      ...(newPatient.visitType === 'Rawat inap' ? { room: 'Menunggu alokasi' } : {}),
    };
    setPatientsList((current) => [visit, ...current]);
    setNewPatient({ name: '', clinic: 'Penyakit Dalam', payer: 'BPJS Kesehatan', visitType: 'Rawat jalan' });
    setRegisterOpen(false);
    setActivePage('admissions');
    setQuery('');
    notify('Pendaftaran simulasi berhasil ditambahkan ke antrean.');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'overview': return <Overview patientsList={patientsList} beds={beds} onNavigate={navigate} onRegister={() => setRegisterOpen(true)} />;
      case 'admissions': return <Admissions patientsList={patientsList} query={query} setQuery={setQuery} onRegister={() => setRegisterOpen(true)} onAdvance={advanceQueue} />;
      case 'inpatient': return <Inpatient beds={beds} onMove={moveBedPatient} onSetReady={setBedReady} />;
      case 'records': return <Records patientsList={patientsList} medications={medicationCatalog} availableStock={availableMedicationStock} onSave={() => notify('Draf rekam medis tersimpan sementara di sesi demo.')} onAddLabOrder={addLabOrder} onCreatePrescription={createPrescription} />;
      case 'nursing': return <Nursing patientsList={patientsList} drafts={nursingDrafts} onChange={(patientId: string, draft: NursingDraft) => setNursingDrafts((current) => ({ ...current, [patientId]: draft }))} onSave={() => notify('Draft keperawatan tersimpan per pasien di state sesi browser; tidak tersimpan setelah sesi ditutup.')} />;
      case 'laboratory': return <Laboratory orders={labOrders} query={query} setQuery={setQuery} onAdvance={advanceLabOrder} onToast={notify} />;
      case 'pharmacy': return <Pharmacy prescriptions={prescriptions} batches={medicineBatches} query={query} setQuery={setQuery} onAdvance={advancePrescription} onConsumeFefo={consumeFefoBatch} />;
      case 'billing': return <Billing invoices={invoices} onMarkPaid={markInvoicePaid} onToast={notify} />;
      case 'reports': return <Reports onToast={notify} />;
      case 'whatsapp': return <WhatsApp reminders={whatsAppReminders} onSimulateSend={simulateWhatsAppSend} onToast={notify} />;
      case 'integrations': return <Integrations onToast={notify} />;
      default: return null;
    }
  };

  return (
    <div className="app-shell">
      {menuOpen && <button className="mobile-scrim" type="button" aria-label="Tutup menu" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup"><img src="/prototype-brand-mark.svg" alt="" /><div><strong>SIM Klinik Utama</strong><small>FKRTL · Panel layanan</small></div><button className="sidebar-close icon-button" type="button" aria-label="Tutup navigasi" onClick={() => setMenuOpen(false)}><X size={18} /></button></div>
        <div className="clinic-switcher"><span className="clinic-switcher-mark">KU</span><span><strong>Klinik Utama FKRTL</strong><small>Cabang utama · Bandung</small></span><ChevronDown size={15} /></div>
        <nav className="side-nav" aria-label="Navigasi utama">
          {navigation.map((group) => <div className="nav-group" key={group.group}><div className="nav-group-label">{group.group}</div>{group.items.map(({ key, label, icon: Icon }) => <button className={`nav-item ${activePage === key ? 'nav-item-active' : ''}`} type="button" key={key} onClick={() => navigate(key)}><Icon size={18} strokeWidth={activePage === key ? 2.1 : 1.8} /><span>{label}</span>{key === 'admissions' && <span className="nav-counter">12</span>}</button>)}</div>)}
        </nav>
        <div className="sidebar-bottom"><div className="sidebar-system"><span className="system-dot" /><span><strong>Sistem demo aktif</strong><small>Data tidak tersinkron</small></span><ShieldCheck size={15} /></div><div className="side-user"><Avatar initials="RP" image /><div><strong>dr. Rani Putri</strong><small>Administrator · Demo</small></div><button className="user-more" type="button" aria-label="Pengaturan akun" onClick={() => notify('Menu akun tidak terhubung pada prototype.')}><Settings2 size={16} /></button></div></div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left"><button className="mobile-menu icon-button" type="button" aria-label="Buka menu" onClick={() => setMenuOpen(true)}><Menu size={19} /></button><div className="breadcrumb"><span>Klinik Utama FKRTL</span><span className="breadcrumb-separator">/</span><strong>{pageLabels[activePage]}</strong></div></div>
          <div className="topbar-right">
            <label className="global-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && query) setActivePage(activePage === 'pharmacy' ? 'pharmacy' : 'admissions'); }} placeholder="Cari pasien atau menu…" /><kbd>⌘ K</kbd></label>
            <button className="topbar-date" type="button" onClick={() => notify('Periode demo: 04 Desember 2026.')}><span className="date-dot" />04 Des 2026</button>
            <button className="notification-button icon-button" type="button" aria-label="Notifikasi" onClick={() => notify('Tidak ada notifikasi live. Ini hanya data demo.')}><Bell size={18} /><i /></button>
            <span className="topbar-separator" />
            <button className="topbar-demo" type="button" onClick={() => notify('Semua data dan aksi pada sesi ini hanya simulasi.')}><span />DEMO DATA</button>
          </div>
        </header>
        <main className="main-content">
          <div className="prototype-banner"><span className="prototype-shield"><ShieldCheck size={15} /></span><span><strong>Prototype UI · bukan sistem operasional.</strong> Data fiktif. Tidak terhubung dengan backend, BPJS, SATUSEHAT, LIS, WhatsApp, atau pembayaran nyata.</span><button type="button" aria-label="Tentang prototype" onClick={() => setActivePage('integrations')}><span>Info</span><Activity size={15} /></button></div>
          {renderPage()}
          <footer className="app-footer"><span>SIM Klinik Utama FKRTL <i>·</i> Preview prototype v0.1</span><span>Untuk validasi UI / alur awal <i>·</i> Bukan untuk pelayanan klinis</span></footer>
        </main>
      </div>

      <Modal open={registerOpen} title="Pendaftaran pasien baru" description="Gunakan data fiktif. Isian hanya masuk ke antrean lokal sesi preview." onClose={() => setRegisterOpen(false)}>
        <form className="registration-form" onSubmit={submitRegistration}>
          <label><span>Nama pasien simulasi</span><input autoFocus required value={newPatient.name} onChange={(event) => setNewPatient({ ...newPatient, name: event.target.value })} placeholder="Contoh: Sari Puspita" /></label>
          <div className="form-two-col"><label><span>Jenis kunjungan</span><select value={newPatient.visitType} onChange={(event) => setNewPatient({ ...newPatient, visitType: event.target.value as Patient['visitType'] })}><option>Rawat jalan</option><option>Rawat inap</option></select></label><label><span>Poli / unit tujuan</span><select value={newPatient.clinic} onChange={(event) => setNewPatient({ ...newPatient, clinic: event.target.value })}><option>Penyakit Dalam</option><option>Kebidanan</option><option>Jantung</option><option>Ortopedi</option><option>Saraf</option></select></label></div>
          <label><span>Penjamin</span><select value={newPatient.payer} onChange={(event) => setNewPatient({ ...newPatient, payer: event.target.value })}><option>BPJS Kesehatan</option><option>Asuransi swasta</option><option>Umum</option></select></label>
          <div className="modal-note"><ShieldCheck size={14} /> Jangan masukkan identitas atau informasi kesehatan orang nyata.</div>
          <div className="modal-actions"><Button variant="secondary" type="button" onClick={() => setRegisterOpen(false)}>Batal</Button><Button icon={UserRoundPlus} type="submit">Tambahkan ke antrean</Button></div>
        </form>
      </Modal>
      {toast && <div className="toast-message" role="status"><span className="toast-check"><ShieldCheck size={15} /></span>{toast}<button type="button" aria-label="Tutup notifikasi" onClick={() => setToast('')}><X size={15} /></button></div>}
    </div>
  );
}
