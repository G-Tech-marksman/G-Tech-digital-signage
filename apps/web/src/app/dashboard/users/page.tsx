"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import type { Site } from "@/lib/types";

type UserRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  siteIds?: string[];
  sites?: { id: string; name: string }[];
};

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [me, setMe] = useState<UserRow | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("operator");
  const [newSiteIds, setNewSiteIds] = useState<string[]>([]);

  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editRole, setEditRole] = useState("admin");
  const [editSiteIds, setEditSiteIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    const [uRes, meRes, sRes] = await Promise.all([
      fetch("/api/users"),
      fetch("/api/auth/me"),
      fetch("/api/sites"),
    ]);
    if (uRes.ok) setUsers(await uRes.json());
    if (meRes.ok) setMe(await meRes.json());
    if (sRes.ok) setSites(await sRes.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function toggleId(list: string[], id: string, set: (v: string[]) => void) {
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function createUser(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        siteIds: newSiteIds,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Create failed");
      return;
    }
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    setNewSiteIds([]);
    setMessage("User created");
    await load();
  }

  function startEdit(user: UserRow) {
    setEditId(user.id);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditPassword("");
    setEditRole(user.role);
    setEditSiteIds(user.siteIds || user.sites?.map((s) => s.id) || []);
    setError("");
    setMessage("");
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editId) return;
    setError("");
    setMessage("");
    const body: Record<string, unknown> = {
      name: editName,
      email: editEmail,
      role: editRole,
      siteIds: editSiteIds,
    };
    if (editPassword) body.password = editPassword;

    const res = await fetch(`/api/users/${editId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }
    setEditId(null);
    setMessage("User updated");
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this user?")) return;
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Delete failed");
      return;
    }
    setMessage("User deleted");
    await load();
  }

  const isAdmin = me?.role === "admin";

  function siteChecklist(
    selected: string[],
    onToggle: (id: string) => void,
  ) {
    if (sites.length === 0) {
      return (
        <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          No sites yet. Create sites first, then assign them here.
        </div>
      );
    }
    return (
      <div
        style={{
          display: "grid",
          gap: "0.35rem",
          gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))",
        }}
      >
        {sites.map((site) => (
          <label
            key={site.id}
            style={{
              display: "flex",
              gap: "0.45rem",
              alignItems: "center",
              padding: "0.45rem 0.55rem",
              borderRadius: 8,
              border: "1px solid var(--line)",
              background: selected.includes(site.id) ? "rgba(212,160,23,0.12)" : "transparent",
              cursor: "pointer",
              fontSize: "0.9rem",
            }}
          >
            <input
              type="checkbox"
              checked={selected.includes(site.id)}
              onChange={() => onToggle(site.id)}
            />
            {site.name}
          </label>
        ))}
      </div>
    );
  }

  return (
    <div className="fade-up" style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1
          style={{
            margin: 0,
            fontFamily: "var(--font-display)",
            fontSize: "2rem",
            letterSpacing: "-0.03em",
          }}
        >
          Users
        </h1>
        <p style={{ color: "var(--muted)", margin: "0.4rem 0 0" }}>
          Assign sites to users. Each user can open Sites and manage every site assigned to them.
        </p>
      </div>

      {message ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "var(--accent)" }}>
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="panel" style={{ padding: "0.9rem 1.1rem", color: "#ffb4b4" }}>
          {error}
        </div>
      ) : null}

      {isAdmin ? (
        <form
          className="panel"
          onSubmit={createUser}
          style={{ padding: "1.1rem", display: "grid", gap: "0.75rem" }}
        >
          <div style={{ fontWeight: 700 }}>Add user</div>
          <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
            <input className="input" placeholder="Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <input
              className="input"
              type="email"
              placeholder="Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
            />
            <input
              className="input"
              type="password"
              placeholder="Password (min 8)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
            />
            <select className="input" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
              <option value="operator">Operator</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <div style={{ fontWeight: 600, marginBottom: "0.45rem" }}>Assigned sites</div>
            {siteChecklist(newSiteIds, (id) => toggleId(newSiteIds, id, setNewSiteIds))}
          </div>
          <button className="btn btn-primary" type="submit" style={{ justifySelf: "start" }}>
            Create user
          </button>
        </form>
      ) : null}

      <div style={{ display: "grid", gap: "0.75rem" }}>
        {users.map((user) => (
          <div key={user.id} className="panel" style={{ padding: "1.1rem", display: "grid", gap: "0.85rem" }}>
            {editId === user.id ? (
              <form onSubmit={saveEdit} style={{ display: "grid", gap: "0.75rem" }}>
                <div style={{ fontWeight: 700 }}>Edit user</div>
                <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
                  <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" />
                  <input
                    className="input"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email"
                    required
                  />
                  <input
                    className="input"
                    type="password"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="New password (optional)"
                    minLength={8}
                  />
                  {isAdmin ? (
                    <select className="input" value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                      <option value="admin">Admin</option>
                      <option value="operator">Operator</option>
                    </select>
                  ) : null}
                </div>
                {isAdmin ? (
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: "0.45rem" }}>Assigned sites</div>
                    {siteChecklist(editSiteIds, (id) => toggleId(editSiteIds, id, setEditSiteIds))}
                  </div>
                ) : null}
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <button className="btn btn-primary" type="submit">
                    Save
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => setEditId(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "1rem",
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {user.name}{" "}
                    <span style={{ color: "var(--muted)", fontWeight: 500, fontSize: "0.9rem" }}>
                      · {user.role}
                      {me?.id === user.id ? " · you" : ""}
                    </span>
                  </div>
                  <div style={{ color: "var(--muted)", fontSize: "0.9rem" }}>{user.email}</div>
                  <div style={{ color: "var(--muted)", fontSize: "0.85rem", marginTop: 4 }}>
                    {user.role === "admin"
                      ? "Admin · all sites"
                      : user.sites?.length
                        ? `Sites: ${user.sites.map((s) => s.name).join(", ")}`
                        : "No sites assigned"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  {(isAdmin || me?.id === user.id) && (
                    <button className="btn btn-ghost" type="button" onClick={() => startEdit(user)}>
                      Edit
                    </button>
                  )}
                  {isAdmin && me?.id !== user.id ? (
                    <button className="btn btn-danger" type="button" onClick={() => remove(user.id)}>
                      Delete
                    </button>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
