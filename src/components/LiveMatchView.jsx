import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  AlertTriangle,
  Edit3,
  Trash2,
  UserPlus,
  Users,
  Flag,
  CheckCircle2,
  Plus,
  Minus,
  Crown,
  Lock,
  Play,
} from 'lucide-react';
import {
  computeMatchSummary,
  getAvailableOutTypes,
  getSquadsForInnings,
  formatOvers,
} from '../utils/cricketEngine';
import { normalizeIdentity } from '../utils/statsEngine';

function getBallChipClass(ball) {
  if (ball.kind === 'WICKET') return 'ball-chip wicket';
  if (ball.kind === 'BY_RUN') return 'ball-chip byrun';
  if (ball.kind === 'WIDE' || ball.kind === 'NO_BALL') return 'ball-chip extra';
  if (ball.kind === 'RUN' && ball.runs === 4) return 'ball-chip four';
  if (ball.kind === 'RUN' && ball.runs === 6) return 'ball-chip six';
  return 'ball-chip';
}

export default function LiveMatchView({
  match,
  isAdmin,
  playersDB,
  onOpenAdmin,
  onUpdateMatch,
  onDeleteMatch,
  onBack,
  onNavigatePlayer,
}) {
  const [activeTab, setActiveTab] = useState(match.status === 'LIVE' ? 'SCORE' : 'SCORECARD');
  const [selectedInningsIdx, setSelectedInningsIdx] = useState(
    Math.max(0, (match.innings?.length || 1) - 1)
  );

  // Out modal state
  const [outModalOpen, setOutModalOpen] = useState(false);
  const [outType, setOutType] = useState('Bowled');
  const [outBatsmanId, setOutBatsmanId] = useState('');
  const [fielderName, setFielderName] = useState('');
  const [nextBatsmanId, setNextBatsmanId] = useState('');

  // Modify / Delete ball modal state (Section 3f)
  const [editBallTarget, setEditBallTarget] = useState(null); // { inningsIdx, ball }
  const [editKind, setEditKind] = useState('RUN');
  const [editRuns, setEditRuns] = useState(0);
  const [editOutType, setEditOutType] = useState('Bowled');

  // Squad Management modal state (Section 1f mid-match player change)
  const [squadModalOpen, setSquadModalOpen] = useState(false);
  const [squadTeamKey, setSquadTeamKey] = useState('teamA');
  const [newSquadPlayer, setNewSquadPlayer] = useState({ name: '', identity: '' });
  const [dbPickId, setDbPickId] = useState('');

  // Setup next innings modal
  const [nextInnModalOpen, setNextInnModalOpen] = useState(false);
  const [nextInnBatKey, setNextInnBatKey] = useState('teamB');

  const summary = computeMatchSummary(match);
  const currentInningsIdx = Math.max(0, match.innings.length - 1);
  const activeComputed = summary.computedInnings[currentInningsIdx];
  const viewComputed =
    summary.computedInnings[selectedInningsIdx] || activeComputed;

  if (!activeComputed) {
    return (
      <div className="card">
        <p>No innings data found.</p>
        <button className="btn" onClick={onBack}>Back</button>
      </div>
    );
  }

  const activeInn = activeComputed.innings;
  const activeState = activeComputed.state;
  const { battingTeam, bowlingTeam, battingSquad, bowlingSquad } =
    getSquadsForInnings(match, activeInn);

  const availableOutTypes = getAvailableOutTypes(match.rules, match.format);

  // Batsmen not yet out and not currently on crease
  const availableNextBatsmen = battingSquad.filter((p) => {
    const stat = activeState.batsmenStats.find((b) => b.playerId === p.id);
    if (stat?.isOut) return false;
    if (p.id === activeState.strikerId || p.id === activeState.nonStrikerId) return false;
    return true;
  });

  const canScoreNow =
    isAdmin &&
    match.status === 'LIVE' &&
    !activeState.isInningsEnded &&
    !activeState.needsNewBatsman &&
    !activeState.needsNewBowler &&
    Boolean(activeState.strikerId) &&
    Boolean(activeState.currentBowlerId);

  const pushBall = (ballObj) => {
    if (!isAdmin) return;
    const updatedInnings = match.innings.map((inn, idx) =>
      idx === currentInningsIdx
        ? { ...inn, balls: [...inn.balls, { id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, ...ballObj }] }
        : inn
    );
    const draftMatch = { ...match, innings: updatedInnings };
    const nextSummary = computeMatchSummary(draftMatch);
    if (nextSummary.result && match.format === 'LIMITED_OVER') {
      draftMatch.status = 'COMPLETED';
    }
    onUpdateMatch(draftMatch);
  };

  const handleOpenOutModal = () => {
    setOutType(availableOutTypes[0] || 'Bowled');
    setOutBatsmanId(activeState.strikerId || '');
    setFielderName('');
    setNextBatsmanId(availableNextBatsmen[0]?.id || '');
    setOutModalOpen(true);
  };

  const handleConfirmOut = (e) => {
    e.preventDefault();
    pushBall({
      kind: 'WICKET',
      runs: 0,
      outType,
      outBatsmanId: outType === 'Run Out' ? outBatsmanId : activeState.strikerId,
      fielderName: fielderName.trim(),
      nextBatsmanId: nextBatsmanId || null,
    });
    setOutModalOpen(false);
  };

  const handleSelectMissingBatsman = (pid) => {
    if (!pid) return;
    const balls = [...activeInn.balls];
    if (balls.length === 0) {
      const updated = match.innings.map((inn, idx) =>
        idx === currentInningsIdx ? { ...inn, initialStrikerId: pid } : inn
      );
      onUpdateMatch({ ...match, innings: updated });
      return;
    }
    const lastIdx = balls.length - 1;
    balls[lastIdx] = { ...balls[lastIdx], nextBatsmanId: pid };
    const updated = match.innings.map((inn, idx) =>
      idx === currentInningsIdx ? { ...inn, balls } : inn
    );
    onUpdateMatch({ ...match, innings: updated });
  };

  const handleSelectNextBowler = (bowlerId) => {
    if (!bowlerId) return;
    const balls = [...activeInn.balls];
    if (balls.length === 0) {
      const updated = match.innings.map((inn, idx) =>
        idx === currentInningsIdx ? { ...inn, initialBowlerId: bowlerId } : inn
      );
      onUpdateMatch({ ...match, innings: updated });
      return;
    }
    const lastIdx = balls.length - 1;
    balls[lastIdx] = { ...balls[lastIdx], nextBowlerId: bowlerId };
    const updated = match.innings.map((inn, idx) =>
      idx === currentInningsIdx ? { ...inn, balls } : inn
    );
    onUpdateMatch({ ...match, innings: updated });
  };

  const handleChangeActiveCrease = (field, value) => {
    if (!isAdmin) return;
    if (activeInn.balls.length === 0) {
      const updated = match.innings.map((inn, idx) =>
        idx === currentInningsIdx ? { ...inn, [field]: value || null } : inn
      );
      onUpdateMatch({ ...match, innings: updated });
    } else {
      // Apply as override on the next ball or swap by modifying last ball?
      // Better: store pending override or edit initial if 0 balls, otherwise swap striker/non-striker cleanly
      if (field === 'swapEnds') {
        const updated = match.innings.map((inn, idx) => {
          if (idx !== currentInningsIdx) return inn;
          // Push a zero-impact state? Better: update initial if 0 balls, or store pending in next ball
          return inn;
        });
        onUpdateMatch({ ...match, innings: updated });
      }
    }
  };

  const handleAdjustLimit = (delta) => {
    if (!isAdmin) return;
    const updated = match.innings.map((inn, idx) => {
      if (idx !== currentInningsIdx) return inn;
      if (match.format === 'LIMITED_OVER') {
        const cur = inn.adjustedOvers ?? match.rules.overs ?? 6;
        return { ...inn, adjustedOvers: Math.max(1, cur + delta) };
      } else {
        const cur = inn.adjustedMaxWickets ?? match.rules.testWickets ?? 10;
        return { ...inn, adjustedMaxWickets: Math.max(1, cur + delta) };
      }
    });
    const draft = { ...match, innings: updated };
    const nextSum = computeMatchSummary(draft);
    if (nextSum.result && match.format === 'LIMITED_OVER') {
      draft.status = 'COMPLETED';
    }
    onUpdateMatch(draft);
  };

  const handleEndInnings = () => {
    if (!isAdmin) return;
    if (!window.confirm('End the current innings now?')) return;
    const updated = match.innings.map((inn, idx) =>
      idx === currentInningsIdx ? { ...inn, declared: true } : inn
    );
    const draft = { ...match, innings: updated };
    const nextSum = computeMatchSummary(draft);
    if (nextSum.result && match.format === 'LIMITED_OVER') {
      draft.status = 'COMPLETED';
    }
    onUpdateMatch(draft);
  };

  const handleStartNextInnings = (chosenBatKey) => {
    if (!isAdmin) return;
    const innCount = match.innings.length;
    const batKey =
      chosenBatKey ||
      (activeInn.battingTeamKey === 'teamA' ? 'teamB' : 'teamA');
    const bowlKey = batKey === 'teamA' ? 'teamB' : 'teamA';
    const batSquad = match[batKey].players;
    const bowlSquad = match[bowlKey].players;

    let target = null;
    if (match.format === 'LIMITED_OVER' && innCount === 1) {
      target = activeState.totalRuns + 1;
    } else if (match.format === 'TEST' && innCount === 3) {
      const batRuns = summary.computedInnings
        .filter((c) => c.innings.battingTeamKey === batKey)
        .reduce((a, c) => a + c.state.totalRuns, 0);
      const bowlRuns = summary.computedInnings
        .filter((c) => c.innings.battingTeamKey === bowlKey)
        .reduce((a, c) => a + c.state.totalRuns, 0);
      if (bowlRuns >= batRuns) {
        target = bowlRuns - batRuns + 1;
      }
    }

    const newInn = {
      id: `inn-${Date.now()}-${innCount + 1}`,
      inningsNumber: innCount + 1,
      battingTeamKey: batKey,
      bowlingTeamKey: bowlKey,
      initialStrikerId: batSquad[0]?.id || null,
      initialNonStrikerId: batSquad[1]?.id || null,
      initialBowlerId: bowlSquad[0]?.id || null,
      adjustedOvers: null,
      adjustedMaxWickets:
        match.format === 'TEST' ? match.rules?.testWickets ?? 10 : null,
      declared: false,
      target,
      balls: [],
    };

    const nextInnings = [...match.innings, newInn];
    onUpdateMatch({ ...match, innings: nextInnings });
    setSelectedInningsIdx(nextInnings.length - 1);
    setNextInnModalOpen(false);
  };

  const handleConcludeMatch = () => {
    if (!isAdmin) return;
    if (!window.confirm('Conclude this match and finalize the result?')) return;
    onUpdateMatch({ ...match, status: 'COMPLETED' });
  };

  // Modify / Delete ball handlers (Section 3f)
  const openEditBallModal = (inningsIdx, ball) => {
    if (!isAdmin) return;
    setEditBallTarget({ inningsIdx, ball });
    setEditKind(ball.kind);
    setEditRuns(ball.runs || 0);
    setEditOutType(ball.outType || availableOutTypes[0] || 'Bowled');
  };

  const handleSaveEditedBall = () => {
    if (!editBallTarget) return;
    const { inningsIdx, ball } = editBallTarget;
    const updatedInnings = match.innings.map((inn, idx) => {
      if (idx !== inningsIdx) return inn;
      return {
        ...inn,
        balls: inn.balls.map((b) =>
          b.id === ball.id
            ? {
                ...b,
                kind: editKind,
                runs: editKind === 'RUN' || editKind === 'BY_RUN' ? Number(editRuns) : 0,
                outType: editKind === 'WICKET' ? editOutType : undefined,
              }
            : b
        ),
      };
    });
    const draft = { ...match, innings: updatedInnings };
    const nextSum = computeMatchSummary(draft);
    if (!nextSum.result && match.status === 'COMPLETED' && match.format === 'LIMITED_OVER') {
      draft.status = 'LIVE';
    }
    onUpdateMatch(draft);
    setEditBallTarget(null);
  };

  const handleDeleteBall = () => {
    if (!editBallTarget) return;
    const { inningsIdx, ball } = editBallTarget;
    const updatedInnings = match.innings.map((inn, idx) => {
      if (idx !== inningsIdx) return inn;
      return {
        ...inn,
        balls: inn.balls.filter((b) => b.id !== ball.id),
      };
    });
    const draft = { ...match, innings: updatedInnings };
    const nextSum = computeMatchSummary(draft);
    if (!nextSum.result && match.status === 'COMPLETED' && match.format === 'LIMITED_OVER') {
      draft.status = 'LIVE';
    }
    onUpdateMatch(draft);
    setEditBallTarget(null);
  };

  // Mid-match squad add/remove/captain (Section 1f)
  const handleAddPlayerMidMatch = (playerData) => {
    const name = playerData.name.trim();
    if (!name) return;
    const identity = (playerData.identity || '').trim();
    const team = match[squadTeamKey];
    if (
      identity &&
      team.players.some((p) => normalizeIdentity(p.identity) === normalizeIdentity(identity))
    ) {
      alert('Player with this identity is already in this squad.');
      return;
    }
    const newEntry = {
      id: `${squadTeamKey}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      identity,
    };
    const updatedTeam = {
      ...team,
      players: [...team.players, newEntry],
    };
    onUpdateMatch({ ...match, [squadTeamKey]: updatedTeam }, identity ? newEntry : null);
    setNewSquadPlayer({ name: '', identity: '' });
    setDbPickId('');
  };

  const handleSetCaptainMidMatch = (pid) => {
    const team = match[squadTeamKey];
    onUpdateMatch({
      ...match,
      [squadTeamKey]: { ...team, captainId: pid },
    });
  };

  const handleRemovePlayerMidMatch = (pid) => {
    const team = match[squadTeamKey];
    if (team.players.length <= 2) {
      alert('Minimum 2 players required in a squad.');
      return;
    }
    const nextPlayers = team.players.filter((p) => p.id !== pid);
    onUpdateMatch({
      ...match,
      [squadTeamKey]: {
        ...team,
        players: nextPlayers,
        captainId: team.captainId === pid ? nextPlayers[0].id : team.captainId,
      },
    });
  };

  const strikerObj = battingSquad.find((p) => p.id === activeState.strikerId);
  const nonStrikerObj = battingSquad.find((p) => p.id === activeState.nonStrikerId);
  const bowlerObj = bowlingSquad.find((p) => p.id === activeState.currentBowlerId);
  const strikerStat = activeState.batsmenStats.find((b) => b.playerId === activeState.strikerId);
  const nonStrikerStat = activeState.batsmenStats.find(
    (b) => b.playerId === activeState.nonStrikerId
  );
  const bowlerStat = activeState.bowlersStats.find(
    (b) => b.playerId === activeState.currentBowlerId
  );

  // Target & Chase info
  const target = activeInn.target;
  const runsNeeded = target ? Math.max(0, target - activeState.totalRuns) : null;
  const ballsRemaining =
    activeState.maxOvers !== null
      ? Math.max(0, activeState.maxOvers * 6 - activeState.legalBalls)
      : null;
  const rrr =
    runsNeeded !== null && ballsRemaining > 0
      ? ((runsNeeded / ballsRemaining) * 6).toFixed(2)
      : null;

  const renderPlayerNameLink = (player) => {
    if (player.identity) {
      return (
        <button
          type="button"
          className="link-btn"
          style={{ color: '#f1f5f9', textDecorationColor: 'rgba(16,185,129,0.5)' }}
          onClick={() => onNavigatePlayer(normalizeIdentity(player.identity))}
        >
          {player.name}
        </button>
      );
    }
    return <span>{player.name}</span>;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <button className="btn btn-sm" onClick={onBack}>
          <ArrowLeft size={15} /> All Matches
        </button>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span className={`badge ${match.status === 'LIVE' ? 'badge-emerald' : 'badge-blue'}`}>
            {match.status === 'LIVE' ? '● LIVE' : 'COMPLETED'}
          </span>
          <span className="badge badge-gold">
            {match.format === 'TEST' ? 'TEST MATCH' : `${match.rules?.overs} OV LIMITED`}
          </span>
          <span className="badge badge-muted">{match.place}</span>
          {isAdmin && (
            <>
              <button className="btn btn-sm" onClick={() => setSquadModalOpen(true)}>
                <Users size={14} /> Manage Squads
              </button>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => {
                  if (window.confirm('Delete this match permanently from database?')) {
                    onDeleteMatch(match.id);
                  }
                }}
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hero Score Banner */}
      <div className="score-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
              {match.teamA.name} vs {match.teamB.name} • {new Date(match.dateTime).toLocaleString()}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '1.35rem', fontWeight: 800 }}>{battingTeam.name}</span>
              <span className="mono" style={{ fontSize: '2.2rem', fontWeight: 800, color: '#6ee7b7' }}>
                {activeState.totalRuns}/{activeState.wickets}
              </span>
              <span className="mono" style={{ fontSize: '1.05rem', color: 'var(--text-muted)' }}>
                ({activeState.oversDisplay}
                {activeState.maxOvers ? ` / ${activeState.maxOvers} Ov` : ' Ov'})
              </span>
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '0.4rem', fontSize: '0.84rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
              <span>CRR: <strong className="mono" style={{ color: '#fff' }}>{activeState.crr}</strong></span>
              <span>Wickets Limit: <strong className="mono" style={{ color: '#fff' }}>{activeState.maxWickets}</strong></span>
              {target !== null && (
                <span>
                  Target: <strong className="mono" style={{ color: '#fcd34d' }}>{target}</strong>
                  {!activeState.isInningsEnded && (
                    <>
                      {' '}• Need <strong className="mono" style={{ color: '#fff' }}>{runsNeeded}</strong>
                      {ballsRemaining !== null ? ` in ${ballsRemaining} balls (RRR ${rrr})` : ''}
                    </>
                  )}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-end' }}>
            {summary.computedInnings.map((ci, i) => (
              <div
                key={ci.innings.id}
                style={{
                  fontSize: '0.82rem',
                  padding: '0.25rem 0.6rem',
                  borderRadius: 8,
                  background: 'rgba(0,0,0,0.28)',
                  border: '1px solid var(--border)',
                }}
              >
                Inn {i + 1}: <strong>{ci.battingTeam.name}</strong>{' '}
                <span className="mono">
                  {ci.state.totalRuns}/{ci.state.wickets} ({ci.state.oversDisplay})
                </span>
              </div>
            ))}
          </div>
        </div>

        {summary.result && (
          <div
            style={{
              marginTop: '0.9rem',
              padding: '0.65rem 0.9rem',
              borderRadius: 10,
              background: 'rgba(16, 185, 129, 0.18)',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontWeight: 700,
              color: '#a7f3d0',
            }}
          >
            <CheckCircle2 size={18} /> {summary.result.marginText}
          </div>
        )}
      </div>

      {/* Sub-navigation tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
        <div className="subtabs">
          {match.status === 'LIVE' && (
            <button
              className={`subtab ${activeTab === 'SCORE' ? 'active' : ''}`}
              onClick={() => setActiveTab('SCORE')}
            >
              Live Scoring
            </button>
          )}
          <button
            className={`subtab ${activeTab === 'SCORECARD' ? 'active' : ''}`}
            onClick={() => setActiveTab('SCORECARD')}
          >
            Scorecard
          </button>
          <button
            className={`subtab ${activeTab === 'BALLS' ? 'active' : ''}`}
            onClick={() => setActiveTab('BALLS')}
          >
            Ball-by-Ball
          </button>
          <button
            className={`subtab ${activeTab === 'RULES' ? 'active' : ''}`}
            onClick={() => setActiveTab('RULES')}
          >
            Rules & Info
          </button>
        </div>

        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Toss: <strong>{match[match.toss?.winnerKey || 'teamA']?.name}</strong> opted to{' '}
          <strong>{match.toss?.decision}</strong>
        </div>
      </div>

      {/* TAB 1: LIVE SCORING CONSOLE */}
      {activeTab === 'SCORE' && match.status === 'LIVE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {!isAdmin && (
            <div className="alert-warn" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Lock size={16} /> Read-Only Viewer Mode. Unlock Admin Mode to score balls or edit innings.
              </span>
              <button className="btn btn-sm btn-gold" onClick={onOpenAdmin}>
                Unlock Admin
              </button>
            </div>
          )}

          {/* Innings Ended Actions */}
          {activeState.isInningsEnded ? (
            <div className="card" style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}>
              <h3 style={{ marginBottom: '0.4rem' }}>
                Innings {activeInn.inningsNumber} Completed ({activeState.endReason?.replace('_', ' ')})
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '1rem' }}>
                Final Score: {battingTeam.name} {activeState.totalRuns}/{activeState.wickets} in{' '}
                {activeState.oversDisplay} overs.
              </p>
              {isAdmin && (
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {match.format === 'LIMITED_OVER' && match.innings.length === 1 && (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleStartNextInnings()}
                    >
                      <Play size={16} /> Start 2nd Innings (Target: {activeState.totalRuns + 1})
                    </button>
                  )}
                  {match.format === 'TEST' && match.innings.length < 4 && !summary.result && (
                    <button
                      className="btn btn-primary"
                      onClick={() => {
                        setNextInnBatKey(
                          activeInn.battingTeamKey === 'teamA' ? 'teamB' : 'teamA'
                        );
                        setNextInnModalOpen(true);
                      }}
                    >
                      <Play size={16} /> Start Innings #{match.innings.length + 1}
                    </button>
                  )}
                  {(match.innings.length >= 2 || match.format === 'TEST') && (
                    <button className="btn btn-gold" onClick={handleConcludeMatch}>
                      <Flag size={16} /> Conclude & Save Match Result
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Crease & Bowler Selection */}
              <div className="grid-2">
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>Batters at Crease</span>
                    <span className="badge badge-muted">
                      Side Change / Over: {match.rules?.sideChangeAfterOver !== false ? 'ON' : 'OFF'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    <div className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderColor: 'rgba(16,185,129,0.45)' }}>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#6ee7b7', fontWeight: 700 }}>STRIKER *</div>
                        {activeInn.balls.length === 0 && isAdmin ? (
                          <select
                            className="select"
                            style={{ marginTop: 4 }}
                            value={activeState.strikerId || ''}
                            onChange={(e) => handleChangeActiveCrease('initialStrikerId', e.target.value)}
                          >
                            {battingSquad.map((p) => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                        ) : (
                          <div style={{ fontWeight: 700 }}>{strikerObj?.name || 'Select Batsman'}</div>
                        )}
                      </div>
                      <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                        {strikerStat?.runs || 0} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>({strikerStat?.balls || 0})</span>
                      </div>
                    </div>

                    <div className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>NON-STRIKER</div>
                        {activeInn.balls.length === 0 && isAdmin ? (
                          <select
                            className="select"
                            style={{ marginTop: 4 }}
                            value={activeState.nonStrikerId || ''}
                            onChange={(e) => handleChangeActiveCrease('initialNonStrikerId', e.target.value)}
                          >
                            <option value="">-- Solo / None --</option>
                            {battingSquad
                              .filter((p) => p.id !== activeState.strikerId)
                              .map((p) => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                              ))}
                          </select>
                        ) : (
                          <div style={{ fontWeight: 600 }}>
                            {nonStrikerObj?.name || (match.rules?.lastManBatting ? 'Solo Last Man' : 'None')}
                          </div>
                        )}
                      </div>
                      {nonStrikerStat && (
                        <div className="mono" style={{ fontSize: '1rem', fontWeight: 700 }}>
                          {nonStrikerStat.runs} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>({nonStrikerStat.balls})</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Prompt for next batsman if wicket just fell */}
                  {activeState.needsNewBatsman && isAdmin && (
                    <div className="alert-warn" style={{ marginTop: '0.65rem' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Select Next Batsman</div>
                      <select
                        className="select"
                        defaultValue=""
                        onChange={(e) => handleSelectMissingBatsman(e.target.value)}
                      >
                        <option value="" disabled>-- Choose incoming batsman --</option>
                        {availableNextBatsmen.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Bowler & Current Over */}
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>Current Bowler & Over</span>
                    <span className="mono badge badge-blue">
                      Over {Math.floor(activeState.legalBalls / 6) + 1}
                    </span>
                  </div>

                  <div className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#93c5fd', fontWeight: 700 }}>BOWLING</div>
                      {activeInn.balls.length === 0 && isAdmin ? (
                        <select
                          className="select"
                          style={{ marginTop: 4 }}
                          value={activeState.currentBowlerId || ''}
                          onChange={(e) => handleChangeActiveCrease('initialBowlerId', e.target.value)}
                        >
                          {bowlingSquad.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      ) : (
                        <div style={{ fontWeight: 700 }}>{bowlerObj?.name || 'Select Bowler'}</div>
                      )}
                    </div>
                    <div className="mono" style={{ fontSize: '0.95rem', fontWeight: 700 }}>
                      {bowlerStat ? `${bowlerStat.wickets}-${bowlerStat.runs} (${bowlerStat.oversDisplay})` : '0-0 (0.0)'}
                    </div>
                  </div>

                  {activeState.needsNewBowler && isAdmin && (
                    <div className="alert-warn" style={{ marginBottom: '0.65rem' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
                        Over Completed! Select Next Bowler
                      </div>
                      <select
                        className="select"
                        defaultValue=""
                        onChange={(e) => handleSelectNextBowler(e.target.value)}
                      >
                        <option value="" disabled>-- Choose bowler for new over --</option>
                        {bowlingSquad.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {p.id === activeState.currentBowlerId ? '(Previous)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                      This Over:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {activeState.currentOverBalls.length === 0 ? (
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>No balls bowled yet</span>
                      ) : (
                        activeState.currentOverBalls.map((b) => (
                          <span key={b.id} className={getBallChipClass(b)}>
                            {b.chipLabel}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Scoring Keypad */}
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ fontWeight: 700 }}>Ball Scoring Pad</div>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    {isAdmin && activeInn.balls.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          openEditBallModal(
                            currentInningsIdx,
                            activeInn.balls[activeInn.balls.length - 1]
                          )
                        }
                      >
                        <Edit3 size={13} /> Modify Last Ball
                      </button>
                    )}
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleAdjustLimit(-1)}
                          title={match.format === 'LIMITED_OVER' ? 'Deduct 1 Over' : 'Remove 1 Wicket'}
                        >
                          <Minus size={13} /> {match.format === 'LIMITED_OVER' ? '1 Ov' : '1 Wkt'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleAdjustLimit(1)}
                          title={match.format === 'LIMITED_OVER' ? 'Add 1 Over' : 'Add 1 Wicket'}
                        >
                          <Plus size={13} /> {match.format === 'LIMITED_OVER' ? '1 Ov' : '1 Wkt'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={handleEndInnings}
                        >
                          <Flag size={13} /> End Innings
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="scoring-pad">
                  {[0, 1, 2, 3].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className="run-btn"
                      disabled={!canScoreNow}
                      onClick={() => pushBall({ kind: 'RUN', runs: r })}
                    >
                      {r}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="run-btn boundary"
                    disabled={!canScoreNow}
                    onClick={() => pushBall({ kind: 'RUN', runs: 4 })}
                  >
                    4
                  </button>
                  <button
                    type="button"
                    className="run-btn"
                    disabled={!canScoreNow}
                    onClick={() => pushBall({ kind: 'RUN', runs: 5 })}
                  >
                    5
                  </button>
                  <button
                    type="button"
                    className="run-btn six"
                    disabled={!canScoreNow}
                    onClick={() => pushBall({ kind: 'RUN', runs: 6 })}
                  >
                    6
                  </button>
                  <button
                    type="button"
                    className="run-btn extra"
                    disabled={!canScoreNow}
                    onClick={() => pushBall({ kind: 'WIDE', runs: 0 })}
                  >
                    <span>Wide</span>
                    <span style={{ fontSize: '0.66rem', opacity: 0.8 }}>
                      {match.rules?.wideGivesRun ? '+1 run' : '+0 run'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="run-btn extra"
                    disabled={!canScoreNow}
                    onClick={() => pushBall({ kind: 'NO_BALL', runs: 0 })}
                  >
                    <span>No</span>
                    <span style={{ fontSize: '0.66rem', opacity: 0.8 }}>
                      {match.rules?.noBallGivesRun ? '+1 run' : '+0 run'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="run-btn wicket"
                    disabled={!canScoreNow}
                    onClick={handleOpenOutModal}
                  >
                    OUT
                  </button>
                  {[1, 2, 3].map((br) => (
                    <button
                      key={`b-${br}`}
                      type="button"
                      className="run-btn byrun"
                      disabled={!canScoreNow}
                      onClick={() => pushBall({ kind: 'BY_RUN', runs: br })}
                      title="Adds runs to batsman & team without changing side"
                    >
                      <span>B{br}</span>
                      <span style={{ fontSize: '0.63rem', opacity: 0.85 }}>No swap</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: SCORECARD */}
      {activeTab === 'SCORECARD' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="subtabs">
            {summary.computedInnings.map((ci, idx) => (
              <button
                key={ci.innings.id}
                className={`subtab ${selectedInningsIdx === idx ? 'active' : ''}`}
                onClick={() => setSelectedInningsIdx(idx)}
              >
                Inn {idx + 1}: {ci.battingTeam.name} ({ci.state.totalRuns}/{ci.state.wickets})
              </button>
            ))}
          </div>

          <div className="card">
            <div className="section-title">
              {viewComputed.battingTeam.name} Batting
              <span className="mono badge badge-emerald" style={{ marginLeft: 'auto' }}>
                {viewComputed.state.totalRuns}/{viewComputed.state.wickets} ({viewComputed.state.oversDisplay} Ov)
              </span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Batsman</th>
                    <th>Pos</th>
                    <th>Dismissal</th>
                    <th className="num">R</th>
                    <th className="num">B</th>
                    <th className="num">4s</th>
                    <th className="num">6s</th>
                    <th className="num">B-Runs</th>
                    <th className="num">SR</th>
                  </tr>
                </thead>
                <tbody>
                  {viewComputed.state.batsmenStats.map((b) => (
                    <tr key={b.playerId}>
                      <td style={{ fontWeight: 700 }}>
                        {renderPlayerNameLink(b)}
                        {b.playerId === viewComputed.state.strikerId && !viewComputed.state.isInningsEnded && (
                          <span style={{ color: '#10b981' }}> *</span>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-muted">{b.positionLabel}</span>
                      </td>
                      <td style={{ color: b.isOut ? '#fca5a5' : '#6ee7b7', fontSize: '0.82rem' }}>
                        {b.dismissalText}
                      </td>
                      <td className="num" style={{ fontWeight: 700 }}>{b.runs}</td>
                      <td className="num">{b.balls}</td>
                      <td className="num">{b.fours}</td>
                      <td className="num">{b.sixes}</td>
                      <td className="num">{b.bRuns}</td>
                      <td className="num">{b.sr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: '0.75rem', fontSize: '0.84rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>
                Extras: <strong className="mono">{viewComputed.state.extras.total}</strong> (Wides:{' '}
                {viewComputed.state.extras.wides}, No-balls: {viewComputed.state.extras.noballs})
              </span>
              {viewComputed.state.fallOfWickets.length > 0 && (
                <span>
                  FoW:{' '}
                  {viewComputed.state.fallOfWickets
                    .map((f) => `${f.score}/${f.wicketNumber} (${f.batsmanName}, ${f.over})`)
                    .join(' • ')}
                </span>
              )}
            </div>
          </div>

          <div className="card">
            <div className="section-title">{viewComputed.bowlingTeam.name} Bowling</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Bowler</th>
                    <th className="num">O</th>
                    <th className="num">M</th>
                    <th className="num">R</th>
                    <th className="num">W</th>
                    <th className="num">Wd</th>
                    <th className="num">NB</th>
                    <th className="num">Econ</th>
                  </tr>
                </thead>
                <tbody>
                  {viewComputed.state.bowlersStats.map((bw) => (
                    <tr key={bw.playerId}>
                      <td style={{ fontWeight: 700 }}>{renderPlayerNameLink(bw)}</td>
                      <td className="num">{bw.oversDisplay}</td>
                      <td className="num">{bw.maidens}</td>
                      <td className="num">{bw.runs}</td>
                      <td className="num" style={{ fontWeight: 700, color: '#6ee7b7' }}>{bw.wickets}</td>
                      <td className="num">{bw.wides}</td>
                      <td className="num">{bw.noballs}</td>
                      <td className="num">{bw.economy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BALL-BY-BALL HISTORY */}
      {activeTab === 'BALLS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="subtabs">
            {summary.computedInnings.map((ci, idx) => (
              <button
                key={ci.innings.id}
                className={`subtab ${selectedInningsIdx === idx ? 'active' : ''}`}
                onClick={() => setSelectedInningsIdx(idx)}
              >
                Inn {idx + 1}: {ci.battingTeam.name}
              </button>
            ))}
          </div>

          <div className="card">
            <div className="section-title">
              Over-by-Over Ball History
              {isAdmin && (
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 500, marginLeft: 'auto' }}>
                  Click any ball chip to Modify or Delete (Admin)
                </span>
              )}
            </div>
            {viewComputed.state.oversHistory.length === 0 ? (
              <div style={{ color: 'var(--text-dim)' }}>No deliveries recorded yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {viewComputed.state.oversHistory
                  .slice()
                  .reverse()
                  .map((ov) => (
                    <div
                      key={ov.overNumber}
                      className="card-subtle"
                      style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span className="mono badge badge-blue">Over {ov.overNumber}</span>{' '}
                          <strong style={{ marginLeft: '0.4rem', fontSize: '0.9rem' }}>
                            {ov.bowlerName}
                          </strong>
                        </div>
                        <span className="mono" style={{ fontSize: '0.84rem', color: '#6ee7b7' }}>
                          {ov.runs} runs • {ov.wickets} wkt
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                        {ov.balls.map((ball) => (
                          <button
                            key={ball.id}
                            type="button"
                            className={getBallChipClass(ball)}
                            style={{ cursor: isAdmin ? 'pointer' : 'default' }}
                            title={
                              isAdmin
                                ? 'Click to modify or delete this ball'
                                : `${ball.chipLabel}`
                            }
                            onClick={() => {
                              if (isAdmin) openEditBallModal(selectedInningsIdx, ball);
                            }}
                          >
                            {ball.chipLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: RULES & SQUADS INFO */}
      {activeTab === 'RULES' && (
        <div className="grid-2">
          <div className="card">
            <div className="section-title">Match Rules Configuration</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.88rem' }}>
              <div>Format: <strong>{match.format === 'TEST' ? 'Test Match' : 'Limited Over'}</strong></div>
              <div>Place: <strong>{match.place}</strong></div>
              <div>Date & Time: <strong>{new Date(match.dateTime).toLocaleString()}</strong></div>
              <div>LBW Allowed: <strong>{match.rules?.lbw ? 'Yes' : 'No'}</strong></div>
              <div>Side Change After Over: <strong>{match.rules?.sideChangeAfterOver !== false ? 'Yes' : 'No'}</strong></div>
              <div>Wide Gives 1 Run: <strong>{match.rules?.wideGivesRun ? 'Yes' : 'No'}</strong></div>
              <div>No-ball Gives 1 Run: <strong>{match.rules?.noBallGivesRun ? 'Yes' : 'No'}</strong></div>
              <div>Last Man Batting: <strong>{match.rules?.lastManBatting ? 'Yes' : 'No'}</strong></div>
              {match.format === 'TEST' && (
                <>
                  <div>Boundary Out: <strong>{match.rules?.boundaryOut ? 'Yes' : 'No'}</strong></div>
                  <div>Body Out: <strong>{match.rules?.bodyOut ? 'Yes' : 'No'}</strong></div>
                  <div>Running Between Wicket: <strong>{match.rules?.runningBetweenWicket ? 'Yes' : 'No'}</strong></div>
                  <div>One Drop One Hand (ODOH): <strong>{match.rules?.odoh ? 'Yes' : 'No'}</strong></div>
                </>
              )}
            </div>
          </div>

          <div className="card">
            <div className="section-title">Playing Squads</div>
            <div className="grid-2">
              {['teamA', 'teamB'].map((k) => (
                <div key={k}>
                  <div style={{ fontWeight: 700, marginBottom: '0.4rem', color: '#6ee7b7' }}>
                    {match[k].name}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    {match[k].players.map((p) => (
                      <div key={p.id} style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        {renderPlayerNameLink(p)}
                        {match[k].captainId === p.id && <Crown size={13} color="#f59e0b" title="Captain" />}
                        {!p.identity && <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>(Guest)</span>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECORD WICKET */}
      {outModalOpen && (
        <div className="modal-backdrop" onClick={() => setOutModalOpen(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleConfirmOut}>
            <h3 style={{ marginBottom: '0.85rem', color: '#fca5a5' }}>Record Dismissal (Wicket)</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div className="form-group">
                <label className="form-label">Out Type</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {availableOutTypes.map((ot) => (
                    <button
                      key={ot}
                      type="button"
                      className={`btn btn-sm ${outType === ot ? 'btn-danger' : ''}`}
                      onClick={() => setOutType(ot)}
                    >
                      {ot}
                    </button>
                  ))}
                </div>
              </div>

              {outType === 'Run Out' && activeState.nonStrikerId && (
                <div className="form-group">
                  <label className="form-label">Who was Run Out?</label>
                  <select
                    className="select"
                    value={outBatsmanId}
                    onChange={(e) => setOutBatsmanId(e.target.value)}
                  >
                    <option value={activeState.strikerId}>Striker: {strikerObj?.name}</option>
                    <option value={activeState.nonStrikerId}>Non-Striker: {nonStrikerObj?.name}</option>
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Fielder / Catcher Name (Optional)</label>
                <input
                  type="text"
                  className="input"
                  value={fielderName}
                  onChange={(e) => setFielderName(e.target.value)}
                  placeholder="e.g. Vikram"
                />
              </div>

              {availableNextBatsmen.length > 0 &&
                activeState.wickets + 1 < activeState.maxWickets && (
                  <div className="form-group">
                    <label className="form-label">Next Incoming Batsman</label>
                    <select
                      className="select"
                      value={nextBatsmanId}
                      onChange={(e) => setNextBatsmanId(e.target.value)}
                    >
                      <option value="">-- Select later --</option>
                      {availableNextBatsmen.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.4rem' }}>
                <button type="button" className="btn" onClick={() => setOutModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger">
                  Confirm Out
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: MODIFY OR DELETE BALL (With Warning Message - Section 3f) */}
      {editBallTarget && (
        <div className="modal-backdrop" onClick={() => setEditBallTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', color: '#fcd34d' }}>
              <AlertTriangle size={20} />
              <h3 style={{ fontSize: '1.05rem' }}>Modify or Delete Recorded Ball</h3>
            </div>
            <div className="alert-warn" style={{ marginBottom: '0.9rem' }}>
              <strong>Warning:</strong> Modifying or deleting a recorded delivery will immediately recalculate the innings total, overs, strike rotation, and all player career statistics.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label">Delivery Outcome</label>
                <select
                  className="select"
                  value={editKind}
                  onChange={(e) => setEditKind(e.target.value)}
                >
                  <option value="RUN">Normal Runs (0–6)</option>
                  <option value="BY_RUN">Gully By-Run (B1–B3, No Swap)</option>
                  <option value="WIDE">Wide</option>
                  <option value="NO_BALL">No-Ball</option>
                  <option value="WICKET">Wicket (Out)</option>
                </select>
              </div>

              {(editKind === 'RUN' || editKind === 'BY_RUN') && (
                <div className="form-group">
                  <label className="form-label">Runs</label>
                  <select
                    className="select"
                    value={editRuns}
                    onChange={(e) => setEditRuns(Number(e.target.value))}
                  >
                    {(editKind === 'BY_RUN' ? [1, 2, 3] : [0, 1, 2, 3, 4, 5, 6]).map((r) => (
                      <option key={r} value={r}>
                        {editKind === 'BY_RUN' ? `B${r}` : r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editKind === 'WICKET' && (
                <div className="form-group">
                  <label className="form-label">Out Type</label>
                  <select
                    className="select"
                    value={editOutType}
                    onChange={(e) => setEditOutType(e.target.value)}
                  >
                    {availableOutTypes.map((ot) => (
                      <option key={ot} value={ot}>{ot}</option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <button type="button" className="btn btn-danger" onClick={handleDeleteBall}>
                  <Trash2 size={15} /> Delete Ball
                </button>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="btn" onClick={() => setEditBallTarget(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary" onClick={handleSaveEditedBall}>
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MANAGE SQUADS MID-MATCH (Section 1f) */}
      {squadModalOpen && (
        <div className="modal-backdrop" onClick={() => setSquadModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: '0.75rem' }}>Manage Squads & Captains Mid-Match</h3>
            <div className="subtabs" style={{ marginBottom: '0.85rem', width: '100%' }}>
              <button
                className={`subtab ${squadTeamKey === 'teamA' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setSquadTeamKey('teamA')}
              >
                {match.teamA.name}
              </button>
              <button
                className={`subtab ${squadTeamKey === 'teamB' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setSquadTeamKey('teamB')}
              >
                {match.teamB.name}
              </button>
            </div>

            <div className="form-group" style={{ marginBottom: '0.65rem' }}>
              <label className="form-label">Add from Player DB</label>
              <select
                className="select"
                value={dbPickId}
                onChange={(e) => {
                  const found = playersDB.find((p) => p.id === e.target.value);
                  if (found) handleAddPlayerMidMatch({ name: found.name, identity: found.identity });
                }}
              >
                <option value="">-- Choose registered player --</option>
                {playersDB.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.identity})</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.45rem', marginBottom: '0.85rem' }}>
              <input
                type="text"
                className="input"
                placeholder="New Player Name"
                value={newSquadPlayer.name}
                onChange={(e) => setNewSquadPlayer({ ...newSquadPlayer, name: e.target.value })}
              />
              <input
                type="text"
                className="input"
                placeholder="Identity (optional)"
                value={newSquadPlayer.identity}
                onChange={(e) => setNewSquadPlayer({ ...newSquadPlayer, identity: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleAddPlayerMidMatch(newSquadPlayer)}
              >
                <UserPlus size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: 240, overflowY: 'auto' }}>
              {match[squadTeamKey].players.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.4rem 0.6rem',
                    background: 'var(--bg-input)',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{p.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {p.identity || 'Guest'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${match[squadTeamKey].captainId === p.id ? 'btn-gold' : ''}`}
                      onClick={() => handleSetCaptainMidMatch(p.id)}
                    >
                      <Crown size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => handleRemovePlayerMidMatch(p.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.9rem' }}>
              <button type="button" className="btn btn-primary" onClick={() => setSquadModalOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: START NEXT TEST INNINGS */}
      {nextInnModalOpen && (
        <div className="modal-backdrop" onClick={() => setNextInnModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: '0.75rem' }}>Start Test Innings #{match.innings.length + 1}</h3>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label className="form-label">Which Team Bats Next? (Supports Follow-on)</label>
              <select
                className="select"
                value={nextInnBatKey}
                onChange={(e) => setNextInnBatKey(e.target.value)}
              >
                <option value="teamA">{match.teamA.name}</option>
                <option value="teamB">{match.teamB.name}</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button className="btn" onClick={() => setNextInnModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => handleStartNextInnings(nextInnBatKey)}>
                Start Innings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
