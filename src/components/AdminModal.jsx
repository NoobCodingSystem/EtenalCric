import React, { useState } from 'react';
import { Lock, Unlock, Download, Upload, RotateCcw, Trash2, KeyRound, X } from 'lucide-react';
import {
  verifyAdminPassword,
  setCustomAdminPassword,
  resetToSeedDatabase,
  clearDatabase,
} from '../utils/storage';

export default function AdminModal({
  isOpen,
  onClose,
  isAdmin,
  onUnlock,
  onLock,
  db,
  onReplaceDb,
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState('');

  if (!isOpen) return null;

  const handleUnlockSubmit = (e) => {
    e.preventDefault();
    if (verifyAdminPassword(password)) {
      setError('');
      setPassword('');
      onUnlock();
      onClose();
    } else {
      setError('Incorrect admin password. Please try again.');
    }
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    try {
      setCustomAdminPassword(newPass);
      setNewPass('');
      setPassMsg('Admin password updated successfully.');
    } catch (err) {
      setPassMsg(err.message);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gully-cricket-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed.matches) || !Array.isArray(parsed.playersDB)) {
          alert('Invalid backup file format.');
          return;
        }
        onReplaceDb({
          matches: parsed.matches,
          playersDB: parsed.playersDB,
          tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
          version: 1,
        });
        alert('Database imported successfully!');
      } catch {
        alert('Failed to parse JSON backup.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isAdmin ? <Unlock size={20} color="#10b981" /> : <Lock size={20} color="#f59e0b" />}
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
              {isAdmin ? 'Admin Controls & Database' : 'Unlock Admin Mode'}
            </h3>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {!isAdmin ? (
          <form onSubmit={handleUnlockSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div className="alert-info">
              Anyone can view matches, scorecards, player stats, and tournaments. Enter the Admin Password to create matches, score live, or modify the database.
            </div>
            <div className="form-group">
              <label className="form-label">Admin Password</label>
              <input
                type="password"
                className="input"
                placeholder="Enter password (default: gully123)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
            </div>
            {error && <div className="alert-warn">{error}</div>}
            <button type="submit" className="btn btn-primary">
              <Unlock size={16} /> Unlock Admin Access
            </button>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700, color: '#6ee7b7' }}>Admin Mode Active</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  You can create matches, score live, and modify records.
                </div>
              </div>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onLock();
                  onClose();
                }}
              >
                <Lock size={14} /> Lock
              </button>
            </div>

            <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <KeyRound size={14} /> Change Admin Password
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="password"
                  className="input"
                  placeholder="New password (min 4 chars)"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  Save
                </button>
              </div>
              {passMsg && <div style={{ fontSize: '0.8rem', color: '#6ee7b7' }}>{passMsg}</div>}
            </form>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.9rem' }}>
              <div className="form-label" style={{ marginBottom: '0.5rem' }}>
                Database Backup & Maintenance
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <button className="btn btn-sm" onClick={handleExport}>
                  <Download size={14} /> Export JSON
                </button>
                <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> Import JSON
                  <input type="file" accept=".json" hidden onChange={handleImport} />
                </label>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    if (window.confirm('Reset database to default sample gully matches & players?')) {
                      onReplaceDb(resetToSeedDatabase());
                    }
                  }}
                >
                  <RotateCcw size={14} /> Reset Sample Data
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    if (window.confirm('WARNING: Permanently clear ALL matches, players, and tournaments?')) {
                      onReplaceDb(clearDatabase());
                    }
                  }}
                >
                  <Trash2 size={14} /> Clear All
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
