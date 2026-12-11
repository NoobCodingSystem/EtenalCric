import { computeMatchSummary, formatOvers } from './cricketEngine.js';

export function normalizeIdentity(identity) {
  return (identity || '').trim().toLowerCase();
}

export function filterMatches(matches, filters = {}) {
  const { format = 'ALL', place = 'ALL', tournamentId = 'ALL' } = filters;
  return (matches || []).filter((m) => {
    if (format !== 'ALL' && m.format !== format) return false;
    if (place !== 'ALL' && (m.place || '').trim().toLowerCase() !== place.trim().toLowerCase()) {
      return false;
    }
    if (tournamentId !== 'ALL' && m.tournamentId !== tournamentId) return false;
    return true;
  });
}

export function getAllPlaces(matches) {
  const map = new Map();
  (matches || []).forEach((m) => {
    const p = (m.place || '').trim();
    if (p && !map.has(p.toLowerCase())) {
      map.set(p.toLowerCase(), p);
    }
  });
  return Array.from(map.values()).sort();
}

function getOverPhaseForInnings(overNumber, totalOversBowled, maxOvers) {
  const effectiveTotal = maxOvers || totalOversBowled || 1;
  if (effectiveTotal <= 2) {
    return overNumber === 1 ? 'Start Overs' : 'Death Over';
  }
  if (effectiveTotal <= 4) {
    if (overNumber === 1) return 'Start Overs';
    if (overNumber === effectiveTotal - 1) return 'Penultimate Over';
    if (overNumber === effectiveTotal) return 'Death Over';
    return 'Middle Overs';
  }
  const startCutoff = Math.max(2, Math.floor(effectiveTotal * 0.3));
  if (overNumber <= startCutoff) return 'Start Overs';
  if (overNumber === effectiveTotal) return 'Death Over';
  if (overNumber === effectiveTotal - 1) return 'Penultimate Over';
  return 'Middle Overs';
}

