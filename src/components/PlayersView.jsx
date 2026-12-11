import React, { useState } from 'react';
import {
  Search,
  UserPlus,
  ArrowLeft,
  TrendingUp,
  Award,
  Crown,
  ExternalLink,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  computePlayerAnalytics,
  getAllPlaces,
  normalizeIdentity,
} from '../utils/statsEngine';

export default function PlayersView({
  matches,
  playersDB,
  tournaments,
  isAdmin,
  selectedPlayerKey,
  onSelectPlayerKey,
  onAddPlayerToDB,
  onOpenMatch,
}) {
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [placeFilter, setPlaceFilter] = useState('ALL');
  const [tourFilter, setTourFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [listMode, setListMode] = useState('BATTING'); // BATTING | BOWLING | CAPTAINCY
  const [newPlayer, setNewPlayer] = useState({ name: '', identity: '', role: 'All-Rounder' });
  const [showAddForm, setShowAddForm] = useState(false);

  const places = getAllPlaces(matches);
  const analytics = computePlayerAnalytics(matches, playersDB, {
    format: formatFilter,
    place: placeFilter,
    tournamentId: tourFilter,
  });

  const filteredPlayers = analytics.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.identity.toLowerCase().includes(search.toLowerCase())
  );

  const activePlayer = selectedPlayerKey
    ? analytics.find((p) => p.idKey === normalizeIdentity(selectedPlayerKey))
    : null;

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!newPlayer.name.trim() || !newPlayer.identity.trim()) {
      alert('Both Name and Unique Identity are required to add to the Player Database.');
      return;
    }
    const ok = onAddPlayerToDB({
      name: newPlayer.name.trim(),
      identity: newPlayer.identity.trim(),
      role: newPlayer.role,
    });
    if (ok) {
      setNewPlayer({ name: '', identity: '', role: 'All-Rounder' });
      setShowAddForm(false);
    }
  };

  const renderFilterBar = () => (
    <div className="card" style={{ padding: '0.85rem' }}>
      <div className="grid-3">
        <div className="form-group">
          <label className="form-label">Match Format</label>
          <select
            className="select"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
          >
            <option value="ALL">Overall (All Formats)</option>
            <option value="LIMITED_OVER">Limited Over Only</option>
            <option value="TEST">Test Match Only</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Place-wise Filter</label>
          <select
            className="select"
            value={placeFilter}
            onChange={(e) => setPlaceFilter(e.target.value)}
          >
            <option value="ALL">All Places</option>
            {places.map((pl) => (
              <option key={pl} value={pl}>{pl}</option>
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
  );

  // DETAIL PROFILE VIEW
  if (activePlayer) {
    const bat = activePlayer.batting;
    const bowl = activePlayer.bowling;
    const cap = activePlayer.captaincy;

    const inningsChartData = bat.inningsLog.map((item, idx) => ({
      name: `Inn ${idx + 1}`,
      runs: item.runs,
      sr: item.sr,
      match: item.matchTitle,
    }));

    const bowlPhaseChartData = bowl.overPhaseSplits.map((s) => ({
      name: s.phase.replace(' Over', ''),
      economy: s.economy,
      wickets: s.wickets,
      runs: s.runs,
    }));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button className="btn btn-sm" onClick={() => onSelectPlayerKey(null)}>
            <ArrowLeft size={15} /> Back to Players Database
          </button>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span className="badge badge-emerald">{activePlayer.identity}</span>
            <span className="badge badge-blue">{activePlayer.totalMatches} Matches</span>
          </div>
        </div>

        <div className="score-hero">
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{activePlayer.name}</h1>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Unique Identity: <span className="mono" style={{ color: '#6ee7b7' }}>{activePlayer.identity}</span> • Filter:{' '}
            <strong>{formatFilter === 'ALL' ? 'Overall' : formatFilter}</strong> •{' '}
            <strong>{placeFilter === 'ALL' ? 'All Places' : placeFilter}</strong>
          </div>
        </div>

        {renderFilterBar()}

        {/* Batting Career Card */}
        <div className="card">
          <div className="section-title">
            <TrendingUp size={18} color="#10b981" /> Batting Statistics
          </div>
          <div className="grid-4" style={{ marginBottom: '0.8rem' }}>
            <div className="kpi-card">
              <div className="kpi-label">Runs / Balls</div>
              <div className="kpi-value" style={{ color: '#6ee7b7' }}>
                {bat.runs} <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>({bat.balls}b)</span>
              </div>
              <div className="kpi-sub">Innings: {bat.innings} • Not Out: {bat.notOuts}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Average / Strike Rate</div>
              <div className="kpi-value">
                {bat.averageDisplay} <span style={{ fontSize: '0.95rem', color: '#fcd34d' }}>@{bat.strikeRate}</span>
              </div>
              <div className="kpi-sub">Wickets Fallen: {bat.wicketsFallen}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">30+ / 50s / 100s</div>
              <div className="kpi-value">
                {bat.thirtyPlus} / {bat.fifties} / {bat.hundreds}
              </div>
              <div className="kpi-sub">Highest Score: {bat.highestDisplay}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Boundaries & B-Runs</div>
              <div className="kpi-value">
                {bat.fours}×4 • {bat.sixes}×6
              </div>
              <div className="kpi-sub">Gully By-Runs (B1–B3): {bat.bRuns}</div>
            </div>
          </div>

          {/* Dynamic Batting Splits */}
          <div className="grid-3">
            <div className="card-subtle">
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: '0.5rem', color: '#6ee7b7' }}>
                By Batting Position
              </div>
              {bat.positionSplits.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>No innings data</div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Pos</th>
                        <th className="num">R (B)</th>
                        <th className="num">Avg</th>
                        <th className="num">SR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bat.positionSplits.map((ps) => (
                        <tr key={ps.position}>
                          <td>{ps.position}</td>
                          <td className="num">{ps.runs} ({ps.balls})</td>
                          <td className="num">{ps.avg}</td>
                          <td className="num">{ps.sr}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card-subtle">
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: '0.5rem', color: '#fcd34d' }}>
                Ball Phase (First 10 vs After 10)
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Phase</th>
                      <th className="num">R (B)</th>
                      <th className="num">Avg</th>
                      <th className="num">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bat.ballPhaseSplits.map((bp) => (
                      <tr key={bp.label}>
                        <td>{bp.label}</td>
                        <td className="num">{bp.runs} ({bp.balls})</td>
                        <td className="num">{bp.avg}</td>
                        <td className="num">{bp.sr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card-subtle">
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: '0.5rem', color: '#93c5fd' }}>
                Match Over Phase (Start vs End)
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Phase</th>
                      <th className="num">R (B)</th>
                      <th className="num">Avg</th>
                      <th className="num">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bat.overPhaseSplits.map((op) => (
                      <tr key={op.label}>
                        <td>{op.label}</td>
                        <td className="num">{op.runs} ({op.balls})</td>
                        <td className="num">{op.avg}</td>
                        <td className="num">{op.sr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Bowling Career Card */}
        <div className="card">
          <div className="section-title">
            <Award size={18} color="#a855f7" /> Bowling Statistics & Over-Phase Splits
          </div>
          <div className="grid-4" style={{ marginBottom: '0.85rem' }}>
            <div className="kpi-card">
              <div className="kpi-label">Wickets / Overs</div>
              <div className="kpi-value" style={{ color: '#d8b4fe' }}>
                {bowl.wickets} <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>({bowl.oversDisplay} Ov)</span>
              </div>
              <div className="kpi-sub">Runs Given: {bowl.runsGiven} • Maidens: {bowl.maidens}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Bowl Avg / SR / Econ</div>
              <div className="kpi-value" style={{ fontSize: '1.25rem' }}>
                {bowl.average} / {bowl.strikeRate} / {bowl.economy}
              </div>
              <div className="kpi-sub">Best Figures: {bowl.bestDisplay}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Hauls (3W / 5W)</div>
              <div className="kpi-value">
                {bowl.threeWktHauls} / {bowl.fiveWktHauls}
              </div>
              <div className="kpi-sub">Bowling Innings: {bowl.innings}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Captaincy Record</div>
              <div className="kpi-value" style={{ fontSize: '1.25rem', color: '#fcd34d' }}>
                {cap.wins}W-{cap.losses}L ({cap.winPct}%)
              </div>
              <div className="kpi-sub">
                Captained: {cap.matches} • Toss Win: {cap.tossWinPct}%
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Bowling Phase</th>
                  <th className="num">Overs</th>
                  <th className="num">Runs</th>
                  <th className="num">Wickets</th>
                  <th className="num">Economy</th>
                  <th className="num">Bowl SR</th>
                </tr>
              </thead>
              <tbody>
                {bowl.overPhaseSplits.map((sp) => (
                  <tr key={sp.phase}>
                    <td style={{ fontWeight: 600 }}>{sp.phase}</td>
                    <td className="num">{sp.oversDisplay}</td>
                    <td className="num">{sp.runs}</td>
                    <td className="num" style={{ color: '#6ee7b7', fontWeight: 700 }}>{sp.wickets}</td>
                    <td className="num">{sp.economy}</td>
                    <td className="num">{sp.sr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Charts */}
        {(inningsChartData.length > 0 || bowl.legalBalls > 0) && (
          <div className="grid-2">
            <div className="card">
              <div className="section-title">
                <BarChart3 size={18} color="#10b981" /> Runs Scored per Innings
              </div>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={inningsChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip
                      contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
                    />
                    <Bar dataKey="runs" name="Runs" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div className="section-title">
                <BarChart3 size={18} color="#a855f7" /> Bowling Economy by Over Phase
              </div>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={bowlPhaseChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip
                      contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
                    />
                    <Bar dataKey="economy" name="Economy" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Source Match Links (Section 4k) */}
        <div className="card">
          <div className="section-title">
            <ExternalLink size={18} color="#60a5fa" /> Source Matches ({activePlayer.sourceMatches.length})
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
            Click any match below to open the full scorecard and ball-by-ball log from which these stats were calculated.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {activePlayer.sourceMatches.map((sm) => (
              <div
                key={sm.matchId}
                className="card-subtle clickable-card"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
                onClick={() => onOpenMatch(sm.matchId)}
              >
                <div>
                  <div style={{ fontWeight: 700, color: '#93c5fd' }}>{sm.title}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {sm.place} • {new Date(sm.date).toLocaleDateString()} • {sm.format}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#a7f3d0' }}>
                    {sm.resultText}
                  </div>
                  <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {sm.scores.join(' | ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // PLAYER DATABASE LIST VIEW
  const chartTopPlayers = [...filteredPlayers]
    .sort((a, b) => b.batting.runs - a.batting.runs)
    .slice(0, 8)
    .map((p) => ({
      name: p.name.split(' ')[0],
      runs: p.batting.runs,
      wickets: p.bowling.wickets,
    }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Player Stats Database</h1>
          <p className="page-subtitle">
            Only players with unique identities appear here. Guest players without identities are excluded.
          </p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setShowAddForm(!showAddForm)}>
            <UserPlus size={16} /> Register Player
          </button>
        )}
      </div>

      {showAddForm && isAdmin && (
        <form className="card" onSubmit={handleAddSubmit}>
          <div className="section-title">Register New Player Identity</div>
          <div className="grid-3">
            <input
              type="text"
              className="input"
              placeholder="Player Full Name"
              value={newPlayer.name}
              onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
              required
            />
            <input
              type="text"
              className="input"
              placeholder="Unique Identity (e.g. @amit_99)"
              value={newPlayer.identity}
              onChange={(e) => setNewPlayer({ ...newPlayer, identity: e.target.value })}
              required
            />
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select
                className="select"
                value={newPlayer.role}
                onChange={(e) => setNewPlayer({ ...newPlayer, role: e.target.value })}
              >
                <option value="All-Rounder">All-Rounder</option>
                <option value="Batsman">Batsman</option>
                <option value="Bowler">Bowler</option>
                <option value="Wicketkeeper">Wicketkeeper</option>
              </select>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </div>
        </form>
      )}

      {renderFilterBar()}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="subtabs">
          <button
            className={`subtab ${listMode === 'BATTING' ? 'active' : ''}`}
            onClick={() => setListMode('BATTING')}
          >
            Batting Stats
          </button>
          <button
            className={`subtab ${listMode === 'BOWLING' ? 'active' : ''}`}
            onClick={() => setListMode('BOWLING')}
          >
            Bowling Stats
          </button>
          <button
            className={`subtab ${listMode === 'CAPTAINCY' ? 'active' : ''}`}
            onClick={() => setListMode('CAPTAINCY')}
          >
            <Crown size={13} style={{ marginRight: 4 }} /> Captaincy Records
          </button>
        </div>

        <div style={{ position: 'relative', minWidth: 240 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--text-dim)' }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: '2rem' }}
            placeholder="Search name or identity..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Leaderboard Chart */}
      {chartTopPlayers.length > 0 && (
        <div className="card">
          <div className="section-title">
            <BarChart3 size={18} color="#10b981" /> Top Performers Comparison
          </div>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={chartTopPlayers}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
                />
                <Bar dataKey="runs" name="Runs" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="wickets" name="Wickets" fill="#f59e0b" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Stats Table */}
      <div className="card">
        <div className="table-wrap">
          {listMode === 'BATTING' && (
            <table>
              <thead>
                <tr>
                  <th>Player (Click for Charts & Splits)</th>
                  <th>Identity</th>
                  <th className="num">Mat</th>
                  <th className="num">Inn</th>
                  <th className="num">Runs</th>
                  <th className="num">Balls</th>
                  <th className="num">Avg</th>
                  <th className="num">SR</th>
                  <th className="num">30+</th>
                  <th className="num">50s</th>
                  <th className="num">100s</th>
                  <th className="num">HS</th>
                  <th className="num">Outs</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlayers
                  .slice()
                  .sort((a, b) => b.batting.runs - a.batting.runs)
                  .map((p) => (
                    <tr
                      key={p.idKey}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectPlayerKey(p.idKey)}
                    >
                      <td style={{ fontWeight: 700, color: '#6ee7b7' }}>{p.name}</td>
                      <td><span className="badge badge-muted">{p.identity}</span></td>
                      <td className="num">{p.batting.matches}</td>
                      <td className="num">{p.batting.innings}</td>
                      <td className="num" style={{ fontWeight: 700 }}>{p.batting.runs}</td>
                      <td className="num">{p.batting.balls}</td>
                      <td className="num">{p.batting.averageDisplay}</td>
                      <td className="num">{p.batting.strikeRate}</td>
                      <td className="num">{p.batting.thirtyPlus}</td>
                      <td className="num">{p.batting.fifties}</td>
                      <td className="num">{p.batting.hundreds}</td>
                      <td className="num">{p.batting.highestDisplay}</td>
                      <td className="num">{p.batting.wicketsFallen}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {listMode === 'BOWLING' && (
            <table>
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Identity</th>
                  <th className="num">Mat</th>
                  <th className="num">Overs</th>
                  <th className="num">Runs</th>
                  <th className="num">Wkts</th>
                  <th className="num">Avg</th>
                  <th className="num">SR</th>
                  <th className="num">Econ</th>
                  <th className="num">Mdn</th>
                  <th className="num">3W</th>
                  <th className="num">5W</th>
                  <th className="num">Best</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlayers
                  .slice()
                  .sort((a, b) => b.bowling.wickets - a.bowling.wickets || a.bowling.runsGiven - b.bowling.runsGiven)
                  .map((p) => (
                    <tr
                      key={p.idKey}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectPlayerKey(p.idKey)}
                    >
                      <td style={{ fontWeight: 700, color: '#d8b4fe' }}>{p.name}</td>
                      <td><span className="badge badge-muted">{p.identity}</span></td>
                      <td className="num">{p.bowling.matches}</td>
                      <td className="num">{p.bowling.oversDisplay}</td>
                      <td className="num">{p.bowling.runsGiven}</td>
                      <td className="num" style={{ fontWeight: 700 }}>{p.bowling.wickets}</td>
                      <td className="num">{p.bowling.average}</td>
                      <td className="num">{p.bowling.strikeRate}</td>
                      <td className="num">{p.bowling.economy}</td>
                      <td className="num">{p.bowling.maidens}</td>
                      <td className="num">{p.bowling.threeWktHauls}</td>
                      <td className="num">{p.bowling.fiveWktHauls}</td>
                      <td className="num">{p.bowling.bestDisplay}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {listMode === 'CAPTAINCY' && (
            <table>
              <thead>
                <tr>
                  <th>Captain</th>
                  <th>Identity</th>
                  <th className="num">Matches</th>
                  <th className="num">Won</th>
                  <th className="num">Lost</th>
                  <th className="num">Tie/Draw</th>
                  <th className="num">Win %</th>
                  <th className="num">Toss Won</th>
                  <th className="num">Toss Win %</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlayers
                  .filter((p) => p.captaincy.matches > 0)
                  .sort((a, b) => b.captaincy.wins - a.captaincy.wins)
                  .map((p) => (
                    <tr
                      key={p.idKey}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectPlayerKey(p.idKey)}
                    >
                      <td style={{ fontWeight: 700, color: '#fcd34d' }}>{p.name}</td>
                      <td><span className="badge badge-muted">{p.identity}</span></td>
                      <td className="num">{p.captaincy.matches}</td>
                      <td className="num">{p.captaincy.wins}</td>
                      <td className="num">{p.captaincy.losses}</td>
                      <td className="num">{p.captaincy.tiesOrDraws}</td>
                      <td className="num" style={{ fontWeight: 700 }}>{p.captaincy.winPct}%</td>
                      <td className="num">{p.captaincy.tossWins}</td>
                      <td className="num">{p.captaincy.tossWinPct}%</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
