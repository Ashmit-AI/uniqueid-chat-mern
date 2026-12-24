import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ShieldCheck, UserPlus, X } from 'lucide-react';

export default function ConnectModal({ isOpen, myUniqueId, onClose, onConnect }) {
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setTargetId('');
    setError('');
    setTimeout(() => inputRef.current?.focus(), 40);

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleChange(event) {
    const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 5);
    setTargetId(digitsOnly);
    if (error) setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (targetId.length !== 5) {
      setError('Please enter a complete 5-digit Unique ID.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onConnect(targetId);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not connect to that Unique ID.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <div className="modal-icon">
              <UserPlus size={18} />
            </div>
            <div>
              <h2 id="connect-modal-title">Connect via 5-Digit ID</h2>
              <p>Start chatting without sharing phone numbers</p>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label className="field">
            <div className="field-label-row">
              <span>Enter Person&apos;s Unique ID</span>
              <span className="digit-counter">{targetId.length} / 5 digits</span>
            </div>
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              pattern="\d{5}"
              maxLength={5}
              placeholder="e.g. 48291"
              className="unique-id-input"
              value={targetId}
              onChange={handleChange}
              aria-label="5-digit Unique ID"
            />
          </label>

          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}

          <div className="modal-privacy-note">
            <ShieldCheck size={16} />
            <span>
              Your own Unique ID is <strong>#{myUniqueId}</strong>. Share only this ID with
              people you want to talk to.
            </span>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={targetId.length !== 5 || submitting}
            >
              <span>{submitting ? 'Connecting...' : 'Connect & Chat'}</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
