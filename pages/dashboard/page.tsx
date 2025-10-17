"use client";

import React, { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase"
  ;
import {
  collection,
  getDocs,
  query,
  where,
  Timestamp,
} from "firebase/firestore";
import "./dashboard.css";

type Row = {
  id: string;
  week: number;
  startDate: string;
  endDate: string;
  status: "COMPLETED" | "INCOMPLETE" | "MISSING";
  action: "View" | "Update" | "Create";
};

type Task = {
  id: string;
  userId: string;
  hours: number;
  createdAt: Timestamp;
};

export default function DashboardPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [userName, setUserName] = useState<string>("");
  const [showModal, setShowModal] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [userUid, setUserUid] = useState("");

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);


  useEffect(() => {
  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    if (!user) {
      router.push("/");
      return;
    }

    setUserName(user.displayName || "User");
    setUserUid(user.uid);

    try {
      setLoading(true);

      // 1️⃣ Fetch all timesheets for this user
      const tsQuery = query(
        collection(db, "timesheets"),
        where("userId", "==", user.uid)
      );
      const tsSnapshot = await getDocs(tsQuery);
      const timesheets = tsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Row),
      }));

      // 2️⃣ Fetch all tasks for this user
      const tasksQuery = query(
        collection(db, "tasks"),
        where("userId", "==", user.uid)
      );
      const taskSnapshot = await getDocs(tasksQuery);
      const allTasks: Task[] = taskSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Task),
      }));

      // 3️⃣ For each timesheet, calculate total hours and derive status
      const computedRows: Row[] = timesheets.map((ts) => {
        const start = new Date(ts.startDate);
        const end = new Date(ts.endDate);

        const totalHours = allTasks
          .filter((t) => {
            const createdAt = t.createdAt?.toDate?.();
            if (!createdAt) return false;
            return createdAt >= start && createdAt <= end;
          })
          .reduce((sum, t) => sum + (t.hours || 0), 0);

        let status: Row["status"];
        if (totalHours === 0) status = "MISSING";
        else if (totalHours > 40) status = "COMPLETED";
        else status = "INCOMPLETE";

        return {
          ...ts,
          status,
        };
      });

      // ✅ Sort by week number (ascending)
      const sortedRows = computedRows.sort((a, b) => a.week - b.week);

      setRows(sortedRows);
    } catch (err: any) {
      console.error("Error:", err);
      setError(err.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  });

  return () => unsubscribe();
}, [router]);


  const handleCreateTimesheet = async () => {
    if (!startDate || !endDate) return alert("Please select start and end dates");

    try {
      setLoading(true);
      const { addDoc } = await import("firebase/firestore");
      await addDoc(collection(db, "timesheets"), {
        userId: userUid,
        week: rows.length + 1,
        startDate,
        endDate,
        status: "MISSING",
        action: "View",
      });
      window.location.reload();
    } catch (err: any) {
      alert(err.message || "Failed to create timesheet");
    } finally {
      setLoading(false);
    }
  };
  const handleLogout = async () => {
    await signOut(auth);
    router.push("/en/login");
  };

  return (
    <div className="db-root">
      <header className="db-topbar">
        <div className="brand">
          <span className="logo">ticktock</span>
          <span className="section">Timesheets</span>
        </div>
        <div className="user-area" ref={userMenuRef}>
          <button
            className="user-btn"
            onClick={() => setUserMenuOpen((s) => !s)}
            aria-expanded={userMenuOpen}
          >
            <span className="user-name">{userName}</span>
            <span className="chev">▾</span>
          </button>

          {userMenuOpen && (
            <div className="dropdown-menu" role="menu">
              <button
                className="dropdown-item"
                onClick={() => {
                  setShowModal(true);
                  setUserMenuOpen(false);
                }}
              >
                Create Timesheet
              </button>
              <button className="dropdown-item danger" onClick={handleLogout}>
                Logout
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="db-container">
        <h2 className="page-title">Your Timesheets</h2>

        {loading && <p>Loading timesheets...</p>}
        {error && <p className="error-text">{error}</p>}

        {!loading && !error && (
          <>
          
            <div className="card">
              <table className="ts-table">
                <thead>
                  <tr>
                    <th>WEEK #</th>
                    <th>DATE</th>
                    <th>STATUS</th>
                    <th className="actions-col">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.week}</td>
                      <td>
                        {new Date(r.startDate).toLocaleDateString()} -{" "}
                        {new Date(r.endDate).toLocaleDateString()}
                      </td>
                      <td>
                        <span className={`badge ${r.status.toLowerCase()}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="actions-col">
                        <button
                          className="link-action"
                          onClick={() =>
                            router.push(
                              `/en/dashboard/listview?timesheetId=${r.id}`
                            )
                          }
                        >
                          {r.action}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="table-footer">
                <div className="footer-left">
                  <label className="perpage">
                    <select className="perpage-select" defaultValue="5">
                      <option value="5">5 per page</option>
                      <option value="10">10 per page</option>
                      <option value="20">20 per page</option>
                    </select>
                  </label>
                  <div className="left-muted">Showing 1 to {Math.min(5, rows.length)} of {rows.length} entries</div>
                </div>

                <div className="pagination">
                  <button className="page-btn">Previous</button>
                  <button className="page-num">1</button>
                  <button className="page-num">2</button>
                  <button className="page-num">3</button>
                  <button className="page-num">4</button>
                  <button className="page-num">5</button>
                  <button className="page-btn">Next</button>
                </div>
              </div>
            </div>
          </>
        )}
        <footer className="db-footer">
          © 2024 ticktockly. All rights reserved.
        </footer>
      </main>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Create Timesheet</span>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <label className="ctl-label">Start Date</label>
              <input
                className="ctl-input"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <label className="ctl-label">End Date</label>
              <input
                className="ctl-input"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="modal-footer">
              <button
                className="btn-cancel"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </button>
              <button className="btn-primary" onClick={handleCreateTimesheet}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
