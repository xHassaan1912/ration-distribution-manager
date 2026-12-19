"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  DEFAULT_STAFF_PERMISSIONS,
  canAccessModule,
  canManageStaff,
  canReviewFamilies,
  type DeskUser,
  type ReviewDecision,
  type SafeFamilyView,
  type StaffPermissions,
} from "../lib/access-control";
import {
  AREAS,
  ITEMS,
  PACKAGES,
  type Area,
  type Item,
  type Status,
} from "../lib/ration-desk";
import { authClient } from "./_client/auth-client";

type ActiveTab = "families" | "stock" | "distribution" | "report" | "review" | "admin";
type FilterStatus = "all" | Status;
type AuthMode = "signin" | "signup";

type MeResponse = {
  ok: boolean;
  configured: { database: boolean; neonAuth: boolean };
  status?: "unconfigured" | "unauthenticated" | "not_invited" | "authenticated";
  user?: DeskUser;
  email?: string;
  name?: string;
  error?: string;
};

type SafeDistributionView = {
  slip: string;
  date: string;
  month: string;
  package: Record<Item, number>;
  familyName: string;
  area: string;
  maskedCnic: string;
  canRevealCnic: boolean;
  fullCnic?: string;
};

type SafeReportView = {
  month: string;
  familiesServed: number;
  byArea: Record<Area, number>;
  stockUsed: Record<Item, number>;
  notServed: SafeFamilyView[];
  csv: string;
};

type Feedback =
  | { type: "error"; message: string }
  | { type: Status; message: string }
  | null;

type SimpleFeedback =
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

const ITEM_META: Record<Item, { label: string; unit: string }> = {
  flour: { label: "Flour", unit: "kg" },
  rice: { label: "Rice", unit: "kg" },
  sugar: { label: "Sugar", unit: "kg" },
  oil: { label: "Oil", unit: "litres" },
  daal: { label: "Daal", unit: "kg" },
};

const PERMISSION_LABELS: { key: keyof StaffPermissions; label: string }[] = [
  { key: "families", label: "Families" },
  { key: "stock", label: "Stock" },
  { key: "distribution", label: "Distribution" },
  { key: "report", label: "Monthly Report" },
  { key: "viewFullCnic", label: "Reveal Full CNIC" },
];

