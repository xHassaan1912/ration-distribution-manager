"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AREAS,
  createRationDesk,
  maskCnic,
  type Family,
  type Status,
} from "../lib/ration-desk";

const STORAGE_KEY = "ration-desk-data";

type Feedback =
  | { type: "error"; message: string }
  | { type: Status; message: string }
  | null;

type SavedDataShape = {
  families?: Family[];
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
  if (status === "review") return "Review (Supervisor)";
  return "Not Eligible";
}

function extractFamilies(data: unknown): Family[] {
  if (!data || typeof data !== "object") return [];
  const parsed = data as SavedDataShape;
  return Array.isArray(parsed.families) ? parsed.families : [];
}

export default function Home() {
  const [desk, setDesk] = useState(() => createRationDesk());
  const [families, setFamilies] = useState<Family[]>([]);

  const [name, setName] = useState("");
  const [cnic, setCnic] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState<string>(AREAS[0]);
  const [members, setMembers] = useState("");
  const [income, setIncome] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      const restored = createRationDesk(saved);
      setDesk(restored);
      setFamilies(extractFamilies(restored.getData()));
    } catch {
      // Ignore corrupted localStorage data and start with an empty desk
    }
  }, []);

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
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedData));
    } catch {
      // Ignore storage quota errors
    }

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

  return (
    <main>
      <header className="page-header">
        <h1>Ration Desk</h1>
        <p>Feature 1: Family Registration &amp; Eligibility Check</p>
      </header>

      <section className="card">
        <h2>Register a Family</h2>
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
              <span className="field-hint">Dashes are added automatically as you type.</span>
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
              <span className="field-hint">11 digits starting with 03 (dash added automatically).</span>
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
                placeholder="At least 1000"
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
        <h2>Registered Families ({families.length})</h2>
        {families.length === 0 ? (
          <p className="empty-state">No families registered yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="families-table">
              <thead>
                <tr>
                  <th>Head Name</th>
                  <th>CNIC</th>
                  <th>Phone</th>
                  <th>Area</th>
                  <th>Members</th>
                  <th>Monthly Income</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {families.map((family) => (
                  <tr key={family.cnic}>
                    <td>{family.name}</td>
                    <td className="mono">{maskCnic(family.cnic)}</td>
                    <td className="mono">{formatPhoneInput(family.phone)}</td>
                    <td>{family.area}</td>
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
    </main>
  );
}
