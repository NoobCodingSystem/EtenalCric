import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  PlayCircle,
  PlusCircle,
  Users,
  Swords,
  Trophy,
  Lock,
  Unlock,
} from 'lucide-react';
import {
  loadDatabase,
  saveDatabase,
  isAdminSessionUnlocked,
  setAdminSessionUnlocked,
} from './utils/storage';
import { normalizeIdentity } from './utils/statsEngine';
import AdminModal from './components/AdminModal';
import DashboardView from './components/DashboardView';
import MatchesView from './components/MatchesView';
import MatchCreator from './components/MatchCreator';
import LiveMatchView from './components/LiveMatchView';
import PlayersView from './components/PlayersView';
import ClashesView from './components/ClashesView';
import TournamentsView from './components/TournamentsView';

export default function App() {
  const [db, setDb] = useState(() => loadDatabase());
  const [isAdmin, setIsAdmin] = useState(() => isAdminSessionUnlocked());
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const [tab, setTab] = useState('DASHBOARD'); // DASHBOARD | MATCHES | CREATE | PLAYERS | CLASHES | TOURNAMENTS
  const [activeMatchId, setActiveMatchId] = useState(null);
  const [selectedPlayerKey, setSelectedPlayerKey] = useState(null);
  const [presetTournament, setPresetTournament] = useState(null);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const handleUnlockAdmin = () => {
    setIsAdmin(true);
    setAdminSessionUnlocked(true);
  };

  const handleLockAdmin = () => {
    setIsAdmin(false);
    setAdminSessionUnlocked(false);
  };

  // Sync players with non-empty identities into playersDB (Section 1f)
  const mergeIdentifiedPlayers = (playersList, currentDB) => {
    const nextDB = [...currentDB];
    const existingKeys = new Set(nextDB.map((p) => normalizeIdentity(p.identity)));

    playersList.forEach((p) => {
      const idKey = normalizeIdentity(p.identity);
      if (idKey && !existingKeys.has(idKey)) {
        existingKeys.add(idKey);
        nextDB.push({
          id: `pdb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: p.name.trim(),
          identity: p.identity.trim(),
          role: p.role || 'All-Rounder',
        });
      }
    });
    return nextDB;
  };

  const handleCreateMatch = (matchObj) => {
    if (!isAdmin) {
      setAdminModalOpen(true);
      return;
    }
    const allMatchPlayers = [
      ...(matchObj.teamA?.players || []),
      ...(matchObj.teamB?.players || []),
    ];
    const nextPlayersDB = mergeIdentifiedPlayers(allMatchPlayers, db.playersDB);

    setDb({
      ...db,
      matches: [matchObj, ...db.matches],
      playersDB: nextPlayersDB,
    });
    setPresetTournament(null);
    setActiveMatchId(matchObj.id);
    setTab('MATCHES');
  };

  const handleUpdateMatch = (updatedMatch, newIdentifiedPlayer = null) => {
    if (!isAdmin) return;
    let nextPlayersDB = db.playersDB;
    if (newIdentifiedPlayer && newIdentifiedPlayer.identity) {
      nextPlayersDB = mergeIdentifiedPlayers([newIdentifiedPlayer], db.playersDB);
    }
    setDb({
      ...db,
      matches: db.matches.map((m) => (m.id === updatedMatch.id ? updatedMatch : m)),
      playersDB: nextPlayersDB,
    });
  };

  const handleDeleteMatch = (matchId) => {
    if (!isAdmin) return;
    setDb({
      ...db,
      matches: db.matches.filter((m) => m.id !== matchId),
    });
    setActiveMatchId(null);
  };

  const handleAddPlayerToDB = (playerObj) => {
    if (!isAdmin) return false;
    const key = normalizeIdentity(playerObj.identity);
    if (db.playersDB.some((p) => normalizeIdentity(p.identity) === key)) {
      alert('A player with this unique identity already exists in the database.');
      return false;
    }
    setDb({
      ...db,
      playersDB: [
        ...db.playersDB,
        {
          id: `pdb-${Date.now()}`,
          name: playerObj.name,
          identity: playerObj.identity,
          role: playerObj.role || 'All-Rounder',
        },
      ],
    });
    return true;
  };

  const handleCreateTournament = (tourObj) => {
    if (!isAdmin) return;
    setDb({
      ...db,
      tournaments: [tourObj, ...db.tournaments],
    });
  };

  const handleDeleteTournament = (tourId) => {
    if (!isAdmin) return;
    setDb({
      ...db,
      tournaments: db.tournaments.filter((t) => t.id !== tourId),
      matches: db.matches.map((m) =>
        m.tournamentId === tourId ? { ...m, tournamentId: null } : m
      ),
    });
  };

  const openMatch = (matchId) => {
    setActiveMatchId(matchId);
    setTab('MATCHES');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPlayer = (idKey) => {
    setSelectedPlayerKey(idKey);
    setTab('PLAYERS');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeMatch = activeMatchId
    ? db.matches.find((m) => m.id === activeMatchId)
    : null;

  const navItems = [
    { id: 'DASHBOARD', label: 'Home', icon: LayoutDashboard },
    { id: 'MATCHES', label: 'Matches', icon: PlayCircle },
    { id: 'CREATE', label: 'New Match', icon: PlusCircle },
    { id: 'PLAYERS', label: 'Players', icon: Users },
    { id: 'CLASHES', label: 'Clashes', icon: Swords },
    { id: 'TOURNAMENTS', label: 'Tournaments', icon: Trophy },
  ];

  return (
    <div>
      <header className="navbar">
        <div className="navbar-inner">
          <div
            className="brand"
            onClick={() => {
              setTab('DASHBOARD');
              setActiveMatchId(null);
            }}
          >
            <div className="brand-logo">GC</div>
            <div>
              <div className="brand-title">GullyCrick Pro</div>
              <div className="brand-sub">Scorer & Analytics</div>
            </div>
          </div>

          <nav className="nav-links">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`nav-tab ${tab === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setTab(item.id);
                    if (item.id !== 'MATCHES') setActiveMatchId(null);
                    if (item.id !== 'PLAYERS') setSelectedPlayerKey(null);
                  }}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="nav-actions">
            <button
              className={`btn btn-sm ${isAdmin ? 'btn-primary' : 'btn-gold'}`}
              onClick={() => setAdminModalOpen(true)}
            >
              {isAdmin ? <Unlock size={14} /> : <Lock size={14} />}
              {isAdmin ? 'Admin' : 'Viewer Mode'}
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        {tab === 'DASHBOARD' && (
          <DashboardView
            matches={db.matches}
            playersDB={db.playersDB}
            tournaments={db.tournaments}
            isAdmin={isAdmin}
            onOpenAdmin={() => setAdminModalOpen(true)}
            onNavigate={(nextTab) => {
              setActiveMatchId(null);
              setTab(nextTab);
            }}
            onOpenMatch={openMatch}
            onOpenPlayer={openPlayer}
          />
        )}

        {tab === 'MATCHES' &&
          (activeMatch ? (
            <LiveMatchView
              match={activeMatch}
              isAdmin={isAdmin}
              playersDB={db.playersDB}
              onOpenAdmin={() => setAdminModalOpen(true)}
              onUpdateMatch={handleUpdateMatch}
              onDeleteMatch={handleDeleteMatch}
              onBack={() => setActiveMatchId(null)}
              onNavigatePlayer={openPlayer}
            />
          ) : (
            <MatchesView
              matches={db.matches}
              tournaments={db.tournaments}
              isAdmin={isAdmin}
              onSelectMatch={openMatch}
              onNewMatch={() => setTab('CREATE')}
            />
          ))}

        {tab === 'CREATE' && (
          <MatchCreator
            isAdmin={isAdmin}
            onOpenAdmin={() => setAdminModalOpen(true)}
            playersDB={db.playersDB}
            matches={db.matches}
            tournaments={db.tournaments}
            presetTournament={presetTournament}
            onCreateMatch={handleCreateMatch}
          />
        )}

        {tab === 'PLAYERS' && (
          <PlayersView
            matches={db.matches}
            playersDB={db.playersDB}
            tournaments={db.tournaments}
            isAdmin={isAdmin}
            selectedPlayerKey={selectedPlayerKey}
            onSelectPlayerKey={setSelectedPlayerKey}
            onAddPlayerToDB={handleAddPlayerToDB}
            onOpenMatch={openMatch}
          />
        )}

        {tab === 'CLASHES' && (
          <ClashesView
            matches={db.matches}
            playersDB={db.playersDB}
            onOpenMatch={openMatch}
          />
        )}

        {tab === 'TOURNAMENTS' && (
          <TournamentsView
            tournaments={db.tournaments}
            matches={db.matches}
            isAdmin={isAdmin}
            onCreateTournament={handleCreateTournament}
            onDeleteTournament={handleDeleteTournament}
            onStartTournamentMatch={(tour) => {
              setPresetTournament(tour);
              setTab('CREATE');
            }}
            onOpenMatch={openMatch}
            onOpenPlayer={openPlayer}
          />
        )}
      </main>

      <AdminModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        isAdmin={isAdmin}
        onUnlock={handleUnlockAdmin}
        onLock={handleLockAdmin}
        db={db}
        onReplaceDb={(newDb) => setDb(newDb)}
      />
    </div>
  );
}
