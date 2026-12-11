import React, { useState } from 'react';
import {
  Clock,
  Calendar,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Shield,
  Lock,
  Play,
  Crown,
} from 'lucide-react';
import { getAllPlaces, normalizeIdentity } from '../utils/statsEngine';

function YesNoToggle({ label, hint, value, onChange }) {
  return (
    <div className="toggle-row">
      <div>
        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{label}</div>
        {hint && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{hint}</div>}
      </div>
      <div className="toggle-pills">
        <button
          type="button"
          className={`toggle-pill ${value ? 'active-yes' : ''}`}
          onClick={() => onChange(true)}
        >
          Yes
        </button>
        <button
          type="button"
          className={`toggle-pill ${!value ? 'active-no' : ''}`}
          onClick={() => onChange(false)}
        >
          No
        </button>
      </div>
    </div>
  );
}

function getLocalNowISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export default function MatchCreator({
  isAdmin,
  onOpenAdmin,
  playersDB,
  matches,
  tournaments,
  presetTournament,
  onCreateMatch,
}) {
  const existingPlaces = getAllPlaces(matches);

  const [format, setFormat] = useState(presetTournament?.format || 'LIMITED_OVER');
  const [place, setPlace] = useState(existingPlaces[0] || 'Sector 14 Park');
  const [dateTimeMode, setDateTimeMode] = useState('REALTIME');
  const [dateTime, setDateTime] = useState(getLocalNowISO());

  const [tournamentId, setTournamentId] = useState(presetTournament?.id || '');
  const [tournamentGroup, setTournamentGroup] = useState(
    presetTournament?.groups?.[0]?.name || ''
  );
  const [tournamentStage, setTournamentStage] = useState('Group Stage');

  // Rules with exact spec defaults
  const [overs, setOvers] = useState(6);
  const [testWickets, setTestWickets] = useState(10);
  const [lbw, setLbw] = useState(false); // 1d default No
  const [boundaryOut, setBoundaryOut] = useState(false); // 1e default No (Test)
  const [sideChangeAfterOver, setSideChangeAfterOver] = useState(true); // 1g default Yes
  const [wideGivesRun, setWideGivesRun] = useState(true); // 1h default Yes
  const [noBallGivesRun, setNoBallGivesRun] = useState(false); // 1i default No
  const [bodyOut, setBodyOut] = useState(false); // 1j default No (Test)
  const [runningBetweenWicket, setRunningBetweenWicket] = useState(false); // 1k default No (Test)
  const [lastManBatting, setLastManBatting] = useState(false); // 1l default No
  const [odoh, setOdoh] = useState(false); // 1m default No (Test)

  // Teams
  const [teamAName, setTeamAName] = useState('Team Alpha');
  const [teamBName, setTeamBName] = useState('Team Strikers');
  const [teamAPlayers, setTeamAPlayers] = useState([]);
  const [teamBPlayers, setTeamBPlayers] = useState([]);
  const [teamACaptainId, setTeamACaptainId] = useState('');
  const [teamBCaptainId, setTeamBCaptainId] = useState('');

  // Inline add player states per team
  const [newPlayerA, setNewPlayerA] = useState({ name: '', identity: '' });
  const [newPlayerB, setNewPlayerB] = useState({ name: '', identity: '' });
  const [dbPickA, setDbPickA] = useState('');
  const [dbPickB, setDbPickB] = useState('');

  // Toss
  const [tossWinnerKey, setTossWinnerKey] = useState('teamA');
  const [tossDecision, setTossDecision] = useState('BAT');

  if (!isAdmin) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '2rem auto', textAlign: 'center' }}>
        <Lock size={38} color="#f59e0b" style={{ marginBottom: '0.75rem' }} />
        <h2 style={{ marginBottom: '0.4rem' }}>Admin Password Required</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.1rem' }}>
          Only unlocked admins can create a new match or modify the database. Viewers can browse all stats and results in read-only mode.
        </p>
        <button className="btn btn-gold" onClick={onOpenAdmin}>
          Unlock Admin Mode
        </button>
      </div>
    );
  }

  const selectedTournament = tournaments.find((t) => t.id === tournamentId);

  const addPlayerToTeam = (teamKey, playerObj) => {
    const name = playerObj.name.trim();
    if (!name) return;
    const identity = (playerObj.identity || '').trim();
    const id = `${teamKey}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry = { id, name, identity };

    if (teamKey === 'teamA') {
      if (identity && teamAPlayers.some((p) => normalizeIdentity(p.identity) === normalizeIdentity(identity))) {
        alert('Player with this identity is already in Team A.');
        return;
      }
      const next = [...teamAPlayers, entry];
      setTeamAPlayers(next);
      if (!teamACaptainId) setTeamACaptainId(id);
    } else {
      if (identity && teamBPlayers.some((p) => normalizeIdentity(p.identity) === normalizeIdentity(identity))) {
        alert('Player with this identity is already in Team B.');
        return;
      }
      const next = [...teamBPlayers, entry];
      setTeamBPlayers(next);
      if (!teamBCaptainId) setTeamBCaptainId(id);
    }
  };

  const handlePickFromDB = (teamKey, dbId) => {
    const found = playersDB.find((p) => p.id === dbId);
    if (!found) return;
    // Prevent duplicate across teams with same identity
    const allChosen = [...teamAPlayers, ...teamBPlayers];
    if (allChosen.some((p) => normalizeIdentity(p.identity) === normalizeIdentity(found.identity))) {
      alert(`${found.name} (${found.identity}) is already selected in this match.`);
      return;
    }
    addPlayerToTeam(teamKey, { name: found.name, identity: found.identity });
    if (teamKey === 'teamA') setDbPickA('');
    else setDbPickB('');
  };

  const removePlayer = (teamKey, id) => {
    if (teamKey === 'teamA') {
      const next = teamAPlayers.filter((p) => p.id !== id);
      setTeamAPlayers(next);
      if (teamACaptainId === id) setTeamACaptainId(next[0]?.id || '');
    } else {
      const next = teamBPlayers.filter((p) => p.id !== id);
      setTeamBPlayers(next);
      if (teamBCaptainId === id) setTeamBCaptainId(next[0]?.id || '');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!teamAName.trim() || !teamBName.trim()) {
      alert('Please enter both Team Names.');
      return;
    }
    if (teamAPlayers.length < 2 || teamBPlayers.length < 2) {
      alert('Please add at least 2 players to each team.');
      return;
    }

    const finalDateTime = dateTimeMode === 'REALTIME' ? getLocalNowISO() : dateTime;

    const firstBatKey =
      tossDecision === 'BAT'
        ? tossWinnerKey
        : tossWinnerKey === 'teamA'
        ? 'teamB'
        : 'teamA';
    const firstBowlKey = firstBatKey === 'teamA' ? 'teamB' : 'teamA';

    const firstBatSquad = firstBatKey === 'teamA' ? teamAPlayers : teamBPlayers;
    const firstBowlSquad = firstBowlKey === 'teamA' ? teamAPlayers : teamBPlayers;

    const matchObj = {
      id: `match-${Date.now()}`,
      format,
      place: place.trim() || 'Local Ground',
      dateTime: finalDateTime,
      dateTimeMode,
      status: 'LIVE',
      tournamentId: tournamentId || null,
      tournamentGroup: tournamentId ? tournamentGroup || null : null,
      tournamentStage: tournamentId ? tournamentStage || 'Group Stage' : null,
      rules: {
        overs: format === 'LIMITED_OVER' ? Math.max(1, Number(overs) || 6) : null,
        testWickets: format === 'TEST' ? Math.max(1, Number(testWickets) || 10) : null,
        lbw,
        boundaryOut: format === 'TEST' ? boundaryOut : false,
        bodyOut: format === 'TEST' ? bodyOut : false,
        runningBetweenWicket: format === 'TEST' ? runningBetweenWicket : true,
        odoh: format === 'TEST' ? odoh : false,
        sideChangeAfterOver,
        wideGivesRun,
        noBallGivesRun,
        lastManBatting,
      },
      toss: {
        winnerKey: tossWinnerKey,
        decision: tossDecision,
      },
      teamA: {
        name: teamAName.trim(),
        captainId: teamACaptainId || teamAPlayers[0]?.id,
        players: teamAPlayers,
      },
      teamB: {
        name: teamBName.trim(),
        captainId: teamBCaptainId || teamBPlayers[0]?.id,
        players: teamBPlayers,
      },
      innings: [
        {
          id: `inn-${Date.now()}-1`,
          inningsNumber: 1,
          battingTeamKey: firstBatKey,
          bowlingTeamKey: firstBowlKey,
          initialStrikerId: firstBatSquad[0]?.id || null,
          initialNonStrikerId: firstBatSquad[1]?.id || null,
          initialBowlerId: firstBowlSquad[0]?.id || null,
          adjustedOvers: null,
          adjustedMaxWickets: format === 'TEST' ? Math.max(1, Number(testWickets) || 10) : null,
          declared: false,
          target: null,
          balls: [],
        },
      ],
    };

    onCreateMatch(matchObj);
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Create New Gully Match</h1>
          <p className="page-subtitle">
            Configure format, custom gully cricket rules, squads & identities, and toss.
          </p>
        </div>
        <button type="submit" className="btn btn-primary">
          <Play size={16} /> Start Match & Score Live
        </button>
      </div>

      {/* 1. Format, Venue, DateTime, Tournament */}
      <div className="card">
        <div className="section-title">
          <Calendar size={18} color="#10b981" /> 1. Match Details & Format
        </div>
        <div className="grid-3">
          <div className="form-group">
            <label className="form-label">Match Format</label>
            <div className="subtabs" style={{ width: '100%' }}>
              <button
                type="button"
                className={`subtab ${format === 'LIMITED_OVER' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setFormat('LIMITED_OVER')}
              >
                Limited Over
              </button>
              <button
                type="button"
                className={`subtab ${format === 'TEST' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setFormat('TEST')}
              >
                Test Match
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Place / Ground</label>
            <input
              type="text"
              className="input"
              list="places-list"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="e.g. Sector 14 Park"
              required
            />
            <datalist id="places-list">
              {existingPlaces.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div className="form-group">
            <label className="form-label">Date & Time Selection</label>
            <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.35rem' }}>
              <button
                type="button"
                className={`btn btn-sm ${dateTimeMode === 'REALTIME' ? 'btn-primary' : ''}`}
                onClick={() => {
                  setDateTimeMode('REALTIME');
                  setDateTime(getLocalNowISO());
                }}
              >
                <Clock size={13} /> Real-Time Now
              </button>
              <button
                type="button"
                className={`btn btn-sm ${dateTimeMode === 'MANUAL' ? 'btn-primary' : ''}`}
                onClick={() => setDateTimeMode('MANUAL')}
              >
                Previous Match
              </button>
            </div>
            <input
              type="datetime-local"
              className="input"
              value={dateTime}
              onChange={(e) => {
                setDateTimeMode('MANUAL');
                setDateTime(e.target.value);
              }}
              required
            />
          </div>
        </div>

        {/* Optional Tournament Link */}
        <div className="grid-3" style={{ marginTop: '0.9rem' }}>
          <div className="form-group">
            <label className="form-label">Tournament (Optional)</label>
            <select
              className="select"
              value={tournamentId}
              onChange={(e) => {
                const tid = e.target.value;
                setTournamentId(tid);
                const t = tournaments.find((x) => x.id === tid);
                if (t) {
                  setFormat(t.format);
                  setTournamentGroup(t.groups?.[0]?.name || '');
                }
              }}
            >
              <option value="">Friendly / Bilateral Match</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.format === 'TEST' ? 'Test' : 'Limited Over'})
                </option>
              ))}
            </select>
          </div>

          {selectedTournament && (
            <>
              <div className="form-group">
                <label className="form-label">Group</label>
                <select
                  className="select"
                  value={tournamentGroup}
                  onChange={(e) => setTournamentGroup(e.target.value)}
                >
                  {(selectedTournament.groups || []).map((g) => (
                    <option key={g.name} value={g.name}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Stage</label>
                <select
                  className="select"
                  value={tournamentStage}
                  onChange={(e) => setTournamentStage(e.target.value)}
                >
                  <option value="Group Stage">Group Stage</option>
                  <option value="Quarter-Final">Quarter-Final</option>
                  <option value="Semi-Final">Semi-Final</option>
                  <option value="Eliminator">Eliminator</option>
                  <option value="Qualifier">Qualifier</option>
                  <option value="Final">Final</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 2. Format-Specific & Gully Cricket Rules */}
      <div className="card">
        <div className="section-title">
          <Shield size={18} color="#f59e0b" /> 2. Match Rules ({format === 'LIMITED_OVER' ? 'Limited Over' : 'Test Match'})
        </div>

        <div className="grid-2" style={{ marginBottom: '0.85rem' }}>
          {format === 'LIMITED_OVER' ? (
            <div className="form-group">
              <label className="form-label">Number of Overs (flexible during match)</label>
              <input
                type="number"
                min="1"
                max="100"
                className="input"
                value={overs}
                onChange={(e) => setOvers(e.target.value)}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Overs can be reduced/added or innings ended manually mid-match.
              </span>
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label">Number of Wickets (flexible during match)</label>
              <input
                type="number"
                min="1"
                max="20"
                className="input"
                value={testWickets}
                onChange={(e) => setTestWickets(e.target.value)}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Wickets can be added or deleted while playing.
              </span>
            </div>
          )}

          <YesNoToggle
            label="LBW Out Allowed?"
            hint="Default: No"
            value={lbw}
            onChange={setLbw}
          />
        </div>

        <div className="grid-2">
          <YesNoToggle
            label="Side change after each over?"
            hint="Default: Yes (auto-swap strike at over end)"
            value={sideChangeAfterOver}
            onChange={setSideChangeAfterOver}
          />
          <YesNoToggle
            label="Wide gives 1 run?"
            hint="Default: Yes"
            value={wideGivesRun}
            onChange={setWideGivesRun}
          />
          <YesNoToggle
            label="No-ball gives 1 run?"
            hint="Default: No"
            value={noBallGivesRun}
            onChange={setNoBallGivesRun}
          />
          <YesNoToggle
            label="Last man batting?"
            hint="Default: No (allows last batsman to bat solo)"
            value={lastManBatting}
            onChange={setLastManBatting}
          />

          {/* Test-specific rules ONLY shown when Test Match is selected */}
          {format === 'TEST' && (
            <>
              <YesNoToggle
                label="Boundary out? (Test)"
                hint="Default: No"
                value={boundaryOut}
                onChange={setBoundaryOut}
              />
              <YesNoToggle
                label="Body out? (Test)"
                hint="Default: No"
                value={bodyOut}
                onChange={setBodyOut}
              />
              <YesNoToggle
                label="Running between wicket? (Test)"
                hint="Default: No"
                value={runningBetweenWicket}
                onChange={setRunningBetweenWicket}
              />
              <YesNoToggle
                label="One Drop One Hand (ODOH)? (Test)"
                hint="Default: No"
                value={odoh}
                onChange={setOdoh}
              />
            </>
          )}
        </div>
      </div>

      {/* 3. Teams & Players (with Identity DB rule) */}
      <div className="grid-2">
        {[
          {
            key: 'teamA',
            title: 'Team A',
            teamName: teamAName,
            setTeamName: setTeamAName,
            players: teamAPlayers,
            captainId: teamACaptainId,
            setCaptainId: setTeamACaptainId,
            newPlayer: newPlayerA,
            setNewPlayer: setNewPlayerA,
            dbPick: dbPickA,
            setDbPick: setDbPickA,
          },
          {
            key: 'teamB',
            title: 'Team B',
            teamName: teamBName,
            setTeamName: setTeamBName,
            players: teamBPlayers,
            captainId: teamBCaptainId,
            setCaptainId: setTeamBCaptainId,
            newPlayer: newPlayerB,
            setNewPlayer: setNewPlayerB,
            dbPick: dbPickB,
            setDbPick: setDbPickB,
          },
        ].map((t) => (
          <div className="card" key={t.key}>
            <div className="section-title">
              <Users size={18} color="#3b82f6" /> {t.title} Squad
            </div>
            <div className="form-group" style={{ marginBottom: '0.75rem' }}>
              <label className="form-label">{t.title} Name</label>
              <input
                type="text"
                className="input"
                value={t.teamName}
                onChange={(e) => t.setTeamName(e.target.value)}
                required
              />
            </div>

            {/* Pick from Player DB */}
            <div className="form-group" style={{ marginBottom: '0.75rem' }}>
              <label className="form-label">Select from Player Database</label>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <select
                  className="select"
                  value={t.dbPick}
                  onChange={(e) => {
                    t.setDbPick(e.target.value);
                    if (e.target.value) handlePickFromDB(t.key, e.target.value);
                  }}
                >
                  <option value="">-- Choose registered player --</option>
                  {playersDB.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.identity})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Create new inline */}
            <div className="card-subtle" style={{ marginBottom: '0.75rem' }}>
              <div className="form-label" style={{ marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <UserPlus size={14} /> Add New Player
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.45rem' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Player Name"
                  value={t.newPlayer.name}
                  onChange={(e) => t.setNewPlayer({ ...t.newPlayer, name: e.target.value })}
                />
                <input
                  type="text"
                  className="input"
                  placeholder="Identity (optional)"
                  value={t.newPlayer.identity}
                  onChange={(e) => t.setNewPlayer({ ...t.newPlayer, identity: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    addPlayerToTeam(t.key, t.newPlayer);
                    t.setNewPlayer({ name: '', identity: '' });
                  }}
                >
                  <Plus size={15} />
                </button>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                If Identity (e.g. @rohit_s14) is provided, player is saved to Player Tab DB. Leave blank to ignore in career DB.
              </div>
            </div>

            {/* Squad List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {t.players.length === 0 ? (
                <div style={{ color: 'var(--text-dim)', fontSize: '0.84rem', padding: '0.5rem 0' }}>
                  No players added yet (add at least 2).
                </div>
              ) : (
                t.players.map((p, idx) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.45rem 0.65rem',
                      borderRadius: 8,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                        #{idx + 1}
                      </span>
                      <div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: '0.72rem', color: p.identity ? '#6ee7b7' : 'var(--text-dim)' }}>
                          {p.identity ? `ID: ${p.identity} (Saved to DB)` : 'Guest (Not saved to DB)'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${t.captainId === p.id ? 'btn-gold' : ''}`}
                        title="Set as Captain"
                        onClick={() => t.setCaptainId(p.id)}
                      >
                        <Crown size={13} /> {t.captainId === p.id ? 'Capt' : ''}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removePlayer(t.key, p.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {/* 4. Toss */}
      <div className="card">
        <div className="section-title">3. Toss Result & Decision</div>
        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Toss Winner</label>
            <div className="subtabs" style={{ width: '100%' }}>
              <button
                type="button"
                className={`subtab ${tossWinnerKey === 'teamA' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTossWinnerKey('teamA')}
              >
                {teamAName || 'Team A'}
              </button>
              <button
                type="button"
                className={`subtab ${tossWinnerKey === 'teamB' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTossWinnerKey('teamB')}
              >
                {teamBName || 'Team B'}
              </button>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Elected To</label>
            <div className="subtabs" style={{ width: '100%' }}>
              <button
                type="button"
                className={`subtab ${tossDecision === 'BAT' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTossDecision('BAT')}
              >
                Bat First
              </button>
              <button
                type="button"
                className={`subtab ${tossDecision === 'BOWL' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setTossDecision('BOWL')}
              >
                Bowl First
              </button>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem', fontSize: '0.95rem' }}>
          <Play size={18} /> Create & Start Scoring Match
        </button>
      </div>
    </form>
  );
}
