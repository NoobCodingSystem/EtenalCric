import React, { useState } from 'react';
import { Trophy, Plus, ArrowLeft, Play, Trash2, Users } from 'lucide-react';
import { computeMatchSummary } from '../utils/cricketEngine';
import { computeTournamentStandings } from '../utils/statsEngine';

export default function TournamentsView({
  tournaments,
  matches,
  isAdmin,
  onCreateTournament,
  onDeleteTournament,
  onStartTournamentMatch,
  onOpenMatch,
  onOpenPlayer,
}) {
  const [selectedTourId, setSelectedTourId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState('');
  const [format, setFormat] = useState('LIMITED_OVER');
  const [groupMode, setGroupMode] = useState('GROUPS'); // SINGLE | GROUPS
  const [groups, setGroups] = useState([
    { name: 'Group A', teamsText: 'Team Alpha, Team Strikers, Box Kings' },
    { name: 'Group B', teamsText: 'Turf Titans, Night Watchers, Gully XI' },
  ]);
  const [singleTeamsText, setSingleTeamsText] = useState(
    'Sector 14 Strikers, Box Turf Titans, Gully Kings, Night Watchers'
  );

  const activeTour = tournaments.find((t) => t.id === selectedTourId);

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedGroups =
      groupMode === 'SINGLE'
        ? [
            {
              name: 'League Table',
              teams: singleTeamsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            },
          ]
        : groups
            .map((g) => ({
              name: g.name.trim() || 'Group',
              teams: g.teamsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            }))
            .filter((g) => g.teams.length > 0);

    if (parsedGroups.length === 0 || parsedGroups.every((g) => g.teams.length < 2)) {
      alert('Please enter at least 2 teams.');
      return;
    }

    const newTour = {
      id: `tour-${Date.now()}`,
      name: name.trim(),
      format,
      createdAt: new Date().toISOString(),
      groups: parsedGroups,
    };
    onCreateTournament(newTour);
    setName('');
    setShowCreate(false);
    setSelectedTourId(newTour.id);
  };

  if (activeTour) {
    const standings = computeTournamentStandings(activeTour, matches);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button className="btn btn-sm" onClick={() => setSelectedTourId(null)}>
            <ArrowLeft size={15} /> All Tournaments
          </button>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {isAdmin && (
              <>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => onStartTournamentMatch(activeTour)}
                >
                  <Play size={14} /> Start Match in Tournament
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    if (window.confirm('Delete this tournament? (Matches will remain as friendly matches)')) {
                      onDeleteTournament(activeTour.id);
                      setSelectedTourId(null);
                    }
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="score-hero">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Trophy size={26} color="#f59e0b" />
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{activeTour.name}</h1>
            <span className="badge badge-gold">
              {activeTour.format === 'TEST' ? 'TEST TOURNAMENT' : 'LIMITED OVER'}
            </span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: '0.35rem' }}>
            {activeTour.groups.length} Group(s) • {standings.matches.length} Match(es) Played/Live • Unrestricted League & Playoff Matches
          </p>
        </div>

        {/* Points Tables by Group */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {standings.standingsByGroup.map((grp) => (
            <div className="card" key={grp.groupName}>
              <div className="section-title">
                <Users size={17} color="#10b981" /> {grp.groupName} — Points Table
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Team</th>
                      <th className="num">P</th>
                      <th className="num">W</th>
                      <th className="num">L</th>
                      <th className="num">T/D</th>
                      <th className="num">Pts</th>
                      <th className="num">NRR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grp.rows.map((r, i) => (
                      <tr key={r.teamName}>
                        <td className="mono">{i + 1}</td>
                        <td style={{ fontWeight: 700 }}>{r.teamName}</td>
                        <td className="num">{r.played}</td>
                        <td className="num" style={{ color: '#6ee7b7' }}>{r.won}</td>
                        <td className="num" style={{ color: '#fca5a5' }}>{r.lost}</td>
                        <td className="num">{r.tiedOrDrawn}</td>
                        <td className="num" style={{ fontWeight: 800, color: '#fcd34d' }}>{r.points}</td>
                        <td className="num">{r.nrr > 0 ? `+${r.nrr}` : r.nrr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>

        {/* Tournament Leaders */}
        <div className="grid-2">
          <div className="card">
            <div className="section-title" style={{ color: '#fcd34d' }}>Top Run Scorers</div>
            {standings.topScorers.length === 0 ? (
              <div style={{ color: 'var(--text-dim)', fontSize: '0.84rem' }}>No batting records yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {standings.topScorers.map((p, i) => (
                  <div
                    key={p.idKey}
                    className="card-subtle clickable-card"
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    onClick={() => onOpenPlayer(p.idKey)}
                  >
                    <span>
                      <strong className="mono" style={{ color: '#fcd34d', marginRight: 6 }}>#{i + 1}</strong>
                      <strong>{p.name}</strong>
                    </span>
                    <span className="mono" style={{ fontWeight: 700, color: '#6ee7b7' }}>
                      {p.batting.runs} runs ({p.batting.balls}b)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="section-title" style={{ color: '#d8b4fe' }}>Top Wicket Takers</div>
            {standings.topWicketTakers.length === 0 ? (
              <div style={{ color: 'var(--text-dim)', fontSize: '0.84rem' }}>No bowling wickets yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {standings.topWicketTakers.map((p, i) => (
                  <div
                    key={p.idKey}
                    className="card-subtle clickable-card"
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    onClick={() => onOpenPlayer(p.idKey)}
                  >
                    <span>
                      <strong className="mono" style={{ color: '#d8b4fe', marginRight: 6 }}>#{i + 1}</strong>
                      <strong>{p.name}</strong>
                    </span>
                    <span className="mono" style={{ fontWeight: 700, color: '#d8b4fe' }}>
                      {p.bowling.wickets} wkts ({p.bowling.oversDisplay} ov)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Tournament Matches */}
        <div className="card">
          <div className="section-title">Tournament Fixtures & Playoffs</div>
          {standings.matches.length === 0 ? (
            <div style={{ color: 'var(--text-dim)', fontSize: '0.86rem' }}>
              No matches played in this tournament yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {standings.matches.map((m) => {
                const sum = computeMatchSummary(m);
                return (
                  <div
                    key={m.id}
                    className="card-subtle clickable-card"
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
                    onClick={() => onOpenMatch(m.id)}
                  >
                    <div>
                      <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.2rem' }}>
                        <span className="badge badge-gold">{m.tournamentStage || 'Group Stage'}</span>
                        {m.tournamentGroup && <span className="badge badge-muted">{m.tournamentGroup}</span>}
                      </div>
                      <div style={{ fontWeight: 700 }}>{m.teamA.name} vs {m.teamB.name}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {m.place} • {new Date(m.dateTime).toLocaleDateString()}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, color: '#a7f3d0', fontSize: '0.85rem' }}>
                        {sum.result?.marginText || 'Live / In Progress'}
                      </div>
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {sum.computedInnings
                          .map((ci) => `${ci.battingTeam.name} ${ci.state.totalRuns}/${ci.state.wickets}`)
                          .join(' | ')}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Tournaments & Leagues</h1>
          <p className="page-subtitle">
            Create single-group or multi-group tournaments with automatic NRR standings and playoffs.
          </p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)}>
            <Plus size={16} /> New Tournament
          </button>
        )}
      </div>

      {showCreate && isAdmin && (
        <form className="card" onSubmit={handleCreateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div className="section-title">Create New Tournament</div>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Tournament Name</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Monsoon Box Cup 2026"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Format</label>
              <select
                className="select"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                <option value="LIMITED_OVER">Limited Over</option>
                <option value="TEST">Test Match</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Group Structure</label>
              <select
                className="select"
                value={groupMode}
                onChange={(e) => setGroupMode(e.target.value)}
              >
                <option value="GROUPS">Multiple Groups (Group A, Group B...)</option>
                <option value="SINGLE">Single Combined Group</option>
              </select>
            </div>
          </div>

          {groupMode === 'SINGLE' ? (
            <div className="form-group">
              <label className="form-label">Teams (comma-separated)</label>
              <input
                type="text"
                className="input"
                value={singleTeamsText}
                onChange={(e) => setSingleTeamsText(e.target.value)}
              />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {groups.map((g, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '180px 1fr auto', gap: '0.5rem' }}>
                  <input
                    type="text"
                    className="input"
                    value={g.name}
                    onChange={(e) => {
                      const next = [...groups];
                      next[idx].name = e.target.value;
                      setGroups(next);
                    }}
                    placeholder="Group Name"
                  />
                  <input
                    type="text"
                    className="input"
                    value={g.teamsText}
                    onChange={(e) => {
                      const next = [...groups];
                      next[idx].teamsText = e.target.value;
                      setGroups(next);
                    }}
                    placeholder="Comma-separated team names"
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setGroups(groups.filter((_, i) => i !== idx))}
                    disabled={groups.length <= 1}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    setGroups([
                      ...groups,
                      { name: `Group ${String.fromCharCode(65 + groups.length)}`, teamsText: '' },
                    ])
                  }
                >
                  <Plus size={14} /> Add Another Group
                </button>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button type="button" className="btn" onClick={() => setShowCreate(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Tournament</button>
          </div>
        </form>
      )}

      <div className="grid-2">
        {tournaments.map((t) => {
          const tMatches = matches.filter((m) => m.tournamentId === t.id);
          const totalTeams = (t.groups || []).reduce((a, g) => a + (g.teams?.length || 0), 0);
          return (
            <div
              key={t.id}
              className="card clickable-card"
              onClick={() => setSelectedTourId(t.id)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span className="badge badge-gold">
                  {t.format === 'TEST' ? 'TEST' : 'LIMITED OVER'}
                </span>
                <span className="badge badge-muted">{t.groups.length} Group(s)</span>
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.35rem' }}>{t.name}</h3>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {totalTeams} Teams • {tMatches.length} Match(es) Logged
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.65rem' }}>
                {t.groups.map((g) => (
                  <span key={g.name} className="badge badge-emerald">
                    {g.name}: {g.teams.length} teams
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
