"use client";

import React, { useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { addDoc, collection, Timestamp } from "firebase/firestore";

type Props = {
  open: boolean;
  onClose: () => void;
  dayId: string; // selected day's ISO date (e.g. "2025-10-17")
  onAdded?: () => void;
};

export default function AddTaskModal({ open, onClose, onAdded, dayId }: Props) {
  const [title, setTitle] = useState("");
  const [project, setProject] = useState("");
  const [type, setType] = useState("Bug Fix");
  const [description, setDescription] = useState("");
  const [hours, setHours] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setTitle("");
      setProject("");
      setType("Bug Fix");
      setDescription("");
      setHours(1);
    }
  }, [open]);

  const handleAddTask = async () => {
    const userId = auth.currentUser?.uid;
    if (!userId) return alert("User not logged in");
    if (!title) return alert("Task title is required");

    try {
      setLoading(true);

      // Convert the selected day (ISO date) into a Firestore Timestamp
      const selectedDate = dayId ? new Date(dayId) : new Date();
      const createdAt = Timestamp.fromDate(selectedDate);

      const newTask = {
        projectName: project || "Project Name",
        title,
        typeOfWork: type,
        taskDescription: description || title,
        hours,
        userId,
        createdAt, // ✅ store selected day timestamp instead of now()
      };

      await addDoc(collection(db, "tasks"), newTask);

      alert("Task added successfully");
      onClose();
      onAdded?.();
    } catch (err: any) {
      alert(err.message || "Failed to add task");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">Add New Entry</div>
          <button className="modal-close" onClick={onClose} aria-label="close">
            ×
          </button>
        </div>

        <div className="modal-body">
          <label className="ctl-label">Select Project</label>
          <select
            className="ctl-input"
            value={project}
            onChange={(e) => setProject(e.target.value)}
          >
            <option value="">Project Name</option>
            <option>Project Name A</option>
            <option>Project Name B</option>
          </select>

          <label className="ctl-label">Type of Work</label>
          <select className="ctl-input" value={type} onChange={(e) => setType(e.target.value)}>
            <option>Bug Fix</option>
            <option>Design</option>
            <option>Development</option>
          </select>

          <label className="ctl-label">Task description</label>
          <textarea
            className="ctl-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Write text here..."
          />

          <label className="ctl-label">Hours</label>
          <div className="hours-control">
            <button
              type="button"
              className="hour-btn"
              onClick={() => setHours((h) => Math.max(0, h - 1))}
            >
              -
            </button>
            <div className="hour-value">{hours}</div>
            <button
              type="button"
              className="hour-btn"
              onClick={() => setHours((h) => h + 1)}
            >
              +
            </button>
          </div>

          <label className="ctl-label">Task title</label>
          <input
            className="ctl-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Homepage Development"
          />
        </div>

        <div className="modal-footer">
          <button className="btn-primary" onClick={handleAddTask} disabled={loading}>
            {loading ? "Adding..." : "Add entry"}
          </button>
          <button className="btn-cancel" onClick={onClose} disabled={loading}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
