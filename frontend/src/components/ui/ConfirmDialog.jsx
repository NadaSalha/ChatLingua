import { useState, useEffect } from 'react';
import Modal from './Modal';
import Button from './Button';

// Confirmation dialog with one or more actions plus Cancel. Each action's
// onConfirm may be async: the dialog shows a loading state, closes when it
// succeeds, and stays open with the error message when it fails.
export default function ConfirmDialog({ isOpen, title, message, actions = [], onClose }) {
  const [busyLabel, setBusyLabel] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setBusyLabel(null);
      setError('');
    }
  }, [isOpen]);

  const run = async (action) => {
    setBusyLabel(action.label);
    setError('');
    try {
      await action.onConfirm();
      onClose();
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusyLabel(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={busyLabel ? () => {} : onClose} title={title} size="sm">
      <p className="text-body text-ink-70 mb-5">{message}</p>

      {error && (
        <div className="mb-4 p-3 rounded-sm bg-redline/10 border border-redline/20 text-redline text-caption">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {actions.map((action) => (
          <Button
            key={action.label}
            variant={action.variant || 'secondary'}
            className="w-full"
            loading={busyLabel === action.label}
            disabled={Boolean(busyLabel)}
            onClick={() => run(action)}
          >
            {action.label}
          </Button>
        ))}
        <Button variant="ghost" className="w-full" disabled={Boolean(busyLabel)} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Modal>
  );
}
