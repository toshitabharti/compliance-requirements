import { useState } from 'react';
import './App.css';

function DisclaimerBanner() {
  return (
    <div className="disclaimer-banner" role="note">
      This is a starting point for research, not legal advice or a clearance opinion. Verify
      with official sources and a trademark attorney before use.
    </div>
  );
}

function JurisdictionSection({ title, data }) {
  if (!data) return null;

  return (
    <section className="results">
      <h2>{title}</h2>

      {data.status === 'unavailable' && (
        <p className="status-note unavailable">
          <strong>Not connected:</strong> {data.message}
        </p>
      )}

      {data.status === 'error' && (
        <p className="status-note error">
          <strong>Lookup failed:</strong> {data.message}
        </p>
      )}

      {data.status === 'ok' && data.results.length === 0 && (
        <p className="status-note">No matching marks found in this register for this name.</p>
      )}

      {data.status === 'ok' && data.results.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mark Name</th>
                <th>Status</th>
                <th>Owner</th>
                <th>Filing / Registration Date</th>
                <th>Class(es)</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((r) => (
                <tr key={r.id}>
                  <td>{r.mark_name}</td>
                  <td>
                    <span className={`badge ${(r.status ?? '').toLowerCase()}`}>{r.status}</span>
                  </td>
                  <td>{r.owner_name}</td>
                  <td>{r.registration_date ?? r.filing_date ?? '—'}</td>
                  <td>{(r.trademark_classes ?? []).join(', ') || '—'}</td>
                  <td>
                    {r.source_url ? (
                      <a href={r.source_url} target="_blank" rel="noopener noreferrer">
                        Source ↗
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function App() {
  const [brand, setBrand] = useState('');
  const [data, setData] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = brand.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const res = await fetch(`/search?brand=${encodeURIComponent(trimmed)}`);
      if (!res.ok) throw new Error('Request failed');
      const body = await res.json();
      setData(body);
    } catch {
      setError('Could not reach the trademark search API. Please try again.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <DisclaimerBanner />

      <header>
        <h1>Brand Trademark Search</h1>
        <p className="subtitle">
          Search a brand or word name against the US (USPTO) and UK (UK IPO) trademark
          registers.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="search-form">
        <label>
          Brand / word name
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="e.g. Acme"
          />
        </label>

        <button type="submit" disabled={loading || !brand.trim()}>
          {loading ? 'Searching…' : 'Submit'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {hasSearched && !loading && !error && data && (
        <>
          <JurisdictionSection title="United States (USPTO)" data={data.jurisdictions.US} />
          <JurisdictionSection title="United Kingdom (UK IPO)" data={data.jurisdictions.UK} />
        </>
      )}
    </div>
  );
}
