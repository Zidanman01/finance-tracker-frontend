"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

type TransactionType = "income" | "expense";

type Transaction = {
  id: number;
  type: TransactionType;
  amount: number;
  transaction_date: string;
  category: string;
  description: string | null;
  payment_method: string | null;
  created_at: string;
  updated_at: string;
};

type TrendPoint = {
  date: string;
  income: number;
  expense: number;
};

type Summary = {
  total_income: number;
  total_expense: number;
  balance: number;
  status: "surplus" | "deficit" | "balanced";
  profit_deficit_percentage: number | null;
  percentage_note: string | null;
  transaction_count: number;
  by_category: Record<string, { income: number; expense: number }>;
  trend: TrendPoint[];
};

type Dashboard = {
  summary: Summary;
  transactions: Transaction[];
};

type Categories = {
  income: string[];
  expense: string[];
};

type Filters = {
  search: string;
  type: "" | TransactionType;
  category: string;
  date_from: string;
  date_to: string;
};

type TransactionForm = {
  type: TransactionType;
  amount: string;
  transaction_date: string;
  category: string;
  description: string;
  payment_method: string;
};

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1";

const emptySummary: Summary = {
  total_income: 0,
  total_expense: 0,
  balance: 0,
  status: "balanced",
  profit_deficit_percentage: null,
  percentage_note: null,
  transaction_count: 0,
  by_category: {},
  trend: [],
};

const emptyFilters: Filters = {
  search: "",
  type: "",
  category: "",
  date_from: "",
  date_to: "",
};

const today = () => new Date().toISOString().slice(0, 10);

const makeEmptyForm = (): TransactionForm => ({
  type: "expense",
  amount: "",
  transaction_date: today(),
  category: "Makanan",
  description: "",
  payment_method: "Transfer Bank",
});

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const compactRupiah = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const monthFormatter = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
});

function toQuery(filters: Filters) {
  const query = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });

  return query.toString();
}

async function readApi<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const validation = payload.errors
      ? Object.values(payload.errors).flat().join(" ")
      : null;
    throw new Error(validation || payload.message || "Permintaan tidak berhasil.");
  }

  return payload as T;
}

function formatDate(value: string) {
  return dateFormatter.format(new Date(`${value}T00:00:00`));
}

function initials(value: string) {
  return value
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function categoryTone(category: string) {
  const tones = ["violet", "amber", "sky", "rose", "mint", "slate"];
  const score = [...category].reduce((total, character) => total + character.charCodeAt(0), 0);
  return tones[score % tones.length];
}

function StatCard({
  label,
  value,
  note,
  tone,
  icon,
}: {
  label: string;
  value: string;
  note: string;
  tone: "balance" | "income" | "expense" | "performance";
  icon: string;
}) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <div className="stat-topline">
        <span className="stat-label">{label}</span>
        <span className="stat-icon" aria-hidden="true">
          {icon}
        </span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
    </article>
  );
}

