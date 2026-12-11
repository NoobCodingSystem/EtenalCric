import React, { useState } from 'react';
import { Calendar, MapPin, PlusCircle, Trophy } from 'lucide-react';
import { computeMatchSummary } from '../utils/cricketEngine';
import { filterMatches, getAllPlaces } from '../utils/statsEngine';

export default function MatchesView({
  matches,
  tournaments,
  onSelectMatch,
  onNewMatch,
  isAdmin,
}) {
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [placeFilter, setPlaceFilter] = useState('ALL');
  const [tourFilter, setTourFilter] = useState('ALL');

  const places = getAllPlaces(matches);
  const filtered = filterMatches(matches, {
    format: formatFilter,
    place: placeFilter,
    tournamentId: tourFilter,
  }).sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Matches & Scorecards</h1>
          <p className="page-subtitle">
            Browse live and archived gully cricket matches with full ball-by-ball history.
          </p>
        </div>
        <button className="btn btn-primary" onClick={onNewMatch}>
          <PlusCircle size={16} /> {isAdmin ? 'Create Match' : 'New Match (Admin)'}
        </button>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '0.85rem' }}>
        <div className="grid-3">
          <div className="form-group">
            <label className="form-label">Format</label>
            <select
              className="select"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
            >
              <option value="ALL">All Formats</option>
              <option value="LIMITED_OVER">Limited Over</option>
              <option value="TEST">Test Match</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Place / Ground</label>
            <select
              className="select"
              value={placeFilter}
              onChange={(e) => setPlaceFilter(e.target.value)}
            >
              <option value="ALL">All Places</option>
              {places.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Tournament</label>
            <select
              className="select"
              value={tourFilter}
              onChange={(e) => setTourFilter(e.target.value)}
            >
              <option value="ALL">All Matches</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <p style={{ color: 'var(--text-muted)' }}>No matches match your filter criteria.</p>
        </div>
      ) : (
        <div className="grid-2">
          {filtered.map((match) => {
            const summary = computeMatchSummary(match);
            const tour = tournaments.find((t) => t.id === match.tournamentId);
            return (
              <div
                key={match.id}
                className="card clickable-card"
                onClick={() => onSelectMatch(match.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <span className={`badge ${match.status === 'LIVE' ? 'badge-emerald' : 'badge-blue'}`}>
                      {match.status === 'LIVE' ? '● LIVE' : 'RESULT'}
                    </span>
                    <span className="badge badge-gold">
                      {match.format === 'TEST' ? 'TEST' : `${match.rules?.overs} OV`}
                    </span>
                  </div>
                  {tour && (
                    <span style={{ fontSize: '0.74rem', color: '#fcd34d', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Trophy size={12} /> {tour.name} {match.tournamentStage ? `(${match.tournamentStage})` : ''}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.65rem' }}>
                  {summary.computedInnings.map((ci, idx) => (
                    <div
                      key={ci.innings.id}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                        {ci.battingTeam.name}{' '}
                        {match.format === 'TEST' && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                            (Inn {idx + 1})
                          </span>
                        )}
                      </span>
                      <span className="mono" style={{ fontWeight: 700, color: '#6ee7b7' }}>
                        {ci.state.totalRuns}/{ci.state.wickets}{' '}
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          ({ci.state.oversDisplay})
                        </span>
                      </span>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: summary.result ? '#a7f3d0' : '#fde68a', marginBottom: '0.55rem' }}>
                  {summary.result?.marginText || 'Match in progress — Click to open'}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: '0.5rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <MapPin size={12} /> {match.place}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Calendar size={12} /> {new Date(match.dateTime).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