export function computePlayerAnalytics(matches, playersDB, filters = {}) {
  const filtered = filterMatches(matches, filters);
  const statsByIdentity = {};

  const initPlayerEntry = (idKey, name, identity) => {
    if (!statsByIdentity[idKey]) {
      statsByIdentity[idKey] = {
        idKey,
        name,
        identity,
        matchIdsSet: new Set(),
        sourceMatchesMap: {},
        batting: {
          matchesSet: new Set(),
          innings: 0,
          notOuts: 0,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          bRuns: 0,
          thirtyPlus: 0,
          fifties: 0,
          hundreds: 0,
          highestScore: 0,
          highestNotOut: false,
          wicketsFallen: 0,
          inningsLog: [],
          byPosition: {},
          ballPhase: {
            first10: { runs: 0, balls: 0, outs: 0 },
            after10: { runs: 0, balls: 0, outs: 0 },
          },
          overPhase: {
            start: { runs: 0, balls: 0, outs: 0 },
            middle: { runs: 0, balls: 0, outs: 0 },
            end: { runs: 0, balls: 0, outs: 0 },
          },
        },
        bowling: {
          matchesSet: new Set(),
          innings: 0,
          legalBalls: 0,
          runsGiven: 0,
          wickets: 0,
          maidens: 0,
          threeWktHauls: 0,
          fiveWktHauls: 0,
          bestWickets: -1,
          bestRuns: 9999,
          inningsLog: [],
          overPhase: {
            'Start Overs': { legalBalls: 0, runs: 0, wickets: 0 },
            'Middle Overs': { legalBalls: 0, runs: 0, wickets: 0 },
            'Penultimate Over': { legalBalls: 0, runs: 0, wickets: 0 },
            'Death Over': { legalBalls: 0, runs: 0, wickets: 0 },
          },
        },
        captaincy: {
          matches: 0,
          wins: 0,
          losses: 0,
          tiesOrDraws: 0,
          tossWins: 0,
          matchIdsSet: new Set(),
        },
      };
    }
    return statsByIdentity[idKey];
  };

  // Pre-seed from playersDB so registered players always appear
  (playersDB || []).forEach((p) => {
    const key = normalizeIdentity(p.identity);
    if (key) initPlayerEntry(key, p.name, p.identity);
  });

  filtered.forEach((match) => {
    const summary = computeMatchSummary(match);
    const matchInfo = {
      matchId: match.id,
      title: `${match.teamA.name} vs ${match.teamB.name}`,
      date: match.dateTime,
      place: match.place,
      format: match.format,
      resultText: summary.result?.marginText || (match.status === 'LIVE' ? 'Live Match' : 'In Progress'),
      scores: summary.computedInnings.map(
        (ci) => `${ci.battingTeam.name} ${ci.state.totalRuns}/${ci.state.wickets} (${ci.state.oversDisplay})`
      ),
    };

    const registerMatchLink = (entry) => {
      entry.matchIdsSet.add(match.id);
      entry.sourceMatchesMap[match.id] = matchInfo;
    };

    // Map match player IDs -> canonical identity key
    const matchPlayerToIdentity = {};
    [...(match.teamA?.players || []), ...(match.teamB?.players || [])].forEach((mp) => {
      const idKey = normalizeIdentity(mp.identity);
      if (idKey) {
        matchPlayerToIdentity[mp.id] = {
          idKey,
          name: mp.name,
          identity: mp.identity.trim(),
        };
        const entry = initPlayerEntry(idKey, mp.name, mp.identity.trim());
        registerMatchLink(entry);
      }
    });

    // Captaincy tracking (only if match completed or has result/toss)
    ['teamA', 'teamB'].forEach((teamKey) => {
      const team = match[teamKey];
      if (!team?.captainId) return;
      const capMeta = matchPlayerToIdentity[team.captainId];
      if (!capMeta) return;
      const entry = initPlayerEntry(capMeta.idKey, capMeta.name, capMeta.identity);
      registerMatchLink(entry);
      if (!entry.captaincy.matchIdsSet.has(match.id)) {
        entry.captaincy.matchIdsSet.add(match.id);
        entry.captaincy.matches += 1;
        if (match.toss?.winnerKey === teamKey) {
          entry.captaincy.tossWins += 1;
        }
        if (summary.result) {
          if (summary.result.isTie || summary.result.isDraw) {
            entry.captaincy.tiesOrDraws += 1;
          } else if (summary.result.winnerKey === teamKey) {
            entry.captaincy.wins += 1;
          } else if (summary.result.loserKey === teamKey) {
            entry.captaincy.losses += 1;
          }
        }
      }
    });

    // Process each innings
    summary.computedInnings.forEach((ci) => {
      const { state, innings } = ci;
      const totalOversInInnings = state.oversHistory.length || 1;
      const maxOvers = state.maxOvers;

      // Batting innings stats
      state.batsmenStats.forEach((bs) => {
        const meta = matchPlayerToIdentity[bs.playerId];
        if (!meta) return; // Ignore players without identity!
        const entry = initPlayerEntry(meta.idKey, meta.name, meta.identity);
        registerMatchLink(entry);
        const bat = entry.batting;
        bat.matchesSet.add(match.id);
        bat.innings += 1;
        if (!bs.isOut) bat.notOuts += 1;
        else bat.wicketsFallen += 1;

        bat.runs += bs.runs;
        bat.balls += bs.balls;
        bat.fours += bs.fours;
        bat.sixes += bs.sixes;
        bat.bRuns += bs.bRuns;

        if (bs.runs >= 30) bat.thirtyPlus += 1;
        if (bs.runs >= 50 && bs.runs < 100) bat.fifties += 1;
        if (bs.runs >= 100) bat.hundreds += 1;

        if (
          bs.runs > bat.highestScore ||
          (bs.runs === bat.highestScore && !bs.isOut && !bat.highestNotOut)
        ) {
          bat.highestScore = bs.runs;
          bat.highestNotOut = !bs.isOut;
        }

        bat.inningsLog.push({
          matchId: match.id,
          matchTitle: matchInfo.title,
          date: match.dateTime,
          place: match.place,
          format: match.format,
          runs: bs.runs,
          balls: bs.balls,
          isOut: bs.isOut,
          sr: bs.sr,
          positionLabel: bs.positionLabel,
        });

        // Position split
        const pos = bs.positionLabel;
        if (!bat.byPosition[pos]) {
          bat.byPosition[pos] = { position: pos, innings: 0, runs: 0, balls: 0, outs: 0 };
        }
        bat.byPosition[pos].innings += 1;
        bat.byPosition[pos].runs += bs.runs;
        bat.byPosition[pos].balls += bs.balls;
        if (bs.isOut) bat.byPosition[pos].outs += 1;
      });

      // Bowling innings stats
      state.bowlersStats.forEach((bw) => {
        const meta = matchPlayerToIdentity[bw.playerId];
        if (!meta) return;
        const entry = initPlayerEntry(meta.idKey, meta.name, meta.identity);
        registerMatchLink(entry);
        const bowl = entry.bowling;
        bowl.matchesSet.add(match.id);
        bowl.innings += 1;
        bowl.legalBalls += bw.legalBalls;
        bowl.runsGiven += bw.runs;
        bowl.wickets += bw.wickets;
        bowl.maidens += bw.maidens;
        if (bw.wickets >= 3 && bw.wickets < 5) bowl.threeWktHauls += 1;
        if (bw.wickets >= 5) bowl.fiveWktHauls += 1;

        if (
          bw.wickets > bowl.bestWickets ||
          (bw.wickets === bowl.bestWickets && bw.runs < bowl.bestRuns)
        ) {
          bowl.bestWickets = bw.wickets;
          bowl.bestRuns = bw.runs;
        }

        bowl.inningsLog.push({
          matchId: match.id,
          matchTitle: matchInfo.title,
          date: match.dateTime,
          place: match.place,
          format: match.format,
          overs: bw.oversDisplay,
          runs: bw.runs,
          wickets: bw.wickets,
          economy: bw.economy,
        });
      });

      // Ball-by-ball dynamic splits (First 10 vs After 10, Over phases for bat & bowl)
      state.enrichedBalls.forEach((ball) => {
        const strikerMeta = matchPlayerToIdentity[ball.strikerId];
        const bowlerMeta = matchPlayerToIdentity[ball.bowlerId];
        const phaseLabel = getOverPhaseForInnings(
          ball.overNumber,
          totalOversInInnings,
          maxOvers
        );

        if (strikerMeta && ball.isLegal) {
          const entry = statsByIdentity[strikerMeta.idKey];
          const bat = entry.batting;
          const ballBucket =
            ball.batsmanBallNumberBefore < 10 ? bat.ballPhase.first10 : bat.ballPhase.after10;
          ballBucket.balls += 1;
          ballBucket.runs += ball.batRunsAdded;
          if (ball.isWicket && ball.outBatsmanId === ball.strikerId) {
            ballBucket.outs += 1;
          }

          const batOverKey =
            phaseLabel === 'Start Overs'
              ? 'start'
              : phaseLabel === 'Middle Overs'
              ? 'middle'
              : 'end';
          bat.overPhase[batOverKey].balls += 1;
          bat.overPhase[batOverKey].runs += ball.batRunsAdded;
          if (ball.isWicket && ball.outBatsmanId === ball.strikerId) {
            bat.overPhase[batOverKey].outs += 1;
          }
        }

        // If Run Out happened to non-striker, still count dismissal in phase for non-striker
        if (ball.isWicket && ball.outBatsmanId && ball.outBatsmanId !== ball.strikerId) {
          const nonStrikerMeta = matchPlayerToIdentity[ball.outBatsmanId];
          if (nonStrikerMeta) {
            const nsEntry = statsByIdentity[nonStrikerMeta.idKey];
            const batOverKey =
              phaseLabel === 'Start Overs'
                ? 'start'
                : phaseLabel === 'Middle Overs'
                ? 'middle'
                : 'end';
            nsEntry.batting.overPhase[batOverKey].outs += 1;
          }
        }

        if (bowlerMeta) {
          const entry = statsByIdentity[bowlerMeta.idKey];
          const bwBucket = entry.bowling.overPhase[phaseLabel];
          if (bwBucket) {
            if (ball.isLegal) bwBucket.legalBalls += 1;
            bwBucket.runs += ball.runsAdded;
            if (ball.isWicket && ball.outType !== 'Run Out') {
              bwBucket.wickets += 1;
            }
          }
        }
      });
    });
  });

  // Finalize computed averages, strike rates, percentages
  const players = Object.values(statsByIdentity).map((p) => {
    const b = p.batting;
    const bw = p.bowling;
    const c = p.captaincy;

    const batAvg =
      b.wicketsFallen > 0
        ? Number((b.runs / b.wicketsFallen).toFixed(2))
        : b.runs > 0
        ? b.runs
        : 0;
    const batSR = b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0;

    const bowlOversDec = bw.legalBalls / 6;
    const bowlAvg =
      bw.wickets > 0 ? Number((bw.runsGiven / bw.wickets).toFixed(2)) : 0;
    const bowlSR =
      bw.wickets > 0 ? Number((bw.legalBalls / bw.wickets).toFixed(1)) : 0;
    const bowlEcon =
      bowlOversDec > 0 ? Number((bw.runsGiven / bowlOversDec).toFixed(2)) : 0;

    const capWinPct =
      c.matches > 0 ? Number(((c.wins / c.matches) * 100).toFixed(1)) : 0;
    const capTossPct =
      c.matches > 0 ? Number(((c.tossWins / c.matches) * 100).toFixed(1)) : 0;

    const formatBatSplit = (s) => ({
      ...s,
      avg: s.outs > 0 ? Number((s.runs / s.outs).toFixed(2)) : s.runs,
      sr: s.balls > 0 ? Number(((s.runs / s.balls) * 100).toFixed(1)) : 0,
    });

    const formatBowlSplit = (label, s) => {
      const ov = s.legalBalls / 6;
      return {
        phase: label,
        legalBalls: s.legalBalls,
        oversDisplay: formatOvers(s.legalBalls),
        runs: s.runs,
        wickets: s.wickets,
        economy: ov > 0 ? Number((s.runs / ov).toFixed(2)) : 0,
        sr: s.wickets > 0 ? Number((s.legalBalls / s.wickets).toFixed(1)) : 0,
      };
    };

    return {
      idKey: p.idKey,
      name: p.name,
      identity: p.identity,
      totalMatches: p.matchIdsSet.size,
      sourceMatches: Object.values(p.sourceMatchesMap).sort(
        (a, b2) => new Date(b2.date) - new Date(a.date)
      ),
      batting: {
        ...b,
        matches: b.matchesSet.size,
        average: batAvg,
        averageDisplay:
          b.wicketsFallen > 0
            ? (b.runs / b.wicketsFallen).toFixed(2)
            : b.runs > 0
            ? `${b.runs}*`
            : '0.00',
        strikeRate: batSR,
        highestDisplay: b.innings > 0 ? `${b.highestScore}${b.highestNotOut ? '*' : ''}` : '-',
        positionSplits: Object.values(b.byPosition).map(formatBatSplit),
        ballPhaseSplits: [
          { label: 'First 10 Balls', ...formatBatSplit(b.ballPhase.first10) },
          { label: 'After 10 Balls', ...formatBatSplit(b.ballPhase.after10) },
        ],
        overPhaseSplits: [
          { label: 'Start Overs', ...formatBatSplit(b.overPhase.start) },
          { label: 'Middle Overs', ...formatBatSplit(b.overPhase.middle) },
          { label: 'End / Death Overs', ...formatBatSplit(b.overPhase.end) },
        ],
      },
      bowling: {
        ...bw,
        matches: bw.matchesSet.size,
        oversDisplay: formatOvers(bw.legalBalls),
        average: bowlAvg,
        strikeRate: bowlSR,
        economy: bowlEcon,
        bestDisplay: bw.bestWickets >= 0 ? `${bw.bestWickets}/${bw.bestRuns}` : '-',
        overPhaseSplits: [
          formatBowlSplit('Start Overs', bw.overPhase['Start Overs']),
          formatBowlSplit('Middle Overs', bw.overPhase['Middle Overs']),
          formatBowlSplit('Penultimate Over', bw.overPhase['Penultimate Over']),
          formatBowlSplit('Death Over', bw.overPhase['Death Over']),
        ],
      },
      captaincy: {
        ...c,
        winPct: capWinPct,
        tossWinPct: capTossPct,
      },
    };
  });

  return players;
}