const EMPTY_STOCK: Record<Item, number> = {
  flour: 0,
  rice: 0,
  sugar: 0,
  oil: 0,
  daal: 0,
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

function getAvailableTabs(user: DeskUser): ActiveTab[] {
  const tabs: ActiveTab[] = [];
  if (canAccessModule(user, "families")) tabs.push("families");
  if (canAccessModule(user, "stock")) tabs.push("stock");
  if (canAccessModule(user, "distribution")) tabs.push("distribution");
  if (canAccessModule(user, "report")) tabs.push("report");
  if (canReviewFamilies(user)) tabs.push("review");
  if (canManageStaff(user)) tabs.push("admin");
  return tabs;
}

export default function Home() {
  const [authStatus, setAuthStatus] = useState<
    "loading" | "unconfigured" | "unauthenticated" | "not_invited" | "authenticated"
  >("loading");
  const [configured, setConfigured] = useState({ database: false, neonAuth: false });
  const [currentUser, setCurrentUser] = useState<DeskUser | null>(null);
  const [uninvitedEmail, setUninvitedEmail] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  // Login / Sign up form state
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Portal state
  const [activeTab, setActiveTab] = useState<ActiveTab>("families");
  const [families, setFamilies] = useState<SafeFamilyView[]>([]);
  const [stock, setStock] = useState<Record<Item, number>>(EMPTY_STOCK);
  const [lowStockItems, setLowStockItems] = useState<Item[]>([]);
  const [distributions, setDistributions] = useState<SafeDistributionView[]>([]);
  const [report, setReport] = useState<SafeReportView | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  // Families form
  const [name, setName] = useState("");
  const [cnic, setCnic] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState<string>(AREAS[0]);
  const [members, setMembers] = useState("");
  const [income, setIncome] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");

  // Stock form
  const [stockItem, setStockItem] = useState<Item>(ITEMS[0]);
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockFeedback, setStockFeedback] = useState<SimpleFeedback>(null);

  // Distribution form
  const [distCnic, setDistCnic] = useState("");
  const [distDate, setDistDate] = useState("");
  const [distFeedback, setDistFeedback] = useState<DistributionFeedback>(null);

  // Report filter
  const [reportMonth, setReportMonth] = useState("");

  // Supervisor Review Queue state (Admin-only)
  const [reviewFeedback, setReviewFeedback] = useState<SimpleFeedback>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Admin portal state
  const [teamUsers, setTeamUsers] = useState<DeskUser[]>([]);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffPerms, setNewStaffPerms] = useState<StaffPermissions>({
    ...DEFAULT_STAFF_PERMISSIONS,
  });
  const [adminFeedback, setAdminFeedback] = useState<SimpleFeedback>(null);

  const loadDeskData = useCallback(async (monthValue: string) => {
    try {
      const query = monthValue ? `?month=${encodeURIComponent(monthValue)}` : "";
      const res = await fetch(`/api/desk${query}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok) return;
      setFamilies(Array.isArray(data.families) ? data.families : []);
      if (data.stock) setStock(data.stock);
      setLowStockItems(Array.isArray(data.lowStockItems) ? data.lowStockItems : []);
      setDistributions(Array.isArray(data.distributions) ? data.distributions : []);
      setReport(data.report ?? null);
    } catch {
      // Ignore transient network errors while refreshing
    }
  }, []);

  const loadTeamUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok && Array.isArray(data.users)) {
        setTeamUsers(data.users);
      }
    } catch {
      // Ignore transient network errors while refreshing
    }
  }, []);

  const loadSession = useCallback(
    async (monthValue: string) => {
      setAuthStatus("loading");
      setAuthError(null);
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        const data = (await res.json()) as MeResponse;
        setConfigured(data.configured ?? { database: false, neonAuth: false });

        if (!data.ok && data.error) {
          setAuthError(data.error);
          setAuthStatus("unauthenticated");
          return;
        }

        if (data.status === "unconfigured") {
          setCurrentUser(null);
          setAuthStatus("unconfigured");
          return;
        }
        if (data.status === "not_invited") {
          setCurrentUser(null);
          setUninvitedEmail(data.email ?? "");
          setAuthStatus("not_invited");
          return;
        }
        if (data.status === "authenticated" && data.user) {
          setCurrentUser(data.user);
          setAuthStatus("authenticated");
          const allowedTabs = getAvailableTabs(data.user);
          if (allowedTabs.length > 0) {
            setActiveTab((prev) => (allowedTabs.includes(prev) ? prev : allowedTabs[0]));
          }
          await loadDeskData(monthValue);
          if (canManageStaff(data.user)) {
            await loadTeamUsers();
          }
          return;
        }

        setCurrentUser(null);
        setAuthStatus("unauthenticated");
      } catch {
        setAuthError("Unable to reach the server. Please try again.");
        setAuthStatus("unauthenticated");
      }
    },
    [loadDeskData, loadTeamUsers]
  );

  useEffect(() => {
    const today = getTodayIsoDate();
    const currentMonth = today.slice(0, 7);
    setDistDate(today);
    setReportMonth(currentMonth);
    void loadSession(currentMonth);
  }, [loadSession]);

  useEffect(() => {
    if (authStatus === "authenticated" && reportMonth) {
      void loadDeskData(reportMonth);
    }
  }, [authStatus, reportMonth, loadDeskData]);

  function toggleRevealCnic(key: string) {
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);

    try {
      if (authMode === "signup") {
        const { error } = await authClient.signUp.email({
          email: authEmail.trim(),
          password: authPassword,
          name: authName.trim() || authEmail.trim().split("@")[0],
        });
        if (error) {
          setAuthError(error.message || "Could not create account.");
          return;
        }
      } else {
        const { error } = await authClient.signIn.email({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) {
          setAuthError(error.message || "Invalid email or password.");
          return;
        }
      }

      setAuthPassword("");
      await loadSession(reportMonth || getTodayIsoDate().slice(0, 7));
    } catch {
      setAuthError("Authentication request failed. Check your Neon Auth setup.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleSignOut() {
    try {
      await authClient.signOut();
    } catch {
      // Clear local UI state even if the dev server restarted or network dropped
    } finally {
      setCurrentUser(null);
      setFamilies([]);
      setDistributions([]);
      setTeamUsers([]);
      setRevealedKeys({});
      setAuthStatus("unauthenticated");
    }
  }

  async function handleRegisterFamily(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const parsedMembers = members.trim() === "" ? NaN : Number(members);
    const parsedIncome = income.trim() === "" ? NaN : Number(income);
    const cleanPhone = phone.replace(/-/g, "");

    try {
      const res = await fetch("/api/families", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          cnic,
          phone: cleanPhone,
          area,
          members: parsedMembers,
          income: parsedIncome,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setFeedback({ type: "error", message: data.error || "Could not register family." });
        return;
      }

      setFeedback({
        type: data.status as Status,
        message: `Family registered (${data.maskedCnic}). Status: ${statusLabel(data.status)}.`,
      });
      setName("");
      setCnic("");
      setPhone("");
      setArea(AREAS[0]);
      setMembers("");
      setIncome("");
      await loadDeskData(reportMonth);
    } catch {
      setFeedback({
        type: "error",
        message: "Could not reach the server. Check your connection and make sure npm run dev is running.",
      });
    }
  }

  async function handleAddStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStockFeedback(null);

    const parsedQuantity = stockQuantity.trim() === "" ? NaN : Number(stockQuantity);
    try {
      const res = await fetch("/api/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item: stockItem, quantity: parsedQuantity }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStockFeedback({ type: "error", message: data.error || "Could not add stock." });
        return;
      }

      setStock(data.stock);
      setLowStockItems(data.lowStockItems);
      const meta = ITEM_META[stockItem];
      setStockFeedback({
        type: "success",
        message: `Added ${parsedQuantity} ${meta.unit} of ${meta.label}. Current stock: ${data.stock[stockItem]} ${meta.unit}.`,
      });
      setStockQuantity("");
    } catch {
      setStockFeedback({
        type: "error",
        message: "Could not reach the server. Check your connection and make sure npm run dev is running.",
      });
    }
  }

  async function handleDistribute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDistFeedback(null);

    try {
      const res = await fetch("/api/distribute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cnic: distCnic, date: distDate }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setDistFeedback({ type: "error", message: data.error || "Distribution refused." });
        return;
      }

      setDistFeedback({
        type: "success",
        slip: data.slip,
        maskedCnic: data.maskedCnic,
        packageLabel: packageSizeLabel(data.package),
        date: distDate,
      });
      setDistCnic("");
      await loadDeskData(reportMonth);
    } catch {
      setDistFeedback({
        type: "error",
        message: "Could not reach the server. Check your connection and make sure npm run dev is running.",
      });
    }
  }

  function handleDownloadCsv() {
    if (!report) return;
    const blob = new Blob([report.csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ration-report-${report.month || "monthly"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleAddStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminFeedback(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newStaffName,
          email: newStaffEmail,
          permissions: newStaffPerms,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAdminFeedback({ type: "error", message: data.error || "Could not add staff." });
        return;
      }

      setAdminFeedback({
        type: "success",
        message: `Added Staff member ${data.user.name} (${data.user.email}). They can now sign up/sign in with this email.`,
      });
      setNewStaffName("");
      setNewStaffEmail("");
      setNewStaffPerms({ ...DEFAULT_STAFF_PERMISSIONS });
      await loadTeamUsers();
    } catch {
      setAdminFeedback({
        type: "error",
        message: "Could not reach the server. Check your internet connection and make sure npm run dev is running.",
      });
    }
  }

  async function handleTogglePermission(
    target: DeskUser,
    key: keyof StaffPermissions
  ) {
    setAdminFeedback(null);
    const nextPermissions: StaffPermissions = {
      ...target.permissions,
      [key]: !target.permissions[key],
    };

    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: nextPermissions }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAdminFeedback({ type: "error", message: data.error || "Could not update access." });
        return;
      }
      await loadTeamUsers();
    } catch {
      setAdminFeedback({
        type: "error",
        message: "Could not reach the server to update permissions. Please try again.",
      });
    }
  }

  async function handleChangeRole(target: DeskUser, nextRole: "admin" | "staff") {
    setAdminFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAdminFeedback({ type: "error", message: data.error || "Could not update role." });
        return;
      }

      setAdminFeedback({
        type: "success",
        message:
          nextRole === "admin"
            ? `${target.name} is now an Admin (existing Admins keep their Admin access).`
            : `${target.name} has been changed to Staff.`,
      });
      await loadTeamUsers();
      if (currentUser && target.id === currentUser.id) {
        await loadSession(reportMonth);
      }
    } catch {
      setAdminFeedback({
        type: "error",
        message: "Could not reach the server to update role. Please try again.",
      });
    }
  }

  async function handleReviewDecision(
    family: SafeFamilyView,
    decision: ReviewDecision
  ) {
    if (!family.fullCnic) return;
    setReviewFeedback(null);
    setReviewingId(family.id);

    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cnic: family.fullCnic, decision }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setReviewFeedback({
          type: "error",
          message: data.error || "Could not submit review decision.",
        });
        return;
      }

      setReviewFeedback({
        type: "success",
        message:
          decision === "approve"
            ? `Approved ${data.name} (${data.maskedCnic}). Family is now Eligible for monthly ration.`
            : `Rejected ${data.name} (${data.maskedCnic}). Family is now marked Not Eligible.`,
      });
      await loadDeskData(reportMonth);
    } catch {
      setReviewFeedback({
        type: "error",
        message: "Could not reach the server. Please check your connection and try again.",
      });
    } finally {
      setReviewingId(null);
    }
  }

  const eligibleCount = families.filter((f) => f.status === "eligible").length;
  const reviewFamilies = families.filter((f) => f.status === "review");
  const reviewCount = reviewFamilies.length;
  const notEligibleCount = families.filter((f) => f.status === "not_eligible").length;
  const adminCount = teamUsers.filter((u) => u.role === "admin").length;

  const filteredFamilies = families.filter((family) => {
    const matchesStatus = statusFilter === "all" || family.status === statusFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery =
      query === "" ||
      family.name.toLowerCase().includes(query) ||
      family.area.toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  const totalStockUnitsUsed = report
    ? ITEMS.reduce((sum, item) => sum + report.stockUsed[item], 0)
    : 0;

  const renderCnicCell = (
    rowKey: string,
    maskedCnic: string,
    canReveal: boolean,
    fullCnic?: string
  ) => {
    const isRevealed = Boolean(canReveal && fullCnic && revealedKeys[rowKey]);
    return (
      <div className="cnic-cell">
        <span className="cnic-chip">{isRevealed ? fullCnic : maskedCnic}</span>
        {canReveal && fullCnic && (
          <button
            type="button"
            className="btn-reveal"
            onClick={() => toggleRevealCnic(rowKey)}
          >
            {isRevealed ? "Hide" : "Show"}
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="top-stripe" />
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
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

          {currentUser && (
            <div className="user-bar">
              <span
                className={`portal-badge ${
                  currentUser.role === "admin" ? "portal-badge-admin" : "portal-badge-staff"
                }`}
              >
                {currentUser.role === "admin" ? "Admin Portal" : "Staff Portal"}
              </span>
              <span className="user-identity" title={currentUser.email}>
                {currentUser.name}
              </span>
              <button type="button" className="btn-ghost" onClick={handleSignOut}>
                Sign Out
              </button>
            </div>
          )}
        </div>

        {currentUser && (
          <div className="subnav">
            <nav className="nav-tabs" aria-label="Desk modules">
              {canAccessModule(currentUser, "families") && (
                <button
                  type="button"
                  className={`nav-tab ${activeTab === "families" ? "nav-tab-active" : ""}`}
                  onClick={() => setActiveTab("families")}
                >
                  Families
                  <span className="nav-tab-count">{families.length}</span>
                </button>
              )}
              {canAccessModule(currentUser, "stock") && (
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
              )}
              {canAccessModule(currentUser, "distribution") && (
                <button
                  type="button"
                  className={`nav-tab ${activeTab === "distribution" ? "nav-tab-active" : ""}`}
                  onClick={() => setActiveTab("distribution")}
                >
                  Distribution
                  <span className="nav-tab-count">{distributions.length}</span>
                </button>
              )}
              {canAccessModule(currentUser, "report") && (
                <button
                  type="button"
                  className={`nav-tab ${activeTab === "report" ? "nav-tab-active" : ""}`}
                  onClick={() => setActiveTab("report")}
                >
                  Report
                </button>
              )}
              {canReviewFamilies(currentUser) && (
                <button
                  type="button"
                  className={`nav-tab ${activeTab === "review" ? "nav-tab-active" : ""}`}
                  onClick={() => setActiveTab("review")}
                >
                  Review Queue
                  {reviewCount > 0 && (
                    <span className="nav-tab-alert" title="Families awaiting supervisor review">
                      {reviewCount}
                    </span>
                  )}
                </button>
              )}
              {canManageStaff(currentUser) && (
                <button
                  type="button"
                  className={`nav-tab nav-tab-admin ${
                    activeTab === "admin" ? "nav-tab-active" : ""
                  }`}
                  onClick={() => setActiveTab("admin")}
                >
                  Staff &amp; Access
                  <span className="nav-tab-count">{teamUsers.length}</span>
                </button>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="container">
        {authStatus === "loading" && (
          <section className="card auth-card">
            <p className="empty-state">Checking your Neon Auth session...</p>
          </section>
        )}

        {authStatus === "unconfigured" && (
          <section className="card setup-card">
            <div className="card-header">
              <div>
                <h2>Connect Neon Database &amp; Neon Auth</h2>
                <p>
                  Add your Neon credentials to <code>.env.local</code> (never committed to Git) and
                  restart <code>npm run dev</code> to unlock the Admin &amp; Staff portals.
                </p>
              </div>
            </div>

            <div className="env-checklist">
              <div className="env-row">
                <span>
                  <code>DATABASE_URL</code> (Neon Postgres)
                </span>
                <span className={`badge ${configured.database ? "badge-healthy" : "badge-low"}`}>
                  {configured.database ? "Configured" : "Missing"}
                </span>
              </div>
              <div className="env-row">
                <span>
                  <code>NEON_AUTH_BASE_URL</code> &amp; <code>NEON_AUTH_COOKIE_SECRET</code> (32+
                  chars)
                </span>
                <span className={`badge ${configured.neonAuth ? "badge-healthy" : "badge-low"}`}>
                  {configured.neonAuth ? "Configured" : "Missing"}
                </span>
              </div>
            </div>

            <pre className="code-block">{`# .env.local
DATABASE_URL=postgresql://user:password@ep-xxx.neon.tech/neondb?sslmode=require
NEON_AUTH_BASE_URL=https://ep-xxx.neonauth.us-east-1.aws.neon.tech/neondb/auth
NEON_AUTH_COOKIE_SECRET=replace-with-a-random-string-of-at-least-32-characters`}</pre>

            <div className="form-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => void loadSession(reportMonth || getTodayIsoDate().slice(0, 7))}
              >
                Recheck Configuration
              </button>
            </div>
          </section>
        )}

        {authStatus === "unauthenticated" && (
          <section className="card auth-card">
            <div className="card-header">
              <div>
                <h2>{authMode === "signin" ? "Portal Sign In" : "Create Portal Account"}</h2>
                <p>
                  Sign in with Neon Auth to access your Admin or Staff Portal. The very first
                  account registered on a fresh database becomes the primary Admin.
                </p>
              </div>
            </div>

            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                className={`filter-pill ${authMode === "signin" ? "filter-pill-active" : ""}`}
                onClick={() => {
                  setAuthMode("signin");
                  setAuthError(null);
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`filter-pill ${authMode === "signup" ? "filter-pill-active" : ""}`}
                onClick={() => {
                  setAuthMode("signup");
                  setAuthError(null);
                }}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="auth-form">
              {authMode === "signup" && (
                <div className="field">
                  <label htmlFor="auth-name">Full Name</label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    placeholder="e.g. Supervisor Bilal"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="auth-email">Email Address</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  placeholder="name@rationdesk.org"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="auth-password">Password</label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn-primary" disabled={authSubmitting}>
                  {authSubmitting
                    ? "Please wait..."
                    : authMode === "signin"
                      ? "Sign In"
                      : "Create Account"}
                </button>
              </div>

              {authError && (
                <div role="alert" className="banner banner-error">
                  {authError}
                </div>
              )}
            </form>
          </section>
        )}

        {authStatus === "not_invited" && (
          <section className="card auth-card">
            <div className="card-header">
              <div>
                <h2>Staff Access Pending</h2>
                <p>
                  You are signed in as <strong>{uninvitedEmail}</strong>, but an Admin has not
                  added this email to the Staff roster yet.
                </p>
              </div>
            </div>
            <p className="brand-subtitle">
              Ask an Admin to open <strong>Admin Portal &rarr; Staff &amp; Access</strong>, add your
              email, and assign your module permissions.
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => void loadSession(reportMonth || getTodayIsoDate().slice(0, 7))}
              >
                Check Again
              </button>
              <button type="button" className="btn-ghost" onClick={handleSignOut}>
                Sign Out
              </button>
            </div>
          </section>
        )}

        {authStatus === "authenticated" && currentUser && (
          <>
            {getAvailableTabs(currentUser).length === 0 ? (
              <section className="card auth-card">
                <div className="card-header">
                  <div>
                    <h2>No Modules Enabled Yet</h2>
                    <p>
                      Your Staff account is active, but no desk modules have been granted yet. Ask
                      an Admin to enable permissions for your account.
                    </p>
                  </div>
                </div>
              </section>
            ) : activeTab === "families" && canAccessModule(currentUser, "families") ? (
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

                  <form onSubmit={handleRegisterFamily} noValidate>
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
                        <select id="area" value={area} onChange={(e) => setArea(e.target.value)}>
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
                      <p>
                        CNICs are masked by default. Admins and permitted Staff can use Show/Hide to
                        verify full numbers.
                      </p>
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
                            <tr key={family.id}>
                              <td>
                                <div className="name-cell">
                                  <span className="avatar" aria-hidden="true">
                                    {getInitials(family.name)}
                                  </span>
                                  <span>{family.name}</span>
                                </div>
                              </td>
                              <td>
                                {renderCnicCell(
                                  `fam-${family.id}`,
                                  family.maskedCnic,
                                  family.canRevealCnic,
                                  family.fullCnic
                                )}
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
            ) : activeTab === "stock" && canAccessModule(currentUser, "stock") ? (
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
            ) : activeTab === "distribution" && canAccessModule(currentUser, "distribution") ? (
              <>
                {lowStockItems.length > 0 && (
                  <div className="low-stock-banner" role="alert">
                    <strong>Low Stock Alert:</strong>{" "}
                    {lowStockItems.map((item) => ITEM_META[item].label).join(", ")}{" "}
                    {lowStockItems.length === 1 ? "is" : "are"} running low. Make sure enough stock
                    is available before handing out ration.
                  </div>
                )}

                <section className="card">
                  <div className="card-header">
                    <div>
                      <h2>Distribute Monthly Ration</h2>
                      <p>
                        Enter an eligible family&apos;s CNIC and distribution date to issue their
                        monthly package and slip number.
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
                      <p>Every issued ration slip with masked CNICs by default.</p>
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
                            const pkgLabel = packageSizeLabel(record.package);
                            return (
                              <tr key={record.slip}>
                                <td>
                                  <span className="slip-chip">{record.slip}</span>
                                </td>
                                <td className="mono">{record.date}</td>
                                <td>{record.familyName}</td>
                                <td>
                                  {renderCnicCell(
                                    `dist-${record.slip}`,
                                    record.maskedCnic,
                                    record.canRevealCnic,
                                    record.fullCnic
                                  )}
                                </td>
                                <td>
                                  <span className="area-tag">{record.area}</span>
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
            ) : activeTab === "report" && canAccessModule(currentUser, "report") ? (
              <>
                <section className="card">
                  <div className="report-controls">
                    <div>
                      <h2>Monthly Ration Report</h2>
                      <p>
                        View families served, area totals, stock usage, and unserved eligible
                        families.
                      </p>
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

                {report && (
                  <>
                    <section className="stats-grid" aria-label="Monthly report summary">
                      <div className="stat-card stat-card-green">
                        <p className="stat-label">Families Served ({report.month || "—"})</p>
                        <p className="stat-value">{report.familiesServed}</p>
                      </div>
                      <div className="stat-card stat-card-amber">
                        <p className="stat-label">Eligible Not Served</p>
                        <p className="stat-value">{report.notServed.length}</p>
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
                                    <strong>{report.byArea[areaName]}</strong>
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
                                      {report.stockUsed[item]} {ITEM_META[item].unit}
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
                          <h2>Eligible Families Not Served ({report.month || "—"})</h2>
                          <p>Listed in registration order with masked CNICs by default.</p>
                        </div>
                      </div>

                      {report.notServed.length === 0 ? (
                        <p className="empty-state">
                          All registered eligible families have received ration for this month (or
                          none are registered yet).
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
                              {report.notServed.map((fam) => (
                                <tr key={fam.id}>
                                  <td>
                                    <div className="name-cell">
                                      <span className="avatar" aria-hidden="true">
                                        {getInitials(fam.name)}
                                      </span>
                                      <span>{fam.name}</span>
                                    </div>
                                  </td>
                                  <td>
                                    {renderCnicCell(
                                      `rep-${fam.id}`,
                                      fam.maskedCnic,
                                      fam.canRevealCnic,
                                      fam.fullCnic
                                    )}
                                  </td>
                                  <td className="mono">{formatPhoneInput(fam.phone)}</td>
                                  <td>
                                    <span className="area-tag">{fam.area}</span>
                                  </td>
                                  <td>{fam.members}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  </>
                )}
              </>
            ) : activeTab === "review" && canReviewFamilies(currentUser) ? (
              <>
                <section className="card">
                  <div className="card-header">
                    <div>
                      <h2>Supervisor Review Queue</h2>
                      <p>
                        Families with income per person between Rs 8,001 and Rs 12,000 require
                        Admin approval before they can receive monthly ration.
                      </p>
                    </div>
                    <span className="badge badge-review">
                      {reviewFamilies.length} Pending Review
                    </span>
                  </div>

                  {reviewFeedback && (
                    <div
                      role="status"
                      className={`banner ${
                        reviewFeedback.type === "error" ? "banner-error" : "banner-eligible"
                      }`}
                      style={{ marginTop: 0, marginBottom: 18 }}
                    >
                      {reviewFeedback.message}
                    </div>
                  )}

                  {reviewFamilies.length === 0 ? (
                    <p className="empty-state">
                      No families are currently waiting for supervisor review.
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
                            <th>Per Person</th>
                            <th>Decision</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reviewFamilies.map((family) => {
                            const perPerson = family.income / family.members;
                            const perPersonText = Number.isInteger(perPerson)
                              ? perPerson.toLocaleString()
                              : perPerson.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                });
                            const busy = reviewingId === family.id;
                            return (
                              <tr key={family.id}>
                                <td>
                                  <div className="name-cell">
                                    <span className="avatar" aria-hidden="true">
                                      {getInitials(family.name)}
                                    </span>
                                    <span>{family.name}</span>
                                  </div>
                                </td>
                                <td>
                                  {renderCnicCell(
                                    `rev-${family.id}`,
                                    family.maskedCnic,
                                    family.canRevealCnic,
                                    family.fullCnic
                                  )}
                                </td>
                                <td className="mono">{formatPhoneInput(family.phone)}</td>
                                <td>
                                  <span className="area-tag">{family.area}</span>
                                </td>
                                <td>{family.members}</td>
                                <td>Rs {family.income.toLocaleString()}</td>
                                <td>
                                  <span className="badge badge-review">Rs {perPersonText}</span>
                                </td>
                                <td>
                                  <div className="review-actions">
                                    <button
                                      type="button"
                                      className="btn-review-approve"
                                      disabled={busy}
                                      onClick={() => void handleReviewDecision(family, "approve")}
                                    >
                                      {busy ? "..." : "Approve"}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-review-reject"
                                      disabled={busy}
                                      onClick={() => void handleReviewDecision(family, "reject")}
                                    >
                                      {busy ? "..." : "Reject"}
                                    </button>
                                  </div>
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
            ) : activeTab === "admin" && canManageStaff(currentUser) ? (
              <>
                <section className="card">
                  <div className="card-header">
                    <div>
                      <h2>Add Staff Member</h2>
                      <p>
                        Pre-authorize a Staff member by email and choose exactly which modules and
                        CNIC permissions they have.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleAddStaff} noValidate>
                    <div className="form-grid">
                      <div className="field">
                        <label htmlFor="staff-name">Staff Name</label>
                        <input
                          id="staff-name"
                          type="text"
                          placeholder="e.g. Volunteer Ali"
                          value={newStaffName}
                          onChange={(e) => setNewStaffName(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="staff-email">Staff Email</label>
                        <input
                          id="staff-email"
                          type="email"
                          placeholder="ali@rationdesk.org"
                          value={newStaffEmail}
                          onChange={(e) => setNewStaffEmail(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="perm-fieldset">
                      <p className="perm-legend">Granted Permissions</p>
                      <div className="perm-checkboxes">
                        {PERMISSION_LABELS.map(({ key, label }) => (
                          <label key={key} className="perm-check">
                            <input
                              type="checkbox"
                              checked={newStaffPerms[key]}
                              onChange={(e) =>
                                setNewStaffPerms((prev) => ({
                                  ...prev,
                                  [key]: e.target.checked,
                                }))
                              }
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="form-actions">
                      <button type="submit" className="btn-primary">
                        Add Staff Member
                      </button>
                    </div>

                    {adminFeedback && (
                      <div
                        role="status"
                        className={`banner ${
                          adminFeedback.type === "error" ? "banner-error" : "banner-eligible"
                        }`}
                      >
                        {adminFeedback.message}
                      </div>
                    )}
                  </form>
                </section>

                <section className="card">
                  <div className="card-header">
                    <div>
                      <h2>Team Access &amp; Admin Roles</h2>
                      <p>
                        Toggle Staff permissions live or promote a Staff member to Admin (multiple
                        Admins supported).
                      </p>
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table className="families-table">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Role</th>
                          <th>Module &amp; CNIC Permissions</th>
                          <th>Role Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {teamUsers.map((member) => {
                          const isSelf = member.id === currentUser.id;
                          return (
                            <tr key={member.id}>
                              <td>
                                <div className="name-cell">
                                  <span className="avatar" aria-hidden="true">
                                    {getInitials(member.name)}
                                  </span>
                                  <div>
                                    <div>
                                      {member.name} {isSelf && <span className="self-tag">(You)</span>}
                                    </div>
                                    <div className="user-email-sub">{member.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`portal-badge ${
                                    member.role === "admin"
                                      ? "portal-badge-admin"
                                      : "portal-badge-staff"
                                  }`}
                                >
                                  {member.role === "admin" ? "Admin" : "Staff"}
                                </span>
                              </td>
                              <td>
                                {member.role === "admin" ? (
                                  <span className="badge badge-healthy">
                                    Full Access + Reveal CNIC + Manage Staff
                                  </span>
                                ) : (
                                  <div className="perm-toggle-group">
                                    {PERMISSION_LABELS.map(({ key, label }) => {
                                      const active = member.permissions[key];
                                      return (
                                        <button
                                          key={key}
                                          type="button"
                                          className={`perm-chip ${
                                            active ? "perm-chip-on" : "perm-chip-off"
                                          }`}
                                          onClick={() => void handleTogglePermission(member, key)}
                                        >
                                          {active ? "✓ " : ""}
                                          {label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                              <td>
                                {member.role === "staff" ? (
                                  <button
                                    type="button"
                                    className="btn-role-promote"
                                    onClick={() => void handleChangeRole(member, "admin")}
                                  >
                                    Promote to Admin
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn-role-demote"
                                    disabled={adminCount <= 1}
                                    title={
                                      adminCount <= 1
                                        ? "At least one Admin must remain"
                                        : "Change role to Staff"
                                    }
                                    onClick={() => void handleChangeRole(member, "staff")}
                                  >
                                    Make Staff
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            ) : null}
          </>
        )}
      </main>
    </>
  );
}
