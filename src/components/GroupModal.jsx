import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CURRENCIES } from '../utils/currency.js';

export function GroupModal({ initialName = '', initialCurrency = 'INR', onClose, onSubmit }) {
  const [name, setName] = useState(initialName);
  const [currency, setCurrency] = useState(initialCurrency);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a plan name.');
      return;
    }
    onSubmit({ name: trimmed, currency });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Edit Plan Details</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="form-error">{error}</div>}
            <div className="field">
              <label className="field-label" htmlFor="group-name-input">
                Plan name
              </label>
              <input
                id="group-name-input"
                type="text"
                className="text-input"
                placeholder="Enter plan name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                autoFocus
                maxLength={60}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="group-currency-input">
                Currency
              </label>
              <select
                id="group-currency-input"
                className="text-input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
