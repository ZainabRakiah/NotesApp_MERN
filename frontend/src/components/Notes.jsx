/**
 * NOTES PAGE - Full CRUD Demo
 * ---------------------------
 * This page demonstrates all 4 CRUD operations:
 *
 * CREATE → handleFormSubmit()  → POST /api/notes
 * READ   → fetchNotes()    → GET  /api/notes
 * UPDATE → handleFormSubmit()  → PUT  /api/notes/:id
 * DELETE → handleDelete()  → DELETE /api/notes/:id
 */

import { useState, useEffect, useRef } from "react";
import {
  getNotes,
  createNote,
  updateNote,
  deleteNote,
} from "../api";
import NoteForm from "./NoteForm";

const Notes = () => {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingNote, setEditingNote] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const savePending = useRef(false);

  // READ - Fetch all notes when page loads
  const fetchNotes = async () => {
    try {
      setLoading(true);
      const data = await getNotes();
      setNotes(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, []);

  // CREATE / UPDATE - Keep the form intact until the server confirms a save.
  const handleFormSubmit = async ({ title, content }) => {
    // A ref also guards repeat submissions before React has re-rendered.
    if (savePending.current) return false;
    savePending.current = true;
    setIsSaving(true);
    setError("");

    try {
      if (editingNote) {
        const updated = await updateNote(editingNote._id, title, content);
        setNotes((current) => current.map((n) => (n._id === updated._id ? updated : n)));
        setEditingNote(null);
      } else {
        const newNote = await createNote(title, content);
        setNotes((current) => [newNote, ...current]);
      }
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      savePending.current = false;
      setIsSaving(false);
    }
  };

  // DELETE - Remove a note
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this note?")) return;

    try {
      await deleteNote(id);
      setNotes((current) => current.filter((n) => n._id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) return <div className="loading">Loading your notes...</div>;

  return (
    <div className="container">
      <div className="notes-header">
        <h2>My Notes = {notes.length}</h2>
      </div>

      {error && <div className="error-message">{error}</div>}

      <NoteForm
        onSubmit={handleFormSubmit}
        editingNote={editingNote}
        onCancelEdit={() => setEditingNote(null)}
        isSaving={isSaving}
      />

      <div className="notes-list">
        {notes.length === 0 ? (
          <div className="empty-state">
            <h3>No notes yet</h3>
            <p>Create your first note using the form above!</p>
          </div>
        ) : (
          notes.map((note) => (
            <div key={note._id} className="note-card">
              <h3>{note.title}</h3>
              <p>{note.content}</p>
              <div className="note-card-footer">
                <span className="note-date">
                  {formatDate(note.createdAt)}
                </span>
                <div className="note-actions">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditingNote(note)}
                    disabled={isSaving}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(note._id)}
                    disabled={isSaving}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Notes;