export function computePlayerClash(matches, idKeyA, idKeyB, filters = {}) {
  const filtered = filterMatches(matches, filters);
  const keyA = normalizeIdentity(idKeyA);
  const keyB = normalizeIdentity(idKeyB);

  const createMatchup = () => ({
    balls: 0,
    runs: 0,
    dots: 0,
    fours: 0,
    sixes: 0,
    bRuns: 0,
    outs: 0,
    wides: 0,
    noballs: 0,
    matches: [],
  });

  const aVsB = createMatchup(); // A batting vs B bowling
  const bVsA = createMatchup(); // B batting vs A bowling

  filtered.forEach((match) => {
    const summary = computeMatchSummary(match);
    const idMap = {};
    [...(match.teamA?.players || []), ...(match.teamB?.players || [])].forEach((p) => {
      const k = normalizeIdentity(p.identity);
      if (k) idMap[p.id] = k;
    });

    let mAB = { runs: 0, balls: 0, outs: 0, fours: 0, sixes: 0 };
    let mBA = { runs: 0, balls: 0, outs: 0, fours: 0, sixes: 0 };
    let playedAB = false;
    let playedBA = false;

    summary.computedInnings.forEach((ci) => {
      ci.state.enrichedBalls.forEach((ball) => {
        const sKey = idMap[ball.strikerId];
        const bKey = idMap[ball.bowlerId];

        const recordBall = (target, mTarget) => {
          if (ball.kind === 'WIDE') {
            target.wides += 1;
            return;
          }
          if (ball.kind === 'NO_BALL') {
            target.noballs += 1;
            return;
          }
          target.balls += 1;
          mTarget.balls += 1;
          target.runs += ball.batRunsAdded;
          mTarget.runs += ball.batRunsAdded;
          if (ball.batRunsAdded === 0 && !ball.isWicket) target.dots += 1;
          if (ball.kind === 'RUN' && ball.runs === 4) {
            target.fours += 1;
            mTarget.fours += 1;
          }
          if (ball.kind === 'RUN' && ball.runs === 6) {
            target.sixes += 1;
            mTarget.sixes += 1;
          }
          if (ball.kind === 'BY_RUN') {
            target.bRuns += ball.batRunsAdded;
          }
          if (ball.isWicket && ball.outType !== 'Run Out' && ball.outBatsmanId === ball.strikerId) {
            target.outs += 1;
            mTarget.outs += 1;
          }
        };

        if (sKey === keyA && bKey === keyB) {
          playedAB = true;
          recordBall(aVsB, mAB);
        } else if (sKey === keyB && bKey === keyA) {
          playedBA = true;
          recordBall(bVsA, mBA);
        }
      });
    });

    const baseMatchLink = {
      matchId: match.id,
      title: `${match.teamA.name} vs ${match.teamB.name}`,
      date: match.dateTime,
      place: match.place,
      format: match.format,
      resultText: summary.result?.marginText || 'In Progress',
    };

    if (playedAB) aVsB.matches.push({ ...baseMatchLink, ...mAB });
    if (playedBA) bVsA.matches.push({ ...baseMatchLink, ...mBA });
  });

  const finalize = (m) => ({
    ...m,
    sr: m.balls > 0 ? Number(((m.runs / m.balls) * 100).toFixed(1)) : 0,
    avg: m.outs > 0 ? Number((m.runs / m.outs).toFixed(2)) : m.runs > 0 ? `${m.runs}*` : '0.00',
  });

  return {
    aBattingVsB: finalize(aVsB),
    bBattingVsA: finalize(bVsA),
  };
}

