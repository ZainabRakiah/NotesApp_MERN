/**
 * NOTE FORM - Create & Update
 * ---------------------------
 * This single form handles both CREATE and UPDATE (Edit):
 * - If `editingNote` is null → CREATE mode (POST)
 * - If `editingNote` has data → UPDATE mode (PUT)
 *
 * This is a common React pattern: one form, two operations.
 */

import { useState, useEffect } from "react";

const NoteForm = ({ onSubmit, editingNote, onCancelEdit, isSaving }) => {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  // When user clicks "Edit", populate form with existing note data
  useEffect(() => {
    if (editingNote) {
      setTitle(editingNote.title);
      setContent(editingNote.content);
    } else {
      setTitle("");
      setContent("");
    }
  }, [editingNote]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    const saved = await onSubmit({ title, content });
    if (saved && !editingNote) {
      setTitle("");
      setContent("");
    }
  };

  return (
    <div className="note-form">
      <h3>
        {editingNote ? "Edit Note" : "Create New Note"}
        <span className="badge">{editingNote ? "UPDATE" : "CREATE"}</span>
      </h3>

      <form onSubmit={handleSubmit} aria-busy={isSaving}>
        <div className="form-group">
          <label htmlFor="title">Title</label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title"
            required
            disabled={isSaving}
          />
        </div>

        <div className="form-group">
          <label htmlFor="content">Content</label>
          <textarea
            id="content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your note here..."
            required
            disabled={isSaving}
          />
        </div>

        <div className="note-form-actions">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? "Saving..." : editingNote ? "Update Note" : "Add Note"}
          </button>
          {editingNote && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

export default NoteForm;
