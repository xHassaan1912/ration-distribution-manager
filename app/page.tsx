"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AREAS,
  ITEMS,
  PACKAGES,
  createRationDesk,
  formatMonthlyReportCsv,
  maskCnic,
  type DistributionRecord,
  type Family,
  type Item,
  type Status,
} from "../lib/ration-desk";

const STORAGE_KEY = "ration-desk-data";

type ActiveTab = "families" | "stock" | "distribution" | "report";
type FilterStatus = "all" | Status;

type Feedback =
  | { type: "error"; message: string }
  | { type: Status; message: string }
  | null;

type StockFeedback =
  | { type: "error"; message: string }
  | { type: "success"; message: string }
  | null;

type DistributionFeedback =
  | { type: "error"; message: string }
  | {
      type: "success";
      slip: string;
      maskedCnic: string;
      packageLabel: string;
      date: string;
    }
  | null;

type SavedDataShape = {
  families?: Family[];
  distributions?: DistributionRecord[];
};

const ITEM_META: Record<Item, { label: string; unit: string }> = {
  flour: { label: "Flour", unit: "kg" },
  rice: { label: "Rice", unit: "kg" },
  sugar: { label: "Sugar", unit: "kg" },
  oil: { label: "Oil", unit: "litres" },
  daal: { label: "Daal", unit: "kg" },
};

function formatCnicInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

function formatPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