export function computeCaptainClash(matches, capKeyA, capKeyB, filters = {}) {
  const filtered = filterMatches(matches, filters);
  const keyA = normalizeIdentity(capKeyA);
  const keyB = normalizeIdentity(capKeyB);

  let totalMatches = 0;
  let winsA = 0;
  let winsB = 0;
  let tiesOrDraws = 0;
  let tossA = 0;
  let tossB = 0;
  const clashMatches = [];

  filtered.forEach((match) => {
    const idMap = {};
    [...(match.teamA?.players || []), ...(match.teamB?.players || [])].forEach((p) => {
      const k = normalizeIdentity(p.identity);
      if (k) idMap[p.id] = k;
    });

    const teamACap = idMap[match.teamA?.captainId];
    const teamBCap = idMap[match.teamB?.captainId];

    let capATeamKey = null;
    let capBTeamKey = null;
    if (teamACap === keyA && teamBCap === keyB) {
      capATeamKey = 'teamA';
      capBTeamKey = 'teamB';
    } else if (teamACap === keyB && teamBCap === keyA) {
      capATeamKey = 'teamB';
      capBTeamKey = 'teamA';
    }

    if (!capATeamKey) return;

    const summary = computeMatchSummary(match);
    totalMatches += 1;
    if (match.toss?.winnerKey === capATeamKey) tossA += 1;
    if (match.toss?.winnerKey === capBTeamKey) tossB += 1;

    if (summary.result) {
      if (summary.result.isTie || summary.result.isDraw) tiesOrDraws += 1;
      else if (summary.result.winnerKey === capATeamKey) winsA += 1;
      else if (summary.result.winnerKey === capBTeamKey) winsB += 1;
    }

    clashMatches.push({
      matchId: match.id,
      title: `${match.teamA.name} vs ${match.teamB.name}`,
      date: match.dateTime,
      place: match.place,
      format: match.format,
      capATeam: match[capATeamKey].name,
      capBTeam: match[capBTeamKey].name,
      tossWinner: match.toss?.winnerKey ? match[match.toss.winnerKey].name : '-',
      resultText: summary.result?.marginText || 'In Progress',
    });
  });

  return {
    totalMatches,
    winsA,
    winsB,
    tiesOrDraws,
    tossA,
    tossB,
    winPctA: totalMatches > 0 ? Number(((winsA / totalMatches) * 100).toFixed(1)) : 0,
    winPctB: totalMatches > 0 ? Number(((winsB / totalMatches) * 100).toFixed(1)) : 0,
    matches: clashMatches,
  };
}

