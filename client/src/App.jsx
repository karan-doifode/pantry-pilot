import { useCallback, useEffect, useMemo, useState } from "react";

const categories = [
  "Produce",
  "Dairy",
  "Bakery",
  "Pantry",
  "Frozen",
  "Snacks",
  "Other",
];
const units = ["pieces", "g", "kg", "ml", "L", "packs"];
const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
const emptyForm = {
  name: "",
  category: "Produce",
  quantity: "1",
  unit: "pieces",
  lowStockAt: "1",
  expiryDate: "",
};

async function request(path, options = {}, token = "") {
  const headers = { ...options.headers };
  if (options.body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers,
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const error = new Error(
      payload.error || "Something went wrong. Please try again."
    );
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

function dateLabel(date) {
  if (!date) return "No date";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

function expiresSoon(date) {
  if (!date) return false;
  const today = new Date();
  const todayUtc = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const expiryUtc = Date.parse(`${date.slice(0, 10)}T00:00:00.000Z`);
  const days = (expiryUtc - todayUtc) / 86400000;
  return days >= 0 && days <= 7;
}

function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("pantry-pilot-token") || ""
  );
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ email: "", password: "" });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [filter, setFilter] = useState("Everything");
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!token) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    request("/auth/me", {}, token)
      .then(({ user: sessionUser }) => {
        if (active) setUser(sessionUser);
      })
      .catch((err) => {
        if (active) {
          if (err.status === 401) {
            sessionStorage.removeItem("pantry-pilot-token");
            setToken("");
            setAuthMessage("Your session expired. Please sign in again.");
          } else {
            setAuthError("Unable to verify your session right now. Check your connection and try again.");
          }
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await request("/items", {}, token));
    } catch (err) {
      if (err.status === 401) {
        endSession("Your session expired. Please sign in again.");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user && token) {
      refresh();
    } else {
      setItems([]);
      setLoading(false);
    }
  }, [refresh, token, user]);

  function endSession(message = "") {
    sessionStorage.removeItem("pantry-pilot-token");
    setToken("");
    setUser(null);
    setItems([]);
    setError("");
    setAuthMessage(message);
  }

  async function submitAuth(event) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    setAuthMessage("");
    try {
      const session = await request(`/auth/${authMode}`, {
        method: "POST",
        body: JSON.stringify(authForm),
      });
      sessionStorage.setItem("pantry-pilot-token", session.token);
      setToken(session.token);
      setUser(session.user);
      setAuthForm({ email: "", password: "" });
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  }

  const lowStock = items.filter((item) => item.quantity <= item.lowStockAt);
  const expiring = items.filter((item) => expiresSoon(item.expiryDate));

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesName = !query || item.name.toLowerCase().includes(query);
      const matchesCategory =
        category === "All categories" || item.category === category;
      const matchesFilter =
        filter === "Everything" ||
        (filter === "Low stock" && item.quantity <= item.lowStockAt) ||
        (filter === "Expiring soon" && expiring.includes(item));
      return matchesName && matchesCategory && matchesFilter;
    });
  }, [items, search, category, filter, expiring]);

  function openForm(item = null) {
    setDialog(item ? item._id : "new");
    setForm(
      item
        ? {
            name: item.name,
            category: item.category,
            quantity: String(item.quantity),
            unit: item.unit,
            lowStockAt: String(item.lowStockAt),
            expiryDate: item.expiryDate
              ? new Date(item.expiryDate).toISOString().slice(0, 10)
              : "",
          }
        : emptyForm
    );
    setError("");
    setNotice("");
  }

  async function saveItem(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        quantity: Number(form.quantity),
        lowStockAt: Number(form.lowStockAt),
      };
      const editing = dialog !== "new";
      await request(editing ? `/items/${dialog}` : "/items", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      }, token);
      setDialog(null);
      setNotice(editing ? "Pantry item updated." : "Pantry item added.");
      await refresh();
    } catch (err) {
      if (err.status === 401) {
        endSession("Your session expired. Please sign in again.");
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item) {
    if (!window.confirm(`Remove ${item.name} from your pantry?`)) return;
    try {
      await request(`/items/${item._id}`, { method: "DELETE" }, token);
      setNotice(`${item.name} removed.`);
      await refresh();
    } catch (err) {
      if (err.status === 401) {
        endSession("Your session expired. Please sign in again.");
      } else {
        setError(err.message);
      }
    }
  }

  function setField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function setAuthField(event) {
    setAuthForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  const initials = user ? user.email.slice(0, 1).toUpperCase() : "PP";

  if (authLoading) {
    return <main className="auth-loading" aria-live="polite">Opening your pantry…</main>;
  }

  if (!user) {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <a className="brand auth-brand" href="#" aria-label="Pantry Pilot home">
            <span className="brand-mark">p.</span>
            <span>pantry pilot</span>
          </a>
          <p className="eyebrow">{authMode === "login" ? "WELCOME BACK" : "YOUR KITCHEN, YOUR SPACE"}</p>
          <h1>{authMode === "login" ? <>A little more <em>in control.</em></> : <>Make room for <em>good things.</em></>}</h1>
          <p className="auth-intro">
            {authMode === "login"
              ? "Sign in to pick up where you left off."
              : "Create an account to start your own pantry."}
          </p>
          {authMessage && <div className="notice" role="status">{authMessage}</div>}
          {authError && <div className="error-banner" role="alert">{authError}</div>}
          <form className="auth-form" onSubmit={submitAuth}>
            <label className="field full">
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength="254"
                value={authForm.email}
                onChange={setAuthField}
              />
            </label>
            <label className="field full">
              Password
              <input
                name="password"
                type="password"
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                minLength="12"
                maxLength="128"
                required
                value={authForm.password}
                onChange={setAuthField}
              />
            </label>
            {authMode === "register" && (
              <p className="password-hint">Use at least 12 characters. Passwords are never stored as plain text.</p>
            )}
            <button className="primary-button auth-submit" disabled={authBusy}>
              {authBusy
                ? "Please wait…"
                : authMode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>
          <p className="auth-switch">
            {authMode === "login" ? "New to Pantry Pilot?" : "Already have an account?"}
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setAuthError("");
                setAuthForm({ email: "", password: "" });
              }}
            >
              {authMode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Pantry Pilot home">
          <span className="brand-mark">p.</span>
          <span>pantry pilot</span>
        </a>
        <p className="side-label">YOUR SPACE</p>
        <button className="nav-item active" type="button">
          <span className="nav-icon">▦</span> Pantry overview
        </button>
        <div className="sidebar-note">
          <span className="note-spark">✳</span>
          <p>Less waste.<br />More good meals.</p>
          <span className="note-leaf">✿</span>
        </div>
        <div className="profile">
          <div className="avatar">{initials}</div>
          <div><strong>My kitchen</strong><small>{user.email}</small></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="crumb">Your space <span>/</span> <b>Pantry</b></div>
          <div className="topbar-right">
            <span className="today">{new Intl.DateTimeFormat("en", {
              weekday: "short", month: "short", day: "numeric",
            }).format(new Date())}</span>
            <div className="avatar small">{initials}</div>
            <button className="logout-button" onClick={() => endSession()}>Sign out</button>
          </div>
        </header>

        <div className="page-wrap">
          <section className="welcome-row">
            <div>
              <p className="eyebrow"><span className="sun">✳</span> YOUR KITCHEN, IN GOOD ORDER</p>
              <h1>A little more <em>in control.</em></h1>
              <p className="subtitle">A fresh look at what’s on your shelves.</p>
            </div>
            <button className="primary-button" onClick={() => openForm()}>
              <span>＋</span> Add an item
            </button>
          </section>

          <section className="stats-grid" aria-label="Pantry summary">
            <article className="stat-card">
              <span className="stat-icon mint">▤</span>
              <span className="stat-label">IN YOUR PANTRY</span>
              <strong>{items.length}<small> items</small></strong>
              <span className="stat-foot">Across {new Set(items.map((item) => item.category)).size} categories</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon peach">⌁</span>
              <span className="stat-label">RUNNING LOW</span>
              <strong>{lowStock.length}<small> items</small></strong>
              <button className="stat-link" onClick={() => setFilter("Low stock")}>See what’s low <span>↗</span></button>
            </article>
            <article className="stat-card">
              <span className="stat-icon lilac">◷</span>
              <span className="stat-label">USE THESE SOON</span>
              <strong>{expiring.length}<small> items</small></strong>
              <button className="stat-link" onClick={() => setFilter("Expiring soon")}>Check dates <span>↗</span></button>
            </article>
            <article className="tip-card">
              <span className="tip-kicker">A SMALL TIP <span>✳</span></span>
              <p>Keep an eye on<br /><em>the good stuff.</em></p>
              <span className="tip-decoration">✿</span>
            </article>
          </section>

          <section className="inventory-section">
            <div className="section-heading">
              <div><p className="eyebrow">THE GOOD STUFF</p><h2>Your pantry <span>({items.length})</span></h2></div>
              <span className="updated-note"><span className="live-dot" /> Up to date</span>
            </div>
            <div className="filter-bar">
              <label className="search-box">
                <span aria-hidden="true">⌕</span>
                <input
                  aria-label="Search pantry"
                  placeholder="Find something..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <label className="select-wrap">
                <span className="sr-only">Filter by category</span>
                <select value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option>All categories</option>
                  {categories.map((value) => <option key={value}>{value}</option>)}
                </select>
                <span className="chevron">⌄</span>
              </label>
              <div className="filter-pills" role="group" aria-label="Filter by status">
                {["Everything", "Low stock", "Expiring soon"].map((value) => (
                  <button
                    className={filter === value ? "filter-pill selected" : "filter-pill"}
                    key={value}
                    onClick={() => setFilter(value)}
                    type="button"
                  >{value}</button>
                ))}
              </div>
            </div>

            {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
            {error && !dialog && <div className="error-banner" role="alert">{error}<button onClick={() => setError("")}>Dismiss</button></div>}

            <div className="table-wrap">
              <table>
                <thead><tr><th>ITEM</th><th>CATEGORY</th><th>QUANTITY</th><th>BEST BEFORE</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {loading ? (
                    <tr><td className="empty-row" colSpan="6">Getting your pantry in order…</td></tr>
                  ) : visibleItems.length === 0 ? (
                    <tr><td className="empty-row" colSpan="6">
                      <span className="empty-icon">✿</span>
                      <strong>{items.length ? "Nothing matches just now." : "Your pantry is a blank canvas."}</strong>
                      <span>{items.length ? "Try another search or filter." : "Add your first item to get started."}</span>
                      {!items.length && <button className="text-button" onClick={() => openForm()}>Add an item →</button>}
                    </td></tr>
                  ) : visibleItems.map((item) => {
                    const isLow = item.quantity <= item.lowStockAt;
                    const isExpiring = expiring.includes(item);
                    return (
                      <tr key={item._id}>
                        <td><div className="item-cell"><span className={`food-icon ${item.category.toLowerCase()}`}>{item.category === "Produce" ? "✿" : item.category === "Dairy" ? "◌" : item.category === "Bakery" ? "◉" : "✳"}</span><strong>{item.name}</strong></div></td>
                        <td><span className="category-tag">{item.category}</span></td>
                        <td><span className="quantity">{item.quantity}</span><span className="unit"> {item.unit}</span></td>
                        <td className={isExpiring ? "expiry soon" : "expiry"}>{item.expiryDate ? dateLabel(item.expiryDate) : <span className="muted">—</span>}</td>
                        <td><span className={`status ${isLow ? "low" : "good"}`}><i />{isLow ? "Running low" : "In stock"}</span></td>
                        <td><div className="row-actions">
                          <button aria-label={`Edit ${item.name}`} onClick={() => openForm(item)}>Edit</button>
                          <button aria-label={`Remove ${item.name}`} onClick={() => removeItem(item)}>×</button>
                        </div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <footer className="table-footer"><span>Showing <strong>{visibleItems.length}</strong> of <strong>{items.length}</strong> items</span><span>Made for a little less waste <span className="footer-heart">♥</span></span></footer>
          </section>
          <footer className="page-footer"><span>Pantry Pilot <span>·</span> a calmer kitchen starts here</span><span>Small steps, fresher shelves.</span></footer>
        </div>
      </main>

      {dialog && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setDialog(null);
        }}>
          <section className="item-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button className="modal-close" onClick={() => setDialog(null)} aria-label="Close dialog">×</button>
            <p className="eyebrow">{dialog === "new" ? "MAKE SOME ROOM" : "A QUICK UPDATE"}</p>
            <h2 id="modal-title">{dialog === "new" ? "Add to your pantry." : "Edit this item."}</h2>
            <p className="modal-intro">Keep the little details in one place.</p>
            {error && <div className="error-banner" role="alert">{error}</div>}
            <form onSubmit={saveItem}>
              <label className="field full">Item name<input name="name" required maxLength="80" autoFocus placeholder="e.g. Rolled oats" value={form.name} onChange={setField} /></label>
              <div className="field-row">
                <label className="field">Category<select name="category" value={form.category} onChange={setField}>{categories.map((value) => <option key={value}>{value}</option>)}</select></label>
                <label className="field">Quantity<input name="quantity" type="number" min="0" max="999999" step="any" required value={form.quantity} onChange={setField} /></label>
              </div>
              <div className="field-row">
                <label className="field">Unit<select name="unit" value={form.unit} onChange={setField}>{units.map((value) => <option key={value}>{value}</option>)}</select></label>
                <label className="field">Low-stock alert at<input name="lowStockAt" type="number" min="0" max="999999" step="any" required value={form.lowStockAt} onChange={setField} /></label>
              </div>
              <label className="field full">Best-before date <span className="optional">(optional)</span><input name="expiryDate" type="date" value={form.expiryDate} onChange={setField} /></label>
              <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDialog(null)} disabled={busy}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving…" : dialog === "new" ? "Add item" : "Save changes"}</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
