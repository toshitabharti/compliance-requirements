import { useEffect, useState } from 'react';
import './App.css';

function DisclaimerBanner() {
  return (
    <div className="disclaimer-banner" role="note">
      This is a starting point for research, not legal advice. Verify with official sources
      before shipping.
    </div>
  );
}

function ReviewQueue() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  function load() {
    fetch('/review-queue')
      .then((res) => res.json())
      .then(setItems)
      .catch(() => setError('Could not load the review queue from the API.'));
  }

  useEffect(load, []);

  async function decide(id, action) {
    setBusyId(id);
    try {
      await fetch(`/review-queue/${id}/${action}`, { method: 'POST' });
      load();
    } catch {
      setError(`Could not ${action} that item. Please try again.`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="review-queue">
      <h2>Review queue</h2>
      <p className="subtitle">
        The scheduled source-refresh job flags a change here instead of updating a requirement
        automatically. Nothing below is live until approved.
      </p>

      {error && <p className="error">{error}</p>}

      {items && items.length === 0 && <p>No pending changes — every automated source matches its last check.</p>}

      {items && items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Requirement</th>
                <th>Where</th>
                <th>Checked</th>
                <th>Note</th>
                <th>Source</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.requirement_name}</td>
                  <td>
                    {item.product_category} / {item.country}
                  </td>
                  <td>{new Date(item.checked_at).toLocaleDateString()}</td>
                  <td>{item.note}</td>
                  <td>
                    <a href={item.source_url} target="_blank" rel="noopener noreferrer">
                      Source ↗
                    </a>
                  </td>
                  <td className="review-actions">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => decide(item.id, 'approve')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busyId === item.id}
                      onClick={() => decide(item.id, 'reject')}
                    >
                      Reject
                    </button>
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
  const [view, setView] = useState('search');
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [product, setProduct] = useState('');
  const [country, setCountry] = useState('');
  const [results, setResults] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/requirements/options')
      .then((res) => res.json())
      .then((data) => {
        setCategories(data.categories);
        setCountries(data.countries);
        setProduct(data.categories[0] ?? '');
        setCountry(data.countries[0] ?? '');
      })
      .catch(() => setError('Could not load form options from the API.'));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!product || !country) return;

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const res = await fetch(
        `/requirements?product=${encodeURIComponent(product)}&country=${encodeURIComponent(country)}`
      );
      if (!res.ok) throw new Error('Request failed');
      const data = await res.json();
      setResults(data);
    } catch {
      setError('Could not fetch requirements. Please try again.');
      setResults(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <DisclaimerBanner />

      <header>
        <h1>Cross-Border Compliance Requirements</h1>
        <p className="subtitle">
          Select a product category and destination country to see applicable requirements.
        </p>
        <nav className="view-tabs">
          <button
            type="button"
            className={view === 'search' ? 'active' : ''}
            onClick={() => setView('search')}
          >
            Search
          </button>
          <button
            type="button"
            className={view === 'review' ? 'active' : ''}
            onClick={() => setView('review')}
          >
            Review queue
          </button>
        </nav>
      </header>

      {view === 'review' && <ReviewQueue />}

      {view === 'search' && (
        <>
          <form onSubmit={handleSubmit} className="search-form">
            <label>
              Product category
              <select value={product} onChange={(e) => setProduct(e.target.value)}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Destination country
              <select value={country} onChange={(e) => setCountry(e.target.value)}>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <button type="submit" disabled={loading || !product || !country}>
              {loading ? 'Searching…' : 'Submit'}
            </button>
          </form>

          {error && <p className="error">{error}</p>}

          {hasSearched && !loading && !error && (
            <section className="results">
              <h2>
                Results: {product} &rarr; {country}
              </h2>

              {results && results.length === 0 && (
                <p>No requirements found for this combination in the current dataset.</p>
              )}

              {results && results.length > 0 && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Requirement Name</th>
                        <th>Description</th>
                        <th>Regulatory Body</th>
                        <th>Source</th>
                        <th>Compliance</th>
                        <th>Last Verified</th>
                        <th>Freshness</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r) => (
                        <tr key={r.id}>
                          <td>{r.requirement_name}</td>
                          <td>{r.requirement_description}</td>
                          <td>{r.regulatory_body}</td>
                          <td>
                            <a href={r.source_url} target="_blank" rel="noopener noreferrer">
                              Source ↗
                            </a>
                          </td>
                          <td>
                            <span className={`badge ${r.mandatory_or_recommended.toLowerCase()}`}>
                              {r.mandatory_or_recommended}
                            </span>
                          </td>
                          <td>{r.last_verified_date}</td>
                          <td>
                            <span className={`badge fetch-${r.fetch_status.replace('_', '-')}`}>
                              {r.fetch_status === 'automated' ? 'Auto-checked' : 'Manual only'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
