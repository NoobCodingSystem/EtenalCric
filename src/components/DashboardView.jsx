import React from 'react';
import {
  PlayCircle,
  Trophy,
  Users,
  Activity,
  PlusCircle,
  Swords,
  Lock,
  Unlock,
} from 'lucide-react';
import { computeMatchSummary } from '../utils/cricketEngine';
import { computePlayerAnalytics } from '../utils/statsEngine';

export default function DashboardView({
  matches,
  playersDB,
  tournaments,
  isAdmin,
  onOpenAdmin,
  onNavigate,
  onOpenMatch,
  onOpenPlayer,
}) {
  const liveMatches = matches.filter((m) => m.status === 'LIVE');
  const recentMatches = [...matches]
    .sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime))
    .slice(0, 4);

  const playerStats = computePlayerAnalytics(matches, playersDB);
  const topBatsmen = [...playerStats]
    .filter((p) => p.batting.runs > 0)
    .sort((a, b) => b.batting.runs - a.batting.runs)
    .slice(0, 5);
  const topBowlers = [...playerStats]
    .filter((p) => p.bowling.wickets > 0)
    .sort((a, b) => b.bowling.wickets - a.bowling.wickets || a.bowling.runsGiven - b.bowling.runsGiven)
    .slice(0, 5);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <div className="score-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span className="badge badge-emerald" style={{ marginBottom: '0.45rem' }}>
              GULLY CRICKET EDITION
            </span>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
              GullyCrick Pro — Live Scorer & Analytics
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', maxWidth: 680, marginTop: '0.25rem' }}>
              Score Limited Over & Test gully matches with custom rules (B1/B2/B3, ODOH, Body Out, Last Man Batting), track player career splits, head-to-head clashes, and multi-group tournaments.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => onNavigate('CREATE')}>
              <PlusCircle size={17} /> New Match
            </button>
            <button
              className={`btn ${isAdmin ? '' : 'btn-gold'}`}
              onClick={onOpenAdmin}
            >
              {isAdmin ? <Unlock size={16} /> : <Lock size={16} />}
              {isAdmin ? 'Admin Unlocked' : 'Unlock Admin'}
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid-4">
        <div className="kpi-card clickable-card" onClick={() => onNavigate('MATCHES')}>
          <div className="kpi-label">Total Matches</div>
          <div className="kpi-value" style={{ color: '#6ee7b7' }}>{matches.length}</div>
          <div className="kpi-sub">{liveMatches.length} Live right now</div>
        </div>
        <div className="kpi-card clickable-card" onClick={() => onNavigate('PLAYERS')}>
          <div className="kpi-label">Player Database</div>
          <div className="kpi-value" style={{ color: '#93c5fd' }}>{playerStats.length}</div>
          <div className="kpi-sub">Unique registered identities</div>
        </div>
        <div className="kpi-card clickable-card" onClick={() => onNavigate('TOURNAMENTS')}>
          <div className="kpi-label">Tournaments</div>
          <div className="kpi-value" style={{ color: '#fcd34d' }}>{tournaments.length}</div>
          <div className="kpi-sub">Groups & Playoffs</div>
        </div>
        <div className="kpi-card clickable-card" onClick={() => onNavigate('CLASHES')}>
          <div className="kpi-label">Rivalries & Clashes</div>
          <div className="kpi-value" style={{ color: '#d8b4fe' }}>
            <Swords size={26} />
          </div>
          <div className="kpi-sub">Bat vs Bowl & Captaincy</div>
        </div>
      </div>

      {/* Live Matches Banner */}
      {liveMatches.length > 0 && (
        <div className="card" style={{ borderColor: 'rgba(16, 185, 129, 0.45)' }}>
          <div className="section-title" style={{ color: '#6ee7b7' }}>
            <Activity size={18} /> Live Matches in Progress
          </div>
          <div className="grid-2">
            {liveMatches.map((m) => {
              const sum = computeMatchSummary(m);
              return (
                <div
                  key={m.id}
                  className="card-subtle clickable-card"
                  onClick={() => onOpenMatch(m.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span className="badge badge-emerald">● LIVE</span>
                    <span className="badge badge-muted">{m.place}</span>
                  </div>
                  <div style={{ fontWeight: 700, marginBottom: '0.3rem' }}>
                    {m.teamA.name} vs {m.teamB.name}
                  </div>
                  {sum.computedInnings.map((ci) => (
                    <div key={ci.innings.id} className="mono" style={{ fontSize: '0.84rem', color: '#a7f3d0' }}>
                      {ci.battingTeam.name}: {ci.state.totalRuns}/{ci.state.wickets} ({ci.state.oversDisplay})
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Matches + Leaders */}
      <div className="grid-2">
        <div className="card">
          <div className="section-title">
            <PlayCircle size={18} color="#3b82f6" /> Recent Matches
          </div>
          {recentMatches.length === 0 ? (
            <div style={{ color: 'var(--text-dim)' }}>No matches recorded yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {recentMatches.map((m) => {
                const sum = computeMatchSummary(m);
                return (
                  <div
                    key={m.id}
                    className="card-subtle clickable-card"
                    onClick={() => onOpenMatch(m.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                      <strong style={{ fontSize: '0.92rem' }}>
                        {m.teamA.name} vs {m.teamB.name}
                      </strong>
                      <span className="badge badge-muted">{m.format === 'TEST' ? 'Test' : `${m.rules?.overs} Ov`}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#6ee7b7', fontWeight: 600 }}>
                      {sum.result?.marginText || 'In Progress'}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {m.place} • {new Date(m.dateTime).toLocaleDateString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="section-title">
            <Trophy size={18} color="#f59e0b" /> Season Leaders
          </div>
          <div className="grid-2">
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#6ee7b7', marginBottom: '0.45rem' }}>
                TOP RUN SCORERS
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {topBatsmen.map((p) => (
                  <div
                    key={p.idKey}
                    className="card-subtle clickable-card"
                    style={{ padding: '0.5rem 0.65rem', display: 'flex', justifyContent: 'space-between' }}
                    onClick={() => onOpenPlayer(p.idKey)}
                  >
                    <span style={{ fontWeight: 600, fontSize: '0.83rem' }}>{p.name}</span>
                    <span className="mono" style={{ fontWeight: 700, color: '#6ee7b7', fontSize: '0.83rem' }}>
                      {p.batting.runs}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#d8b4fe', marginBottom: '0.45rem' }}>
                TOP WICKET TAKERS
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {topBowlers.map((p) => (
                  <div
                    key={p.idKey}
                    className="card-subtle clickable-card"
                    style={{ padding: '0.5rem 0.65rem', display: 'flex', justifyContent: 'space-between' }}
                    onClick={() => onOpenPlayer(p.idKey)}
                  >
                    <span style={{ fontWeight: 600, fontSize: '0.83rem' }}>{p.name}</span>
                    <span className="mono" style={{ fontWeight: 700, color: '#d8b4fe', fontSize: '0.83rem' }}>
                      {p.bowling.wickets}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
