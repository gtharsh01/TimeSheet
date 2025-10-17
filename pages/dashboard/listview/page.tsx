"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { collection, getDocs, doc, getDoc, query, where, Timestamp } from "firebase/firestore";
import "./ListView.css";
import AddTaskModal from "./AddTaskModal";

type Task = {
  id: string;
  projectName: string;
  typeOfWork: string;
  taskDescription: string;
  title: string;
  hours: number;
  userId: string;
  date: string; // ISO string
  createdAt?: Timestamp;
};

type Day = {
  id: string;
  label: string;
  date: string; // ISO date
  tasks: Task[];
};

// Helpers
const formatISO = (date: Date) => date.toISOString().split("T")[0];
const formatLabel = (date: Date) => date.toDateString();

export default function ListView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [userName, setUserName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeDayId, setActiveDayId] = useState<string | null>(null);

  // NEW: which task menu is open (task id)
  const [openMenuTaskId, setOpenMenuTaskId] = useState<string | null>(null);

  const timesheetId = searchParams?.get("timesheetId");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push("/");
        return;
      }
      setUserName(user.displayName || "User");

      if (!timesheetId) {
        setError("No timesheet selected");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        // 1️⃣ Get timesheet document
        const tsDoc = await getDoc(doc(db, "timesheets", timesheetId));
        if (!tsDoc.exists()) {
          setError("Timesheet not found");
          setLoading(false);
          return;
        }

        const tsData = tsDoc.data() as { startDate: string; endDate: string; userId: string };
        const startDate = new Date(tsData.startDate);
        const endDate = new Date(tsData.endDate);
        console.log("Timesheet data:", Timestamp.fromDate(startDate), Timestamp.fromDate(endDate));


        // 2️⃣ Fetch tasks for this user within start-end dates
        const tasksQuery = query(
          collection(db, "tasks"),
          where("userId", "==", tsData.userId),
          where("createdAt", ">=", Timestamp.fromDate(startDate)),
          where("createdAt", "<=", Timestamp.fromDate(endDate))
        );

        const snapshot = await getDocs(tasksQuery);
        console.log("Tasks query executed", snapshot);

        // Build tasks array explicitly (strip any stored `id` and map fields)
        const tasks: Task[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, any>;
          const { id: _omit, ...rest } = data;
          const r = rest as Partial<Omit<Task, "id">>;
          return {
            id: d.id,
            projectName: (r.projectName as string) ?? "",
            typeOfWork: (r.typeOfWork as string) ?? "",
            taskDescription: (r.taskDescription as string) ?? "",
            title: (r.title as string) ?? "",
            hours: typeof r.hours === "number" ? r.hours : Number(r.hours) || 0,
            userId: (r.userId as string) ?? "",
            date: (r.date as string) ?? "",
            createdAt: r.createdAt as Timestamp | undefined,
          } as Task;
        });
 
        console.log("Fetched tasks:", tasks);

        // 3️⃣ Build day map
        const dayMap: Record<string, Day> = {};
        for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
          const iso = formatISO(d);
          dayMap[iso] = { id: iso, label: formatLabel(d), date: iso, tasks: [] };
        }

        // 4️⃣ Assign tasks to each day
        tasks.forEach((t) => {
          // Use createdAt if available
          const taskDate = t.createdAt ? t.createdAt.toDate() : new Date(t.date);
          const dayKey = formatISO(taskDate);
          if (dayMap[dayKey]) dayMap[dayKey].tasks.push(t);
        });

        setDays(Object.values(dayMap));
      } catch (err: any) {
        setError(err.message || "Failed to load tasks");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [timesheetId, router]);

  const openAddModal = (dayId: string) => {
    setActiveDayId(dayId);
    console.log("Opening modal for dayId:", dayId);
    setModalOpen(true);
  };

  const closeModal = () => {
    setActiveDayId(null);
    setModalOpen(false);
  };

  const appendTask = (dayId: string, task: Task) => {
    setDays((prev) =>
      prev.map((d) => (d.id === dayId ? { ...d, tasks: [...d.tasks, task] } : d))
    );
  };

  const handleAddTask = (payload: {
    title: string;
    project: string;
    hours: number;
    type: string;
    description: string;
  }) => {
    if (!activeDayId) return;

    const newTask: Task = {
      id: Math.random().toString(36).slice(2, 9),
      projectName: payload.project,
      typeOfWork: payload.type,
      taskDescription: payload.description || payload.title,
      hours: payload.hours,
      userId: auth.currentUser?.uid || "",
      date: new Date().toISOString(),
      createdAt: Timestamp.fromDate(new Date()),
    };

    appendTask(activeDayId, newTask);
    closeModal();

    // Save to Firestore
    import("firebase/firestore").then(({ addDoc, collection }) => {
      addDoc(collection(db, "tasks"), newTask);
    });
  };
  const toggleTaskMenu = (taskId: string) => {
    setOpenMenuTaskId((prev) => (prev === taskId ? null : taskId));
  };

  // NEW: close menu when clicking outside (uses data-taskid attribute)
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      const closest = target?.closest("[data-taskid]") as HTMLElement | null;
      const clickedId = closest?.getAttribute("data-taskid") || null;
      if (clickedId !== openMenuTaskId) setOpenMenuTaskId(null);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [openMenuTaskId]);
  // NEW: delete handler
  const handleDeleteTask = async (taskId: string, dayId: string) => {
    // remove locally
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, tasks: d.tasks.filter((t) => t.id !== taskId) } : d)));
    setOpenMenuTaskId(null);

    // delete from firestore (best effort)
    try {
      const { deleteDoc, doc: firestoreDoc } = await import("firebase/firestore");
      await deleteDoc(firestoreDoc(db, "tasks", taskId));
    } catch (err) {
      console.error("Failed to delete task from Firestore", err);
    }
  };

  // stub edit (you can implement edit modal later)
  const handleEditTask = (task: Task) => {
    // TODO: open edit flow
    alert("Edit not implemented in this demo");
    setOpenMenuTaskId(null);
  };


  return (
    <div className="db-root">
      <header className="db-topbar">
        <div className="brand">
          <span className="logo">ticktock</span>
          <span className="section">Timesheets</span>
        </div>
        <div className="user">{userName} ▾</div>
      </header>

      <main className="db-container list-view">
        {loading && <p>Loading tasks...</p>}
        {error && <p className="error-text">{error}</p>}

        {!loading && (
          <div className="card card-list">
            <h2 className="timesheet-heading">This week's timesheet</h2>
            <div className="timesheet-meta">
              ({days.length > 0 ? `${days[0].label} - ${days[days.length - 1].label}` : "Loading..."})
            </div>
            <div className="list-body">
              {days.map((day) => (
                <div className="day-row" key={day.id}>
                  <div className="day-label">
                    <div className="day-title">{day.label}</div>
                  </div>

                  <div className="day-tasks">
                    {day.tasks.map((t) => (
                      <div className="task-row" key={t.id}>
                        <div className="task-left">
                          <div className="task-title">{t.title}</div>
                        </div>
                        <div className="task-right">
                          <div className="task-hours">{t.hours} hrs</div>
                          <div className="project-pill">{t.projectName}</div>
                          <button
                            className="more-btn"
                            data-taskid={t.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleTaskMenu(t.id);
                            }}
                            aria-label="more"
                          >
                            ⋯
                          </button>

                          {/* menu (shown when openMenuTaskId === t.id) */}
                          {openMenuTaskId === t.id && (
                            <div className="task-menu" data-taskid={t.id}>
                              <button className="task-menu-item" onClick={() => handleEditTask(t)}>Edit</button>
                              <button className="task-menu-item danger" onClick={() => handleDeleteTask(t.id, day.id)}>Delete</button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    <div className="task-add" onClick={() => openAddModal(day.id)}>
                      + Add new task
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <AddTaskModal open={modalOpen} onClose={closeModal} onSubmit={handleAddTask} dayId={activeDayId || ""} />
    </div>
  );
}