function statusLabel(status: Status): string {
  if (status === "eligible") return "Eligible";
  if (status === "review") return "Review";
  return "Not Eligible";
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function extractFamilies(data: unknown): Family[] {
  if (!data || typeof data !== "object") return [];
  const parsed = data as SavedDataShape;
  return Array.isArray(parsed.families) ? parsed.families : [];
}

function extractDistributions(data: unknown): DistributionRecord[] {
  if (!data || typeof data !== "object") return [];
  const parsed = data as SavedDataShape;
  return Array.isArray(parsed.distributions) ? parsed.distributions : [];
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function packageSizeLabel(pkg: Record<Item, number>): "Small" | "Large" {
  return pkg.flour === PACKAGES.large.flour ? "Large" : "Small";
}

export default function Home() {
  const [desk, setDesk] = useState(() => createRationDesk());
  const [activeTab, setActiveTab] = useState<ActiveTab>("families");
  const [families, setFamilies] = useState<Family[]>([]);
  const [stock, setStock] = useState<Record<Item, number>>(() => createRationDesk().getStock());
  const [lowStockItems, setLowStockItems] = useState<Item[]>(() =>
    createRationDesk().getLowStockItems()
  );
  const [distributions, setDistributions] = useState<DistributionRecord[]>([]);

  const [name, setName] = useState("");
  const [cnic, setCnic] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState<string>(AREAS[0]);
  const [members, setMembers] = useState("");
  const [income, setIncome] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const [stockItem, setStockItem] = useState<Item>(ITEMS[0]);
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockFeedback, setStockFeedback] = useState<StockFeedback>(null);

  const [distCnic, setDistCnic] = useState("");
  const [distDate, setDistDate] = useState("");
  const [distFeedback, setDistFeedback] = useState<DistributionFeedback>(null);

  const [reportMonth, setReportMonth] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");

  useEffect(() => {
    const today = getTodayIsoDate();
    setDistDate(today);
    setReportMonth(today.slice(0, 7));
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      const restored = createRationDesk(saved);
      const restoredData = restored.getData();
      setDesk(restored);
      setFamilies(extractFamilies(restoredData));
      setStock(restored.getStock());
      setLowStockItems(restored.getLowStockItems());
      setDistributions(extractDistributions(restoredData));
    } catch {
      // Ignore corrupted localStorage data and start with an empty desk
    }
  }, []);

  function persistDeskData(data: unknown) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedMembers = members.trim() === "" ? NaN : Number(members);
    const parsedIncome = income.trim() === "" ? NaN : Number(income);
    const cleanPhone = phone.replace(/-/g, "");

    const result = desk.registerFamily({
      name,
      cnic,
      phone: cleanPhone,
      area,
      members: parsedMembers,
      income: parsedIncome,
    });

    if (!result.ok) {
      setFeedback({ type: "error", message: result.error });
      return;
    }

    const updatedData = desk.getData();
    persistDeskData(updatedData);

    setFamilies(extractFamilies(updatedData));
    setFeedback({
      type: result.status,
      message: `Family registered (${maskCnic(cnic)}). Status: ${statusLabel(result.status)}.`,
    });

    setName("");
    setCnic("");
    setPhone("");
    setArea(AREAS[0]);
    setMembers("");
    setIncome("");
  }

  function handleAddStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedQuantity = stockQuantity.trim() === "" ? NaN : Number(stockQuantity);
    const result = desk.addStock(stockItem, parsedQuantity);

    if (!result.ok) {
      setStockFeedback({ type: "error", message: result.error });
      return;
    }

    persistDeskData(desk.getData());
    setStock(desk.getStock());
    setLowStockItems(desk.getLowStockItems());

    const meta = ITEM_META[stockItem];
    setStockFeedback({
      type: "success",
      message: `Added ${parsedQuantity} ${meta.unit} of ${meta.label}. Current stock: ${desk.getStock()[stockItem]} ${meta.unit}.`,
    });
    setStockQuantity("");
  }

  function handleDistribute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = desk.distribute(distCnic, distDate);
    if (!result.ok) {
      setDistFeedback({ type: "error", message: result.error });
      return;
    }

    const updatedData = desk.getData();
    persistDeskData(updatedData);
    setStock(desk.getStock());
    setLowStockItems(desk.getLowStockItems());
    setDistributions(extractDistributions(updatedData));

    setDistFeedback({
      type: "success",
      slip: result.slip,
      maskedCnic: maskCnic(distCnic),
      packageLabel: packageSizeLabel(result.package),
      date: distDate,
    });
    setDistCnic("");
  }

  const monthlyReport = desk.getMonthlyReport(reportMonth);
  const totalStockUnitsUsed = ITEMS.reduce(
    (sum, item) => sum + monthlyReport.stockUsed[item],
    0
  );

  function handleDownloadCsv() {
    const csv = formatMonthlyReportCsv(reportMonth, monthlyReport, families);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ration-report-${reportMonth || "monthly"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const eligibleCount = families.filter((f) => f.status === "eligible").length;
  const reviewCount = families.filter((f) => f.status === "review").length;
  const notEligibleCount = families.filter((f) => f.status === "not_eligible").length;

  const filteredFamilies = families.filter((family) => {
    const matchesStatus = statusFilter === "all" || family.status === statusFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery =
      query === "" ||
      family.name.toLowerCase().includes(query) ||
      family.area.toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  return (
    <>
      <div className="top-stripe" />
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L3 7v10l9 5 9-5V7l-9-5z" />
                <path d="M12 22V12" />
                <path d="M3 7l9 5 9-5" />
              </svg>
            </div>
            <div>
              <h1 className="brand-title">
                Ration <span>Desk</span>
              </h1>
              <p className="brand-subtitle">Karachi Welfare Distribution Portal</p>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Desk modules">
            <button
              type="button"
              className={`nav-tab ${activeTab === "families" ? "nav-tab-active" : ""}`}
              onClick={() => setActiveTab("families")}
            >
              Families
              <span className="nav-tab-count">{families.length}</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === "stock" ? "nav-tab-active" : ""}`}
              onClick={() => setActiveTab("stock")}
            >
              Stock
              {lowStockItems.length > 0 && (
                <span className="nav-tab-alert" title="Items running low">
                  {lowStockItems.length} low
                </span>
              )}
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === "distribution" ? "nav-tab-active" : ""}`}
              onClick={() => setActiveTab("distribution")}
            >
              Distribution
              <span className="nav-tab-count">{distributions.length}</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === "report" ? "nav-tab-active" : ""}`}
              onClick={() => setActiveTab("report")}
            >
              Report
            </button>
          </nav>
        </div>
      </header>

      <main className="container">
        {activeTab === "families" ? (
          <>
        <section className="stats-grid" aria-label="Family summary">
          <div className="stat-card">
            <p className="stat-label">Total Families</p>
            <p className="stat-value">{families.length}</p>
          </div>
          <div className="stat-card stat-card-green">
            <p className="stat-label">Eligible</p>
            <p className="stat-value">{eligibleCount}</p>
          </div>
          <div className="stat-card stat-card-amber">
            <p className="stat-label">Supervisor Review</p>
            <p className="stat-value">{reviewCount}</p>
          </div>
          <div className="stat-card stat-card-red">
            <p className="stat-label">Not Eligible</p>
            <p className="stat-value">{notEligibleCount}</p>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2>Register a Family</h2>
              <p>Enter household details to verify eligibility for monthly ration.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="name">Head of Family Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="e.g. Tariq Mahmood"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="cnic">CNIC</label>
                <input
                  id="cnic"
                  type="text"
                  inputMode="numeric"
                  placeholder="42101-1234567-1"
                  value={cnic}
                  onChange={(e) => setCnic(formatCnicInput(e.target.value))}
                />
              </div>

              <div className="field">
                <label htmlFor="phone">Phone Number</label>
                <input
                  id="phone"
                  type="text"
                  inputMode="numeric"
                  placeholder="0300-1234567"
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                />
              </div>

              <div className="field">
                <label htmlFor="area">Area</label>
                <select
                  id="area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                >
                  {AREAS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="members">Family Members</label>
                <input
                  id="members"
                  type="number"
                  min={1}
                  max={20}
                  step={1}
                  placeholder="1 to 20"
                  value={members}
                  onChange={(e) => setMembers(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="income">Monthly Family Income (Rs)</label>
                <input
                  id="income"
                  type="number"
                  min={1000}
                  step={1}
                  placeholder="e.g. 24000"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn-primary">
                Register Family
              </button>
            </div>

            {feedback && (
              <div
                role="status"
                className={`banner ${
                  feedback.type === "error"
                    ? "banner-error"
                    : `banner-${feedback.type}`
                }`}
              >
                {feedback.message}
              </div>
            )}
          </form>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2>Registered Families</h2>
              <p>CNIC numbers are automatically masked for privacy.</p>
            </div>
          </div>

          <div className="toolbar">
            <input
              type="search"
              className="search-input"
              placeholder="Search by name or area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div className="filter-pills" role="group" aria-label="Filter by status">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "eligible", label: "Eligible" },
                  { id: "review", label: "Review" },
                  { id: "not_eligible", label: "Not Eligible" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`filter-pill ${
                    statusFilter === tab.id ? "filter-pill-active" : ""
                  }`}
                  onClick={() => setStatusFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredFamilies.length === 0 ? (
            <p className="empty-state">
              {families.length === 0
                ? "No families registered yet. Use the form above to add the first family."
                : "No registered families match your current filter."}
            </p>
          ) : (
            <div className="table-wrap">
              <table className="families-table">
                <thead>
                  <tr>
                    <th>Head of Family</th>
                    <th>CNIC</th>
                    <th>Phone</th>
                    <th>Area</th>
                    <th>Members</th>
                    <th>Monthly Income</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFamilies.map((family) => (
                    <tr key={family.cnic}>
                      <td>
                        <div className="name-cell">
                          <span className="avatar" aria-hidden="true">
                            {getInitials(family.name)}
                          </span>
                          <span>{family.name}</span>
                        </div>
                      </td>
                      <td>
                        <span className="cnic-chip">{maskCnic(family.cnic)}</span>
                      </td>
                      <td className="mono">{formatPhoneInput(family.phone)}</td>
                      <td>
                        <span className="area-tag">{family.area}</span>
                      </td>
                      <td>{family.members}</td>
                      <td>Rs {family.income.toLocaleString()}</td>
                      <td>
                        <span className={`badge badge-${family.status}`}>
                          {statusLabel(family.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
          </>
        ) : activeTab === "stock" ? (
          <>
            {lowStockItems.length > 0 && (
              <div className="low-stock-banner" role="alert">
                <strong>Low Stock Alert:</strong>{" "}
                {lowStockItems.map((item) => ITEM_META[item].label).join(", ")}{" "}
                {lowStockItems.length === 1 ? "is" : "are"} running low (at or below 1 Large
                package). Restock before distribution day.
              </div>
            )}

            <section className="stock-grid" aria-label="Live ration stock">
              {ITEMS.map((item) => {
                const isLow = lowStockItems.includes(item);
                const meta = ITEM_META[item];
                return (
                  <div
                    key={item}
                    className={`stock-card ${isLow ? "stock-card-low" : "stock-card-healthy"}`}
                  >
                    <div className="stock-card-top">
                      <p className="stock-item-name">{meta.label}</p>
                      <span className={`badge ${isLow ? "badge-low" : "badge-healthy"}`}>
                        {isLow ? "Low Stock" : "Healthy"}
                      </span>
                    </div>
                    <p className="stock-quantity">
                      {stock[item].toLocaleString()}{" "}
                      <span className="stock-unit">{meta.unit}</span>
                    </p>
                    <p className="stock-threshold">
                      Low threshold: &le; {PACKAGES.large[item]} {meta.unit}
                    </p>
                  </div>
                );
              })}
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2>Add Incoming Stock</h2>
                  <p>Record new ration supplies as they arrive at the desk.</p>
                </div>
              </div>

              <form onSubmit={handleAddStock} noValidate>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="stock-item">Ration Item</label>
                    <select
                      id="stock-item"
                      value={stockItem}
                      onChange={(e) => setStockItem(e.target.value as Item)}
                    >
                      {ITEMS.map((item) => (
                        <option key={item} value={item}>
                          {ITEM_META[item].label} ({ITEM_META[item].unit})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="stock-quantity">
                      Quantity ({ITEM_META[stockItem].unit})
                    </label>
                    <input
                      id="stock-quantity"
                      type="number"
                      min={1}
                      step={1}
                      placeholder="e.g. 50"
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn-primary">
                    Add Stock
                  </button>
                </div>

                {stockFeedback && (
                  <div
                    role="status"
                    className={`banner ${
                      stockFeedback.type === "error" ? "banner-error" : "banner-eligible"
                    }`}
                  >
                    {stockFeedback.message}
                  </div>
                )}
              </form>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2>Ration Package Guide</h2>
                  <p>Standard monthly quantities issued per family based on household size.</p>
                </div>
              </div>

              <div className="table-wrap">
                <table className="families-table">
                  <thead>
                    <tr>
                      <th>Package</th>
                      <th>Family Size</th>
                      <th>Flour (kg)</th>
                      <th>Rice (kg)</th>
                      <th>Sugar (kg)</th>
                      <th>Oil (litres)</th>
                      <th>Daal (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <span className="area-tag">Small</span>
                      </td>
                      <td>1 to 4 members</td>
                      <td>{PACKAGES.small.flour}</td>
                      <td>{PACKAGES.small.rice}</td>
                      <td>{PACKAGES.small.sugar}</td>
                      <td>{PACKAGES.small.oil}</td>
                      <td>{PACKAGES.small.daal}</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="area-tag area-tag-green">Large</span>
                      </td>
                      <td>5 or more members</td>
                      <td>{PACKAGES.large.flour}</td>
                      <td>{PACKAGES.large.rice}</td>
                      <td>{PACKAGES.large.sugar}</td>
                      <td>{PACKAGES.large.oil}</td>
                      <td>{PACKAGES.large.daal}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : activeTab === "distribution" ? (
          <>
            {lowStockItems.length > 0 && (
              <div className="low-stock-banner" role="alert">
                <strong>Low Stock Alert:</strong>{" "}
                {lowStockItems.map((item) => ITEM_META[item].label).join(", ")}{" "}
                {lowStockItems.length === 1 ? "is" : "are"} running low. Make sure enough stock is
                available before handing out ration.
              </div>
            )}

            <section className="card">
              <div className="card-header">
                <div>
                  <h2>Distribute Monthly Ration</h2>
                  <p>
                    Enter an eligible family&apos;s CNIC and distribution date to issue their monthly
                    package and slip number.
                  </p>
                </div>
              </div>

              <form onSubmit={handleDistribute} noValidate>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="dist-cnic">Family CNIC</label>
                    <input
                      id="dist-cnic"
                      type="text"
                      inputMode="numeric"
                      placeholder="42101-1234567-1"
                      value={distCnic}
                      onChange={(e) => setDistCnic(formatCnicInput(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="dist-date">Distribution Date</label>
                    <input
                      id="dist-date"
                      type="date"
                      value={distDate}
                      onChange={(e) => setDistDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn-primary">
                    Hand Out Ration
                  </button>
                </div>

                {distFeedback &&
                  (distFeedback.type === "error" ? (
                    <div role="status" className="banner banner-error">
                      {distFeedback.message}
                    </div>
                  ) : (
                    <div role="status" className="banner banner-eligible">
                      <span>
                        Ration issued! Slip{" "}
                        <strong className="slip-inline">{distFeedback.slip}</strong> for{" "}
                        {distFeedback.maskedCnic} ({distFeedback.packageLabel} package on{" "}
                        {distFeedback.date}).
                      </span>
                    </div>
                  ))}
              </form>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2>Recent Distributions</h2>
                  <p>Every issued ration slip with masked CNICs for privacy.</p>
                </div>
              </div>

              {distributions.length === 0 ? (
                <p className="empty-state">
                  No ration has been distributed yet. Use the form above to issue the first slip.
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="families-table">
                    <thead>
                      <tr>
                        <th>Slip No.</th>
                        <th>Date</th>
                        <th>Head of Family</th>
                        <th>CNIC</th>
                        <th>Area</th>
                        <th>Package</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...distributions].reverse().map((record) => {
                        const fam = families.find((f) => f.cnic === record.cnic);
                        const pkgLabel = packageSizeLabel(record.package);
                        return (
                          <tr key={record.slip}>
                            <td>
                              <span className="slip-chip">{record.slip}</span>
                            </td>
                            <td className="mono">{record.date}</td>
                            <td>{fam ? fam.name : "Registered Family"}</td>
                            <td>
                              <span className="cnic-chip">{maskCnic(record.cnic)}</span>
                            </td>
                            <td>
                              <span className="area-tag">{fam ? fam.area : "—"}</span>
                            </td>
                            <td>
                              <span
                                className={`area-tag ${
                                  pkgLabel === "Large" ? "area-tag-green" : ""
                                }`}
                              >
                                {pkgLabel}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <section className="card">
              <div className="report-controls">
                <div>
                  <h2>Monthly Ration Report</h2>
                  <p>View families served, area totals, stock usage, and unserved eligible families.</p>
                </div>

                <div className="report-actions">
                  <div className="field report-month-field">
                    <label htmlFor="report-month">Select Month</label>
                    <input
                      id="report-month"
                      type="month"
                      value={reportMonth}
                      onChange={(e) => setReportMonth(e.target.value)}
                    />
                  </div>
                  <button type="button" className="btn-primary" onClick={handleDownloadCsv}>
                    Download CSV
                  </button>
                </div>
              </div>
            </section>

            <section className="stats-grid" aria-label="Monthly report summary">
              <div className="stat-card stat-card-green">
                <p className="stat-label">Families Served ({reportMonth || "—"})</p>
                <p className="stat-value">{monthlyReport.familiesServed}</p>
              </div>
              <div className="stat-card stat-card-amber">
                <p className="stat-label">Eligible Not Served</p>
                <p className="stat-value">{monthlyReport.notServed.length}</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Total Stock Units Used</p>
                <p className="stat-value">{totalStockUnitsUsed}</p>
              </div>
            </section>

            <div className="report-grid">
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2>Families Served by Area</h2>
                    <p>Every Karachi area is listed, including areas with 0.</p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="families-table">
                    <thead>
                      <tr>
                        <th>Area</th>
                        <th>Families Served</th>
                      </tr>
                    </thead>
                    <tbody>
                      {AREAS.map((areaName) => (
                        <tr key={areaName}>
                          <td>
                            <span className="area-tag">{areaName}</span>
                          </td>
                          <td>
                            <strong>{monthlyReport.byArea[areaName]}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="card">
                <div className="card-header">
                  <div>
                    <h2>Stock Used This Month</h2>
                    <p>Total quantity distributed for each of the 5 ration items.</p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="families-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Quantity Used</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ITEMS.map((item) => (
                        <tr key={item}>
                          <td>{ITEM_META[item].label}</td>
                          <td>
                            <strong>
                              {monthlyReport.stockUsed[item]} {ITEM_META[item].unit}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2>Eligible Families Not Served ({reportMonth || "—"})</h2>
                  <p>Listed in registration order with masked CNICs for follow-up.</p>
                </div>
              </div>

              {monthlyReport.notServed.length === 0 ? (
                <p className="empty-state">
                  {eligibleCount === 0
                    ? "No eligible families are registered yet."
                    : "All registered eligible families have received ration for this month."}
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="families-table">
                    <thead>
                      <tr>
                        <th>Head of Family</th>
                        <th>CNIC</th>
                        <th>Phone</th>
                        <th>Area</th>
                        <th>Members</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyReport.notServed.map((cnicKey) => {
                        const fam = families.find((f) => f.cnic === cnicKey);
                        return (
                          <tr key={cnicKey}>
                            <td>
                              <div className="name-cell">
                                <span className="avatar" aria-hidden="true">
                                  {getInitials(fam ? fam.name : "?")}
                                </span>
                                <span>{fam ? fam.name : "Eligible Family"}</span>
                              </div>
                            </td>
                            <td>
                              <span className="cnic-chip">{maskCnic(cnicKey)}</span>
                            </td>
                            <td className="mono">{fam ? formatPhoneInput(fam.phone) : "—"}</td>
                            <td>
                              <span className="area-tag">{fam ? fam.area : "—"}</span>
                            </td>
                            <td>{fam ? fam.members : "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