export function computeTournamentStandings(tournament, matches) {
  const tMatches = (matches || []).filter((m) => m.tournamentId === tournament.id);
  const groups = tournament.groups && tournament.groups.length > 0
    ? tournament.groups
    : [{ name: 'League Table', teams: tournament.teams || [] }];

  const standingsByGroup = groups.map((group) => {
    const table = {};
    (group.teams || []).forEach((teamName) => {
      table[teamName] = {
        teamName,
        played: 0,
        won: 0,
        lost: 0,
        tiedOrDrawn: 0,
        points: 0,
        runsFor: 0,
        oversFacedBalls: 0,
        runsAgainst: 0,
        oversBowledBalls: 0,
      };
    });

    tMatches.forEach((match) => {
      // Only group-stage matches or non-playoff matches count toward group points table (or include all if stage is Group/League)
      const isPlayoff = ['Quarter-Final', 'Semi-Final', 'Eliminator', 'Qualifier', 'Final'].includes(
        match.tournamentStage
      );
      if (isPlayoff) return;
      if (group.name !== 'League Table' && match.tournamentGroup && match.tournamentGroup !== group.name) {
        return;
      }

      const summary = computeMatchSummary(match);
      if (!summary.result) return;

      const tA = match.teamA.name;
      const tB = match.teamB.name;
      if (!table[tA] && !table[tB]) return;

      const ensure = (name) => {
        if (!table[name]) {
          table[name] = {
            teamName: name,
            played: 0,
            won: 0,
            lost: 0,
            tiedOrDrawn: 0,
            points: 0,
            runsFor: 0,
            oversFacedBalls: 0,
            runsAgainst: 0,
            oversBowledBalls: 0,
          };
        }
        return table[name];
      };

      const rowA = ensure(tA);
      const rowB = ensure(tB);
      rowA.played += 1;
      rowB.played += 1;

      if (summary.result.isTie || summary.result.isDraw) {
        rowA.tiedOrDrawn += 1;
        rowB.tiedOrDrawn += 1;
        rowA.points += 1;
        rowB.points += 1;
      } else if (summary.result.winnerKey === 'teamA') {
        rowA.won += 1;
        rowB.lost += 1;
        rowA.points += 2;
      } else if (summary.result.winnerKey === 'teamB') {
        rowB.won += 1;
        rowA.lost += 1;
        rowB.points += 2;
      }

      // NRR accumulation
      summary.computedInnings.forEach((ci) => {
        const batName = ci.battingTeam.name;
        const bowlName = ci.bowlingTeam.name;
        const isAllOutLimited =
          match.format === 'LIMITED_OVER' && ci.state.endReason === 'ALL_OUT';
        const effectiveBalls = isAllOutLimited
          ? (ci.state.maxOvers || 6) * 6
          : ci.state.legalBalls;

        if (table[batName]) {
          table[batName].runsFor += ci.state.totalRuns;
          table[batName].oversFacedBalls += effectiveBalls;
        }
        if (table[bowlName]) {
          table[bowlName].runsAgainst += ci.state.totalRuns;
          table[bowlName].oversBowledBalls += effectiveBalls;
        }
      });
    });

    const rows = Object.values(table)
      .map((r) => {
        const rateFor = r.oversFacedBalls > 0 ? r.runsFor / (r.oversFacedBalls / 6) : 0;
        const rateAgainst =
          r.oversBowledBalls > 0 ? r.runsAgainst / (r.oversBowledBalls / 6) : 0;
        const nrr =
          r.oversFacedBalls > 0 || r.oversBowledBalls > 0
            ? Number((rateFor - rateAgainst).toFixed(3))
            : 0;
        return { ...r, nrr };
      })
      .sort((a, b) => b.points - a.points || b.nrr - a.nrr || b.won - a.won);

    return {
      groupName: group.name,
      rows,
    };
  });

  // Tournament top scorers & wicket takers
  const tPlayers = computePlayerAnalytics(tMatches, [], { tournamentId: tournament.id });
  const topScorers = [...tPlayers]
    .filter((p) => p.batting.runs > 0)
    .sort((a, b) => b.batting.runs - a.batting.runs)
    .slice(0, 5);
  const topWicketTakers = [...tPlayers]
    .filter((p) => p.bowling.wickets > 0)
    .sort((a, b) => b.bowling.wickets - a.bowling.wickets || a.bowling.runsGiven - b.bowling.runsGiven)
    .slice(0, 5);

  return {
    standingsByGroup,
    matches: tMatches,
    topScorers,
    topWicketTakers,
  };
}
