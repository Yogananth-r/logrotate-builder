import { useMemo, useState } from "react";
import "./App.css";

const initial = {
  paths: "/var/log/myapp/*.log",
  frequency: "daily",
  rotate: 14,
  compress: true,
  delaycompress: true,
  missingok: true,
  notifempty: true,
  method: "rename",
  reloadCommand: "systemctl kill -s HUP myapp",
};

function App() {
  const [form, setForm] = useState(initial);
  const [copied, setCopied] = useState(false);

  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  const { config, warnings } = useMemo(() => {
    const problems = [];
    const logPaths = form.paths
      .split("\n")
      .map((path) => path.trim())
      .filter(Boolean);

    if (!logPaths.length) problems.push("Add at least one log file path.");
    if (logPaths.some((path) => !path.startsWith("/"))) {
      problems.push("Use absolute paths for log files.");
    }
    if (!Number.isInteger(Number(form.rotate)) || Number(form.rotate) < 0) {
      problems.push("Retention must be a whole number of 0 or more.");
    }
    if (form.method === "copytruncate" && form.reloadCommand.trim()) {
      problems.push("Copytruncate is selected, so the reload command won’t be used.");
    }

    const lines = [
      `${logPaths.join(" ") || "/var/log/myapp/*.log"} {`,
      ` ${form.frequency}`,
      ` rotate ${Math.max(0, Number(form.rotate) || 0)}`,
      form.compress ? " compress" : null,
      form.compress && form.delaycompress ? " delaycompress" : null,
      form.missingok ? " missingok" : null,
      form.notifempty ? " notifempty" : null,
      form.method === "copytruncate" ? " copytruncate" : null,
      form.method === "rename" && form.reloadCommand.trim()
        ? ` postrotate\n ${form.reloadCommand.trim()}\n endscript`
        : null,
      "}",
      "",
    ].filter((line) => line !== null);

    return { config: lines.join("\n"), warnings: problems };
  }, [form]);

  async function copyConfig() {
    await navigator.clipboard.writeText(config);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  function downloadConfig() {
    const blob = new Blob([config], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "myapp";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="app">
      <header className="header">
        <a className="logo" href="/">
  <svg className="log-icon" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7 8h15c2.2 0 4 3.6 4 8s-1.8 8-4 8H7z" fill="#a86c3c" stroke="#e0ad72" strokeWidth="1.5" />
    <ellipse cx="7" cy="16" rx="4" ry="8" fill="#d69a5e" stroke="#f0c98f" strokeWidth="1.5" />
    <ellipse cx="7" cy="16" rx="1.8" ry="4.2" fill="none" stroke="#9c633b" strokeWidth="1.2" />
  </svg>
  <span aria-hidden="true">🔨</span>
  <span>Logrotate Builder</span>
</a>
        <span className="header-note">LOG MANAGEMENT / CONFIG BUILDER</span>
      </header>

      <section className="hero">
        <p className="eyebrow">CLOUDOPS TOOLKIT / 03</p>
        <h1>Keep logs in check.</h1>
        <p className="subtitle">
          Configure rotation, compression, retention, and reload behavior.
          Preview the rule before using it.
        </p>
      </section>

      <section className="workspace">
        <div className="panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">CONFIGURATION</p>
              <h2>Rotation settings</h2>
            </div>
          </div>

          <label className="field">
            <span>Log file paths</span>
            <textarea
              rows="3"
              value={form.paths}
              onChange={(event) => update("paths", event.target.value)}
              placeholder="/var/log/myapp/*.log"
            />
            <small>Enter one absolute path or glob pattern per line.</small>
          </label>

          <div className="row">
            <label className="field">
              <span>Rotate</span>
              <select
                value={form.frequency}
                onChange={(event) => update("frequency", event.target.value)}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </label>

            <label className="field">
              <span>Keep rotated logs</span>
              <input
                type="number"
                min="0"
                step="1"
                value={form.rotate}
                onChange={(event) => update("rotate", event.target.value)}
              />
              <small>Number of old log files to retain.</small>
            </label>
          </div>

          <div className="options">
            <p className="eyebrow">OPTIONS</p>
            {[
              ["compress", "Compress rotated logs"],
              ["delaycompress", "Compress starting with the next rotation"],
              ["missingok", "Ignore missing log files"],
              ["notifempty", "Skip empty log files"],
            ].map(([key, label]) => (
              <label className="check" key={key}>
                <input
                  type="checkbox"
                  checked={form[key]}
                  onChange={(event) => update(key, event.target.checked)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <label className="field">
            <span>Rotation method</span>
            <select
              value={form.method}
              onChange={(event) => update("method", event.target.value)}
            >
              <option value="rename">Rename and create a new log</option>
              <option value="copytruncate">Copy then truncate the active log</option>
            </select>
            <small>
              Rename is the usual approach when the application can reopen its log.
              Copytruncate can lose log lines during the copy/truncate window.
            </small>
          </label>

          {form.method === "rename" && (
            <label className="field">
              <span>Post-rotation command</span>
              <input
                value={form.reloadCommand}
                onChange={(event) => update("reloadCommand", event.target.value)}
                placeholder="systemctl kill -s HUP myapp"
              />
              <small>
                Optional command inside postrotate/endscript, commonly used to
                signal an application to reopen its log.
              </small>
            </label>
          )}
        </div>

        <div className="panel preview">
          <div className="panel-title">
            <div>
              <p className="eyebrow">LIVE PREVIEW</p>
              <h2>Generated rule</h2>
            </div>
            <span className="live"><i /> LIVE</span>
          </div>

          <pre><code>{config}</code></pre>

          <div className="checks">
            <strong>Quick checks</strong>
            {warnings.length ? (
              warnings.map((warning) => (
                <p className="warning" key={warning}>! {warning}</p>
              ))
            ) : (
              <p className="ok">
                No common issues found. Review the rule for your application
                before installing it.
              </p>
            )}
          </div>

          <div className="buttons">
            <button className="button secondary" onClick={copyConfig}>
              {copied ? "Copied!" : "Copy config"}
            </button>
            <button className="button primary" onClick={downloadConfig}>
              Download config
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