function CashFlowChart({ trend }: { trend: TrendPoint[] }) {
  const points = trend.slice(-10);
  const maxValue = Math.max(
    1,
    ...points.flatMap((point) => [point.income, point.expense]),
  );

  if (!points.length) {
    return (
      <div className="chart-empty">
        <div className="empty-illustration" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <strong>Grafik akan muncul di sini</strong>
        <p>Tambahkan transaksi pertama untuk mulai melihat arus kas.</p>
      </div>
    );
  }

  return (
    <div className="cash-chart" aria-label="Grafik pendapatan dan pengeluaran">
      <div className="chart-axis">
        <span>{compactRupiah.format(maxValue)}</span>
        <span>{compactRupiah.format(maxValue / 2)}</span>
        <span>0</span>
      </div>
      <div className="chart-grid">
        <i />
        <i />
        <i />
      </div>
      <div className="chart-bars">
        {points.map((point) => (
          <div className="bar-group" key={point.date}>
            <div className="bars">
              <span
                className="bar bar-income"
                style={{ height: `${Math.max(3, (point.income / maxValue) * 100)}%` }}
                title={`Pendapatan ${rupiah.format(point.income)}`}
              />
              <span
                className="bar bar-expense"
                style={{ height: `${Math.max(3, (point.expense / maxValue) * 100)}%` }}
                title={`Pengeluaran ${rupiah.format(point.expense)}`}
              />
            </div>
            <span>{new Date(`${point.date}T00:00:00`).getDate()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SpendingComposition({ summary }: { summary: Summary }) {
  const items = Object.entries(summary.by_category)
    .map(([name, values]) => ({ name, amount: values.expense }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const colors = ["#7c3aed", "#f59e0b", "#0ea5e9", "#f43f5e"];
  let cursor = 0;
  const gradient = items.length
    ? `conic-gradient(${items
        .map((item, index) => {
          const start = cursor;
          cursor += (item.amount / total) * 100;
          return `${colors[index]} ${start}% ${cursor}%`;
        })
        .join(", ")})`
    : "conic-gradient(#eef0f4 0 100%)";

  return (
    <div className="composition-wrap">
      <div className="donut" style={{ background: gradient }}>
        <div>
          <span>Total</span>
          <strong>{compactRupiah.format(summary.total_expense)}</strong>
        </div>
      </div>
      <div className="composition-list">
        {items.length ? (
          items.map((item, index) => (
            <div className="composition-item" key={item.name}>
              <span className="legend-dot" style={{ background: colors[index] }} />
              <div>
                <strong>{item.name}</strong>
                <small>{Math.round((item.amount / summary.total_expense) * 100)}%</small>
              </div>
              <b>{compactRupiah.format(item.amount)}</b>
            </div>
          ))
        ) : (
          <div className="composition-empty">
            Belum ada pengeluaran pada periode ini.
          </div>
        )}
      </div>
    </div>
  );
}

export default function Home() {
  const [dashboard, setDashboard] = useState<Dashboard>({
    summary: emptySummary,
    transactions: [],
  });
  const [categories, setCategories] = useState<Categories>({
    income: ["Gaji", "Bonus", "Investasi", "Penjualan", "Lainnya"],
    expense: ["Makanan", "Transportasi", "Tagihan", "Belanja", "Kesehatan", "Hiburan", "Lainnya"],
  });
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [draftFilters, setDraftFilters] = useState<Filters>(emptyFilters);
  const [form, setForm] = useState<TransactionForm>(makeEmptyForm());
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const query = toQuery(filters);
      const response = await readApi<{ success: true; data: Dashboard }>(
        `/dashboard${query ? `?${query}` : ""}`,
      );
      setDashboard(response.data);
      setConnectionError(null);
    } catch (error) {
      setConnectionError(
        error instanceof Error
          ? error.message
          : "Frontend belum dapat terhubung ke backend.",
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const loadCategories = useCallback(async () => {
    try {
      const response = await readApi<{ success: true; data: Categories }>(
        "/categories",
      );
      setCategories(response.data);
    } catch {
      // Kategori bawaan tetap tersedia saat backend belum aktif.
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadDashboard(), 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadCategories(), 0);
    return () => window.clearTimeout(timer);
  }, [loadCategories]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const summary = dashboard.summary;
  const categoryOptions = categories[form.type];
  const filterCategoryOptions = useMemo(
    () =>
      Array.from(new Set([...categories.income, ...categories.expense])).sort(
        (a, b) => a.localeCompare(b, "id"),
      ),
    [categories],
  );

  const periodLabel = useMemo(() => {
    if (!filters.date_from && !filters.date_to) return "Semua periode";
    if (filters.date_from && filters.date_to) {
      return `${formatDate(filters.date_from)} – ${formatDate(filters.date_to)}`;
    }
    return filters.date_from
      ? `Mulai ${formatDate(filters.date_from)}`
      : `Sampai ${formatDate(filters.date_to)}`;
  }, [filters]);

  function openAdd(type: TransactionType = "expense") {
    setEditing(null);
    setForm({
      ...makeEmptyForm(),
      type,
      category: type === "income" ? "Gaji" : "Makanan",
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(transaction: Transaction) {
    setEditing(transaction);
    setForm({
      type: transaction.type,
      amount: String(transaction.amount),
      transaction_date: transaction.transaction_date,
      category: transaction.category,
      description: transaction.description ?? "",
      payment_method: transaction.payment_method ?? "",
    });
    setFormError(null);
    setModalOpen(true);
  }

  function updateType(type: TransactionType) {
    setForm((current) => ({
      ...current,
      type,
      category: type === "income" ? categories.income[0] ?? "Gaji" : categories.expense[0] ?? "Makanan",
    }));
  }

  async function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Nominal harus lebih besar dari nol.");
      setSaving(false);
      return;
    }

    try {
      const path = editing ? `/transactions/${editing.id}` : "/transactions";
      await readApi(path, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          ...form,
          amount: Math.round(amount),
          description: form.description.trim() || null,
          payment_method: form.payment_method.trim() || null,
          category: form.category.trim(),
        }),
      });
      setModalOpen(false);
      setToast(editing ? "Transaksi berhasil diperbarui." : "Transaksi berhasil ditambahkan.");
      await Promise.all([loadDashboard(), loadCategories()]);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Transaksi gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransaction() {
    if (!deleting) return;
    setSaving(true);
    try {
      await readApi(`/transactions/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      setToast("Transaksi berhasil dihapus.");
      await loadDashboard();
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Transaksi gagal dihapus.");
    } finally {
      setSaving(false);
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters(draftFilters);
  }

  function clearFilters() {
    setDraftFilters(emptyFilters);
    setFilters(emptyFilters);
  }

  function setThisMonth() {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const value = {
      ...draftFilters,
      date_from: first.toISOString().slice(0, 10),
      date_to: last.toISOString().slice(0, 10),
    };
    setDraftFilters(value);
    setFilters(value);
  }

  function exportCsv() {
    const query = toQuery(filters);
    window.open(
      `${API_BASE}/transactions/export${query ? `?${query}` : ""}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  const performance = summary.profit_deficit_percentage;
  const performanceLabel =
    performance === null ? "Belum tersedia" : `${Math.abs(performance).toLocaleString("id-ID")} %`;
  const performanceNote =
    performance === null
      ? "Tambahkan pendapatan"
      : summary.status === "surplus"
        ? "Surplus dari pendapatan"
        : summary.status === "deficit"
          ? "Defisit dari pendapatan"
          : "Pendapatan dan pengeluaran seimbang";

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div>
          <a className="brand" href="#dashboard" aria-label="Finance Tracker">
            <span className="brand-mark">F</span>
            <span>
              <strong>Finora</strong>
              <small>Finance tracker</small>
            </span>
          </a>

          <nav className="side-nav" aria-label="Navigasi utama">
            <a className="active" href="#dashboard"><span>⌂</span>Ringkasan</a>
            <a href="#transactions"><span>↕</span>Transaksi</a>
            <a href="#analytics"><span>⌁</span>Analisis</a>
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className={`connection-card ${connectionError ? "offline" : "online"}`}>
            <span className="status-dot" />
            <div>
              <strong>{connectionError ? "Backend terputus" : "Backend aktif"}</strong>
              <small>{connectionError ? "Periksa server Laravel" : "Data tersinkron lokal"}</small>
            </div>
          </div>
          <p>Data tersimpan hanya di perangkat ini.</p>
        </div>
      </aside>

      <section className="workspace" id="dashboard">
        <header className="topbar">
          <div>
            <p>{monthFormatter.format(new Date())}</p>
            <h1>Selamat datang kembali 👋</h1>
            <span>Pantau keuanganmu dalam satu tempat.</span>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" onClick={() => void loadDashboard()} aria-label="Muat ulang data" title="Muat ulang">
              ↻
            </button>
            <button className="primary-button" onClick={() => openAdd()}>
              <span>＋</span> Tambah transaksi
            </button>
          </div>
        </header>

        {connectionError && (
          <div className="connection-banner" role="alert">
            <span className="banner-icon">!</span>
            <div>
              <strong>Frontend belum dapat terhubung ke backend Laravel.</strong>
              <p>Pastikan server aktif di {API_BASE} lalu coba lagi.</p>
            </div>
            <button onClick={() => void loadDashboard()}>Coba lagi</button>
          </div>
        )}

        <div className="period-row">
          <div>
            <span className="eyebrow">Ringkasan keuangan</span>
            <strong>{periodLabel}</strong>
          </div>
          <button className="soft-button" onClick={setThisMonth}>Kalender · Bulan ini</button>
        </div>

        <section className={`stats-grid ${loading ? "is-loading" : ""}`} aria-busy={loading}>
          <StatCard
            label="Saldo bersih"
            value={rupiah.format(summary.balance)}
            note={`${summary.transaction_count} transaksi tercatat`}
            tone="balance"
            icon="◈"
          />
          <StatCard
            label="Total pendapatan"
            value={rupiah.format(summary.total_income)}
            note="Akumulasi dana masuk"
            tone="income"
            icon="↗"
          />
          <StatCard
            label="Total pengeluaran"
            value={rupiah.format(summary.total_expense)}
            note="Akumulasi dana keluar"
            tone="expense"
            icon="↘"
          />
          <StatCard
            label={summary.status === "deficit" ? "Defisit" : "Surplus"}
            value={performanceLabel}
            note={performanceNote}
            tone="performance"
            icon="◎"
          />
        </section>

        <section className="analytics-grid" id="analytics">
          <article className="panel cash-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Analisis</span>
                <h2>Arus kas</h2>
              </div>
              <div className="chart-legend">
                <span><i className="income-dot" />Pendapatan</span>
                <span><i className="expense-dot" />Pengeluaran</span>
              </div>
            </div>
            <CashFlowChart trend={summary.trend} />
          </article>

          <article className="panel composition-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Kategori</span>
                <h2>Komposisi pengeluaran</h2>
              </div>
            </div>
            <SpendingComposition summary={summary} />
          </article>
        </section>

        <section className="panel transaction-panel" id="transactions">
          <div className="transaction-heading">
            <div>
              <span className="eyebrow">Aktivitas</span>
              <h2>Riwayat transaksi</h2>
              <p>{dashboard.transactions.length} data sesuai filter</p>
            </div>
            <button className="outline-button" onClick={exportCsv} disabled={!dashboard.transactions.length}>
              ⇩ Ekspor CSV
            </button>
          </div>

          <form className="filter-bar" onSubmit={applyFilters}>
            <label className="search-field">
              <span>⌕</span>
              <input
                type="search"
                placeholder="Cari deskripsi atau kategori..."
                value={draftFilters.search}
                onChange={(event) => setDraftFilters({ ...draftFilters, search: event.target.value })}
              />
            </label>
            <select
              aria-label="Filter jenis transaksi"
              value={draftFilters.type}
              onChange={(event) => setDraftFilters({ ...draftFilters, type: event.target.value as Filters["type"] })}
            >
              <option value="">Semua jenis</option>
              <option value="income">Pendapatan</option>
              <option value="expense">Pengeluaran</option>
            </select>
            <select
              aria-label="Filter kategori"
              value={draftFilters.category}
              onChange={(event) => setDraftFilters({ ...draftFilters, category: event.target.value })}
            >
              <option value="">Semua kategori</option>
              {filterCategoryOptions.map((category) => <option key={category}>{category}</option>)}
            </select>
            <label className="date-field">
              <span>Dari</span>
              <input
                type="date"
                value={draftFilters.date_from}
                onChange={(event) => setDraftFilters({ ...draftFilters, date_from: event.target.value })}
              />
            </label>
            <label className="date-field">
              <span>Sampai</span>
              <input
                type="date"
                value={draftFilters.date_to}
                onChange={(event) => setDraftFilters({ ...draftFilters, date_to: event.target.value })}
              />
            </label>
            <button className="filter-button" type="submit">Terapkan</button>
            {Object.values(filters).some(Boolean) && (
              <button className="clear-button" type="button" onClick={clearFilters}>Reset</button>
            )}
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Transaksi</th>
                  <th>Kategori</th>
                  <th>Tanggal</th>
                  <th>Metode</th>
                  <th className="amount-cell">Nominal</th>
                  <th><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {dashboard.transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>
                      <div className="transaction-name">
                        <span className={`transaction-icon ${transaction.type}`}>
                          {transaction.type === "income" ? "↗" : "↘"}
                        </span>
                        <div>
                          <strong>{transaction.description || transaction.category}</strong>
                          <small>#{String(transaction.id).padStart(4, "0")}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`category-pill ${categoryTone(transaction.category)}`}>
                        <i>{initials(transaction.category)}</i>{transaction.category}
                      </span>
                    </td>
                    <td>{formatDate(transaction.transaction_date)}</td>
                    <td>{transaction.payment_method || "—"}</td>
                    <td className={`amount-cell amount-${transaction.type}`}>
                      {transaction.type === "income" ? "+" : "−"}{rupiah.format(transaction.amount)}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button onClick={() => openEdit(transaction)} aria-label={`Edit ${transaction.description || transaction.category}`}>✎</button>
                        <button className="delete-action" onClick={() => setDeleting(transaction)} aria-label={`Hapus ${transaction.description || transaction.category}`}>⌫</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!loading && !dashboard.transactions.length && (
              <div className="table-empty">
                <span>↕</span>
                <strong>Belum ada transaksi</strong>
                <p>Catat pendapatan atau pengeluaran untuk memulai.</p>
                <button onClick={() => openAdd()}>Tambah transaksi pertama</button>
              </div>
            )}

            {loading && (
              <div className="table-loading">
                <span /><span /><span />
              </div>
            )}
          </div>
        </section>

        <footer>
          <span>Finora · Personal Finance Tracker</span>
          <span>Berjalan secara lokal tanpa login</span>
        </footer>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setModalOpen(false);
        }}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="transaction-modal-title">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">{editing ? "Perbarui data" : "Catat aktivitas"}</span>
                <h2 id="transaction-modal-title">{editing ? "Edit transaksi" : "Tambah transaksi"}</h2>
              </div>
              <button onClick={() => setModalOpen(false)} disabled={saving} aria-label="Tutup formulir">×</button>
            </div>

            <form onSubmit={saveTransaction}>
              <div className="type-switch" role="group" aria-label="Jenis transaksi">
                <button type="button" className={form.type === "income" ? "active income" : ""} onClick={() => updateType("income")}>↗ Pendapatan</button>
                <button type="button" className={form.type === "expense" ? "active expense" : ""} onClick={() => updateType("expense")}>↘ Pengeluaran</button>
              </div>

              <label className="form-field amount-input">
                <span>Nominal</span>
                <div><b>Rp</b><input autoFocus inputMode="numeric" type="number" min="1" step="1" placeholder="0" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required /></div>
              </label>

              <div className="form-grid">
                <label className="form-field">
                  <span>Tanggal</span>
                  <input type="date" value={form.transaction_date} onChange={(event) => setForm({ ...form, transaction_date: event.target.value })} required />
                </label>
                <label className="form-field">
                  <span>Kategori</span>
                  <input list="category-options" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="Pilih atau tulis kategori" required />
                  <datalist id="category-options">
                    {categoryOptions.map((category) => <option key={category} value={category} />)}
                  </datalist>
                </label>
              </div>

              <label className="form-field">
                <span>Deskripsi <small>opsional</small></span>
                <input type="text" maxLength={120} placeholder="Contoh: Belanja kebutuhan mingguan" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </label>

              <label className="form-field">
                <span>Metode pembayaran <small>opsional</small></span>
                <select value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })}>
                  <option value="">Tidak dicatat</option>
                  <option>Transfer Bank</option>
                  <option>Tunai</option>
                  <option>Kartu Debit</option>
                  <option>Kartu Kredit</option>
                  <option>E-Wallet</option>
                  <option>Lainnya</option>
                </select>
              </label>

              {formError && <div className="form-error" role="alert">{formError}</div>}

              <div className="modal-actions">
                <button type="button" className="cancel-button" onClick={() => setModalOpen(false)} disabled={saving}>Batal</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Menyimpan..." : editing ? "Simpan perubahan" : "Tambah transaksi"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleting && (
        <div className="modal-backdrop" role="presentation">
          <section className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title">
            <span className="danger-icon">⌫</span>
            <h2 id="delete-title">Hapus transaksi?</h2>
            <p>
              <strong>{deleting.description || deleting.category}</strong> senilai {rupiah.format(deleting.amount)} akan dihapus permanen.
            </p>
            <div className="modal-actions">
              <button className="cancel-button" onClick={() => setDeleting(null)} disabled={saving}>Batal</button>
              <button className="danger-button" onClick={() => void deleteTransaction()} disabled={saving}>{saving ? "Menghapus..." : "Ya, hapus"}</button>
            </div>
          </section>
        </div>
      )}

      {toast && <div className="toast" role="status"><span>✓</span>{toast}</div>}
    </main>
  );
}
