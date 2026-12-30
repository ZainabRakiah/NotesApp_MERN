import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

let server;
let Notes;
const originalFetch = globalThis.fetch;
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const savedNote = {
  _id: "note-1",
  title: "Original title",
  content: "Original content",
  createdAt: "2026-01-01T12:00:00Z",
};
const response = (data, status = 200) =>
  new Response(JSON.stringify(data), { status });

before(async () => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => null },
  });
  server = await createServer({
    configFile: false,
    plugins: [react()],
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  Notes = (await server.ssrLoadModule("/src/components/Notes.jsx")).default;
});

after(async () => {
  globalThis.fetch = originalFetch;
  if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
  else delete globalThis.localStorage;
  await server?.close();
});

async function renderNotes(initialNotes, save) {
  globalThis.fetch = async (url, options) => {
    if (url === "/api/notes" && !options.method) return response(initialNotes);
    return save(url, options);
  };
  let view;
  await act(async () => { view = TestRenderer.create(React.createElement(Notes)); });
  return view;
}

function fields(view) {
  return [
    view.root.findByType("input"),
    view.root.findByType("textarea"),
  ];
}

function enterDraft(view) {
  act(() => {
    const [title, content] = fields(view);
    title.props.onChange({ target: { value: "My draft" } });
    content.props.onChange({ target: { value: "Do not lose this text" } });
  });
}

function values(view) {
  return fields(view).map((field) => field.props.value);
}

function submit(view) {
  return view.root.findByType("form").props.onSubmit({ preventDefault() {} });
}

test("new note draft survives failure and clears only after a successful retry", async () => {
  let result = response({ message: "Server unavailable" }, 503);
  const writes = [];
  const view = await renderNotes([], async (url, options) => {
    writes.push([url, options.method, JSON.parse(options.body)]);
    return result;
  });
  try {
    enterDraft(view);
    await act(async () => { await submit(view); });
    assert.deepEqual(values(view), ["My draft", "Do not lose this text"]);
    assert.ok(view.root.findByProps({ className: "error-message" }));
    result = response({ ...savedNote, title: "My draft", content: "Do not lose this text" }, 201);
    await act(async () => { await submit(view); });
    assert.deepEqual(values(view), ["", ""]);
    assert.equal(view.root.findAllByProps({ className: "error-message" }).length, 0);
    assert.equal(writes.length, 2);
    assert.equal(writes[0][1], "POST");
    assert.deepEqual(writes[0][2], writes[1][2]);
  } finally {
    act(() => view.unmount());
  }
});

test("an in-flight save keeps the draft and suppresses duplicate submissions", async () => {
  let resolve;
  const pending = new Promise((done) => { resolve = done; });
  let writes = 0;
  const view = await renderNotes([], async () => { writes++; return pending; });
  try {
    enterDraft(view);
    let first;
    act(() => {
      first = submit(view);
      submit(view); // Same render: the synchronous ref guard must prevent duplicates.
    });
    assert.deepEqual(values(view), ["My draft", "Do not lose this text"]);
    assert.equal(fields(view)[0].props.disabled, true);
    await act(async () => { await submit(view); });
    assert.equal(writes, 1);
    await act(async () => {
      resolve(response(savedNote, 201));
      await first;
    });
    assert.deepEqual(values(view), ["", ""]);
    assert.equal(fields(view)[0].props.disabled, false);
  } finally {
    resolve(response(savedNote, 201));
    act(() => view.unmount());
  }
});

test("failed edit remains editable and successful retry closes edit mode", async () => {
  let result = response({ message: "Server unavailable" }, 503);
  const writes = [];
  const view = await renderNotes([savedNote], async (url, options) => {
    writes.push([url, options.method]);
    return result;
  });
  try {
    const edit = view.root.findAllByType("button").find((button) => button.props.children === "Edit");
    act(() => edit.props.onClick());
    enterDraft(view);
    await act(async () => { await submit(view); });
    assert.deepEqual(values(view), ["My draft", "Do not lose this text"]);
    result = response({ ...savedNote, title: "My draft", content: "Do not lose this text" });
    await act(async () => { await submit(view); });
    assert.deepEqual(values(view), ["", ""]);
    assert.deepEqual(writes, [["/api/notes/note-1", "PUT"], ["/api/notes/note-1", "PUT"]]);
  } finally {
    act(() => view.unmount());
  }
});
