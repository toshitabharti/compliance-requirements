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

export default function App() {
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
      </header>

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
                    <th>Status</th>
                    <th>Last Verified</th>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
