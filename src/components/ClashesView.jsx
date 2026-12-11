import React, { useState } from 'react';
import { Swords, Crown, ExternalLink } from 'lucide-react';
import {
  computePlayerAnalytics,
  computePlayerClash,
  computeCaptainClash,
  getAllPlaces,
} from '../utils/statsEngine';

export default function ClashesView({ matches, playersDB, onOpenMatch }) {
  const [mode, setMode] = useState('PLAYER'); // PLAYER | CAPTAIN
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [placeFilter, setPlaceFilter] = useState('ALL');

  const allPlayers = computePlayerAnalytics(matches, playersDB);
  const places = getAllPlaces(matches);

  const [playerA, setPlayerA] = useState(allPlayers[0]?.idKey || '');
  const [playerB, setPlayerB] = useState(allPlayers[3]?.idKey || allPlayers[1]?.idKey || '');

  const captains = allPlayers.filter((p) => p.captaincy.matches > 0);
  const [capA, setCapA] = useState(captains[0]?.idKey || allPlayers[0]?.idKey || '');
  const [capB, setCapB] = useState(captains[1]?.idKey || allPlayers[1]?.idKey || '');

  const playerObjA = allPlayers.find((p) => p.idKey === playerA);
  const playerObjB = allPlayers.find((p) => p.idKey === playerB);
  const capObjA = allPlayers.find((p) => p.idKey === capA);
  const capObjB = allPlayers.find((p) => p.idKey === capB);

  const playerClash =
    playerA && playerB
      ? computePlayerClash(matches, playerA, playerB, {
          format: formatFilter,
          place: placeFilter,
        })
      : null;

  const captainClash =
    capA && capB
      ? computeCaptainClash(matches, capA, capB, {
          format: formatFilter,
          place: placeFilter,
        })
      : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Player & Captaincy Clashes</h1>
          <p className="page-subtitle">
            Ball-by-ball Batsman vs Bowler matchups and Head-to-Head Captaincy rivalries.
          </p>
        </div>
        <div className="subtabs">
          <button
            className={`subtab ${mode === 'PLAYER' ? 'active' : ''}`}
            onClick={() => setMode('PLAYER')}
          >
            <Swords size={14} style={{ marginRight: 4 }} /> Player Clash
          </button>
          <button
            className={`subtab ${mode === 'CAPTAIN' ? 'active' : ''}`}
            onClick={() => setMode('CAPTAIN')}
          >
            <Crown size={14} style={{ marginRight: 4 }} /> Captaincy Clash
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '0.85rem' }}>
        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Format</label>
            <select
              className="select"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
            >
              <option value="ALL">Overall (All Formats)</option>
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
        </div>
      </div>

      {mode === 'PLAYER' ? (
        <>
          <div className="card">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Player A (Identity)</label>
                <select
                  className="select"
                  value={playerA}
                  onChange={(e) => setPlayerA(e.target.value)}
                >
                  {allPlayers.map((p) => (
                    <option key={p.idKey} value={p.idKey}>
                      {p.name} ({p.identity})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Player B (Identity)</label>
                <select
                  className="select"
                  value={playerB}
                  onChange={(e) => setPlayerB(e.target.value)}
                >
                  {allPlayers.map((p) => (
                    <option key={p.idKey} value={p.idKey}>
                      {p.name} ({p.identity})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {playerClash && playerObjA && playerObjB && (
            <div className="grid-2">
              {[
                {
                  title: `${playerObjA.name} (Bat) vs ${playerObjB.name} (Bowl)`,
                  data: playerClash.aBattingVsB,
                  accent: '#6ee7b7',
                },
                {
                  title: `${playerObjB.name} (Bat) vs ${playerObjA.name} (Bowl)`,
                  data: playerClash.bBattingVsA,
                  accent: '#fcd34d',
                },
              ].map((side) => (
                <div className="card" key={side.title}>
                  <div className="section-title" style={{ color: side.accent }}>
                    {side.title}
                  </div>
                  <div className="grid-3" style={{ marginBottom: '0.85rem' }}>
                    <div className="kpi-card">
                      <div className="kpi-label">Runs (Balls)</div>
                      <div className="kpi-value" style={{ fontSize: '1.3rem', color: side.accent }}>
                        {side.data.runs} ({side.data.balls})
                      </div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Dismissals / Avg</div>
                      <div className="kpi-value" style={{ fontSize: '1.3rem' }}>
                        {side.data.outs} / {side.data.avg}
                      </div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Strike Rate</div>
                      <div className="kpi-value" style={{ fontSize: '1.3rem' }}>
                        {side.data.sr}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.8rem' }}>
                    Dots: <strong>{side.data.dots}</strong> • 4s: <strong>{side.data.fours}</strong> • 6s:{' '}
                    <strong>{side.data.sixes}</strong> • By-Runs: <strong>{side.data.bRuns}</strong> • Wd/NB:{' '}
                    <strong>{side.data.wides}/{side.data.noballs}</strong>
                  </div>

                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <ExternalLink size={14} color="#60a5fa" /> Source Matches ({side.data.matches.length})
                  </div>
                  {side.data.matches.length === 0 ? (
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                      No ball-by-ball encounters recorded under current filters.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {side.data.matches.map((m) => (
                        <div
                          key={m.matchId}
                          className="card-subtle clickable-card"
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                          onClick={() => onOpenMatch(m.matchId)}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#93c5fd' }}>
                              {m.title}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                              {m.place} • {new Date(m.date).toLocaleDateString()}
                            </div>
                          </div>
                          <div className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                            {m.runs}({m.balls}) • {m.outs} out
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="card">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Captain A</label>
                <select
                  className="select"
                  value={capA}
                  onChange={(e) => setCapA(e.target.value)}
                >
                  {allPlayers.map((p) => (
                    <option key={p.idKey} value={p.idKey}>
                      {p.name} ({p.identity})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Captain B</label>
                <select
                  className="select"
                  value={capB}
                  onChange={(e) => setCapB(e.target.value)}
                >
                  {allPlayers.map((p) => (
                    <option key={p.idKey} value={p.idKey}>
                      {p.name} ({p.identity})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {captainClash && capObjA && capObjB && (
            <div className="card">
              <div className="section-title">
                <Crown size={18} color="#f59e0b" /> {capObjA.name} vs {capObjB.name} (Captaincy Clash)
              </div>
              <div className="grid-4" style={{ marginBottom: '1rem' }}>
                <div className="kpi-card">
                  <div className="kpi-label">Matches Faced</div>
                  <div className="kpi-value">{captainClash.totalMatches}</div>
                  <div className="kpi-sub">Ties/Draws: {captainClash.tiesOrDraws}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">{capObjA.name} Wins</div>
                  <div className="kpi-value" style={{ color: '#6ee7b7' }}>
                    {captainClash.winsA} <span style={{ fontSize: '0.9rem' }}>({captainClash.winPctA}%)</span>
                  </div>
                  <div className="kpi-sub">Tosses Won: {captainClash.tossA}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">{capObjB.name} Wins</div>
                  <div className="kpi-value" style={{ color: '#fcd34d' }}>
                    {captainClash.winsB} <span style={{ fontSize: '0.9rem' }}>({captainClash.winPctB}%)</span>
                  </div>
                  <div className="kpi-sub">Tosses Won: {captainClash.tossB}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Toss Edge</div>
                  <div className="kpi-value" style={{ fontSize: '1.25rem' }}>
                    {captainClash.tossA} - {captainClash.tossB}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <ExternalLink size={14} color="#60a5fa" /> Clash Match History ({captainClash.matches.length})
              </div>
              {captainClash.matches.length === 0 ? (
                <div style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>
                  No head-to-head captaincy matches found under current filters.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {captainClash.matches.map((m) => (
                    <div
                      key={m.matchId}
                      className="card-subtle clickable-card"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
                      onClick={() => onOpenMatch(m.matchId)}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: '#93c5fd' }}>{m.title}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {m.place} • {new Date(m.date).toLocaleDateString()} • Toss: {m.tossWinner}
                        </div>
                      </div>
                      <div style={{ fontWeight: 600, color: '#a7f3d0', fontSize: '0.84rem' }}>
                        {m.resultText}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
