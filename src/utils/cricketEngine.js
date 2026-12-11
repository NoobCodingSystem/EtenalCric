export const OUT_TYPES_BASE = [
  'Bowled',
  'Catch out',
  'Run Out',
  'Played Down',
  'Stumped out',
];

export const CONDITIONAL_OUT_TYPES = [
  { type: 'LBW', ruleKey: 'lbw', formats: ['LIMITED_OVER', 'TEST'] },
  { type: 'Body out', ruleKey: 'bodyOut', formats: ['TEST'] },
  { type: 'Boundary out', ruleKey: 'boundaryOut', formats: ['TEST'] },
  { type: 'ODOH', ruleKey: 'odoh', formats: ['TEST'] },
];

export function getAvailableOutTypes(rules, format) {
  const extras = CONDITIONAL_OUT_TYPES.filter(
    (item) => item.formats.includes(format) && Boolean(rules?.[item.ruleKey])
  ).map((item) => item.type);
  return [...OUT_TYPES_BASE, ...extras];
}

export function formatOvers(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function ballsToDecimalOvers(legalBalls) {
  return legalBalls / 6;
}

export function getBattingPositionLabel(orderIndex) {
  if (orderIndex === 0) return '1st Opener';
  if (orderIndex === 1) return '2nd Opener';
  return `${orderIndex - 1} Down`;
}

export function getEffectiveMaxWickets(match, innings, battingSquad) {
  const squadSize = battingSquad?.length || 11;
  const allowLastMan = Boolean(match.rules?.lastManBatting);
  const absoluteCap = allowLastMan ? squadSize : Math.max(1, squadSize - 1);

  if (match.format === 'TEST') {
    const configured =
      innings.adjustedMaxWickets ?? match.rules?.testWickets ?? 10;
    return Math.max(1, Math.min(configured, absoluteCap));
  }
  // Limited Over: default squad wickets
  const configured = innings.adjustedMaxWickets ?? absoluteCap;
  return Math.max(1, Math.min(configured, absoluteCap));
}

export function getEffectiveMaxOvers(match, innings) {
  if (match.format === 'TEST') return null;
  return Math.max(1, innings.adjustedOvers ?? match.rules?.overs ?? 6);
}

export function computeInningsState(innings, match, battingSquad = [], bowlingSquad = []) {
  const rules = match.rules || {};
  const maxOvers = getEffectiveMaxOvers(match, innings);
  const maxWickets = getEffectiveMaxWickets(match, innings, battingSquad);

  const playerMap = {};
  [...battingSquad, ...bowlingSquad].forEach((p) => {
    playerMap[p.id] = p;
  });

  const batsmenMap = {};
  const battingOrder = [];
  const ensureBatsman = (pid) => {
    if (!pid) return null;
    if (!batsmenMap[pid]) {
      const p = playerMap[pid] || { id: pid, name: 'Unknown', identity: '' };
      batsmenMap[pid] = {
        playerId: pid,
        name: p.name,
        identity: p.identity || '',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        bRuns: 0,
        isOut: false,
        outType: null,
        bowlerId: null,
        fielderName: '',
        dismissalText: 'not out',
        orderIndex: battingOrder.length,
        positionLabel: getBattingPositionLabel(battingOrder.length),
      };
      battingOrder.push(pid);
    }
    return batsmenMap[pid];
  };

  const bowlersMap = {};
  const bowlingOrder = [];
  const ensureBowler = (pid) => {
    if (!pid) return null;
    if (!bowlersMap[pid]) {
      const p = playerMap[pid] || { id: pid, name: 'Unknown', identity: '' };
      bowlersMap[pid] = {
        playerId: pid,
        name: p.name,
        identity: p.identity || '',
        legalBalls: 0,
        runs: 0,
        wickets: 0,
        maidens: 0,
        wides: 0,
        noballs: 0,
        wideEvents: 0,
        noBallEvents: 0,
      };
      bowlingOrder.push(pid);
    }
    return bowlersMap[pid];
  };

  let strikerId = innings.initialStrikerId || null;
  let nonStrikerId = innings.initialNonStrikerId || null;
  let currentBowlerId = innings.initialBowlerId || null;

  if (strikerId) ensureBatsman(strikerId);
  if (nonStrikerId) ensureBatsman(nonStrikerId);
  if (currentBowlerId) ensureBowler(currentBowlerId);

  let totalRuns = 0;
  let wickets = 0;
  let legalBalls = 0;
  let wideRuns = 0;
  let noBallRuns = 0;
  let wideCount = 0;
  let noBallCount = 0;

  const fallOfWickets = [];
  const oversHistory = [];
  let currentOverIndex = 0;
  let currentOverLegalBalls = 0;
  let currentOverRuns = 0;
  let currentOverBowlerId = currentBowlerId;

  const getOrCreateOver = (overIdx, bowlerId) => {
    if (!oversHistory[overIdx]) {
      oversHistory[overIdx] = {
        overNumber: overIdx + 1,
        bowlerId,
        bowlerName: playerMap[bowlerId]?.name || 'Bowler',
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        balls: [],
      };
    }
    return oversHistory[overIdx];
  };

  let needsNewBatsman = false;
  let needsNewBowler = false;
  let isOverJustCompleted = false;
  let endReason = null;

  const balls = innings.balls || [];
  const enrichedBalls = [];

  for (let i = 0; i < balls.length; i++) {
    const ball = balls[i];

    if (ball.overrideStrikerId) {
      strikerId = ball.overrideStrikerId;
      ensureBatsman(strikerId);
    }
    if (ball.overrideNonStrikerId !== undefined) {
      nonStrikerId = ball.overrideNonStrikerId;
      if (nonStrikerId) ensureBatsman(nonStrikerId);
    }
    if (ball.overrideBowlerId) {
      currentBowlerId = ball.overrideBowlerId;
      ensureBowler(currentBowlerId);
    }

    const activeStriker = ensureBatsman(strikerId);
    const activeBowler = ensureBowler(currentBowlerId);
    const overRecord = getOrCreateOver(currentOverIndex, currentBowlerId);
    if (!overRecord.bowlerId && currentBowlerId) {
      overRecord.bowlerId = currentBowlerId;
      overRecord.bowlerName = playerMap[currentBowlerId]?.name || 'Bowler';
    }
    currentOverBowlerId = currentBowlerId;

    const ballSnapshot = {
      ...ball,
      ballIndex: i,
      overNumber: currentOverIndex + 1,
      ballInOver: currentOverLegalBalls + (ball.kind === 'WIDE' || ball.kind === 'NO_BALL' ? 0 : 1),
      strikerId,
      nonStrikerId,
      bowlerId: currentBowlerId,
      batsmanBallNumberBefore: activeStriker ? activeStriker.balls : 0,
      inningsLegalBallsBefore: legalBalls,
      runsAdded: 0,
      batRunsAdded: 0,
      isLegal: ball.kind !== 'WIDE' && ball.kind !== 'NO_BALL',
      isWicket: ball.kind === 'WICKET',
      chipLabel: '',
    };

    isOverJustCompleted = false;

    if (ball.kind === 'WIDE') {
      const r = rules.wideGivesRun ? 1 : 0;
      totalRuns += r;
      wideRuns += r;
      wideCount += 1;
      currentOverRuns += r;
      overRecord.runs += r;
      if (activeBowler) {
        activeBowler.runs += r;
        activeBowler.wides += r;
        activeBowler.wideEvents += 1;
      }
      ballSnapshot.runsAdded = r;
      ballSnapshot.chipLabel = r > 0 ? 'Wd' : 'Wd(0)';
    } else if (ball.kind === 'NO_BALL') {
      const r = rules.noBallGivesRun ? 1 : 0;
      totalRuns += r;
      noBallRuns += r;
      noBallCount += 1;
      currentOverRuns += r;
      overRecord.runs += r;
      if (activeBowler) {
        activeBowler.runs += r;
        activeBowler.noballs += r;
        activeBowler.noBallEvents += 1;
      }
      ballSnapshot.runsAdded = r;
      ballSnapshot.chipLabel = r > 0 ? 'NB' : 'NB(0)';
    } else if (ball.kind === 'BY_RUN') {
      const r = Number(ball.runs) || 1;
      totalRuns += r;
      legalBalls += 1;
      currentOverLegalBalls += 1;
      currentOverRuns += r;
      overRecord.runs += r;
      overRecord.legalBalls += 1;
      if (activeStriker) {
        activeStriker.runs += r;
        activeStriker.balls += 1;
        activeStriker.bRuns += r;
      }
      if (activeBowler) {
        activeBowler.legalBalls += 1;
        activeBowler.runs += r;
      }
      ballSnapshot.runsAdded = r;
      ballSnapshot.batRunsAdded = r;
      ballSnapshot.chipLabel = `B${r}`;
      // Rule 3e: By runs add to batsman & team, batsman side does NOT change!
    } else if (ball.kind === 'RUN') {
      const r = Number(ball.runs) || 0;
      totalRuns += r;
      legalBalls += 1;
      currentOverLegalBalls += 1;
      currentOverRuns += r;
      overRecord.runs += r;
      overRecord.legalBalls += 1;
      if (activeStriker) {
        activeStriker.runs += r;
        activeStriker.balls += 1;
        if (r === 4) activeStriker.fours += 1;
        if (r === 6) activeStriker.sixes += 1;
      }
      if (activeBowler) {
        activeBowler.legalBalls += 1;
        activeBowler.runs += r;
      }
      ballSnapshot.runsAdded = r;
      ballSnapshot.batRunsAdded = r;
      ballSnapshot.chipLabel = String(r);

      if (r % 2 === 1 && nonStrikerId) {
        const temp = strikerId;
        strikerId = nonStrikerId;
        nonStrikerId = temp;
      }
    } else if (ball.kind === 'WICKET') {
      const r = Number(ball.runs) || 0;
      totalRuns += r;
      legalBalls += 1;
      currentOverLegalBalls += 1;
      currentOverRuns += r;
      overRecord.runs += r;
      overRecord.legalBalls += 1;
      overRecord.wickets += 1;
      wickets += 1;

      if (activeStriker) {
        activeStriker.balls += 1;
        if (r > 0) activeStriker.runs += r;
      }
      if (activeBowler) {
        activeBowler.legalBalls += 1;
        activeBowler.runs += r;
        if (ball.outType !== 'Run Out') {
          activeBowler.wickets += 1;
        }
      }

      let outPid = ball.outBatsmanId || strikerId;
      if (outPid !== strikerId && outPid !== nonStrikerId) {
        outPid = strikerId;
      }
      const outBatsman = ensureBatsman(outPid);
      if (outBatsman) {
        outBatsman.isOut = true;
        outBatsman.outType = ball.outType || 'Bowled';
        outBatsman.bowlerId = ball.outType === 'Run Out' ? null : currentBowlerId;
        outBatsman.fielderName = ball.fielderName || '';
        const bName = playerMap[currentBowlerId]?.name || 'Bowler';
        if (outBatsman.outType === 'Bowled') {
          outBatsman.dismissalText = `b ${bName}`;
        } else if (outBatsman.outType === 'Catch out') {
          outBatsman.dismissalText = ball.fielderName
            ? `c ${ball.fielderName} b ${bName}`
            : `c & b ${bName}`;
        } else if (outBatsman.outType === 'Stumped out') {
          outBatsman.dismissalText = ball.fielderName
            ? `st ${ball.fielderName} b ${bName}`
            : `st b ${bName}`;
        } else if (outBatsman.outType === 'Run Out') {
          outBatsman.dismissalText = ball.fielderName
            ? `run out (${ball.fielderName})`
            : 'run out';
        } else {
          outBatsman.dismissalText = `${outBatsman.outType} b ${bName}`;
        }

        fallOfWickets.push({
          wicketNumber: wickets,
          score: totalRuns,
          over: formatOvers(legalBalls),
          batsmanId: outPid,
          batsmanName: outBatsman.name,
        });
      }

      ballSnapshot.outBatsmanId = outPid;
      ballSnapshot.runsAdded = r;
      ballSnapshot.chipLabel = r > 0 ? `W+${r}` : 'W';

      // Replace dismissed batsman
      const nextBat =
        ball.nextBatsmanId && !batsmenMap[ball.nextBatsmanId]?.isOut
          ? ball.nextBatsmanId
          : null;

      if (outPid === strikerId) {
        strikerId = nextBat;
        if (strikerId) ensureBatsman(strikerId);
      } else if (outPid === nonStrikerId) {
        nonStrikerId = nextBat;
        if (nonStrikerId) ensureBatsman(nonStrikerId);
      }

      // If striker is empty but non-striker remains (e.g. last man batting)
      if (!strikerId && nonStrikerId) {
        strikerId = nonStrikerId;
        nonStrikerId = null;
      }

      // Check if we still need a batsman
      const squadRemaining = battingSquad.filter(
        (p) => p.id !== strikerId && p.id !== nonStrikerId && !batsmenMap[p.id]?.isOut
      );
      const reachedMaxWickets = wickets >= maxWickets;
      if (!reachedMaxWickets && !nonStrikerId && squadRemaining.length > 0 && !nextBat) {
        // Wait for user to pick next batsman (unless only 1 player was left for lastManBatting)
        if (!strikerId || (squadRemaining.length > 0 && !rules.lastManBatting)) {
          needsNewBatsman = true;
        } else if (strikerId && !nonStrikerId && squadRemaining.length > 0) {
          needsNewBatsman = true;
        }
      } else if (!reachedMaxWickets && !strikerId && squadRemaining.length > 0) {
        needsNewBatsman = true;
      }
    }

    overRecord.balls.push(ballSnapshot);
    enrichedBalls.push(ballSnapshot);

    // Check target chased or all out
    const targetReached =
      innings.target !== null &&
      innings.target !== undefined &&
      totalRuns >= innings.target;
    const allOut = wickets >= maxWickets;

    // Over completion check
    if (currentOverLegalBalls === 6) {
      if (currentOverRuns === 0 && activeBowler) {
        activeBowler.maidens += 1;
      }
      isOverJustCompleted = true;

      // Rule 1g & 3b: Side change after each over
      if (rules.sideChangeAfterOver !== false && nonStrikerId) {
        const temp = strikerId;
        strikerId = nonStrikerId;
        nonStrikerId = temp;
      }

      currentOverIndex += 1;
      currentOverLegalBalls = 0;
      currentOverRuns = 0;

      const oversFinished = maxOvers !== null && currentOverIndex >= maxOvers;
      if (!targetReached && !allOut && !oversFinished && !innings.declared) {
        if (ball.nextBowlerId) {
          currentBowlerId = ball.nextBowlerId;
          ensureBowler(currentBowlerId);
          needsNewBowler = false;
        } else {
          needsNewBowler = true;
        }
      }
    }

    if (targetReached) {
      endReason = 'TARGET_CHASED';
      needsNewBatsman = false;
      needsNewBowler = false;
      break;
    }
    if (allOut) {
      endReason = 'ALL_OUT';
      needsNewBatsman = false;
      needsNewBowler = false;
      break;
    }
    if (maxOvers !== null && currentOverIndex >= maxOvers) {
      endReason = 'OVERS_COMPLETED';
      needsNewBatsman = false;
      needsNewBowler = false;
      break;
    }
  }

  if (!endReason && innings.declared) {
    endReason = 'DECLARED';
    needsNewBatsman = false;
    needsNewBowler = false;
  }

  const isInningsEnded = Boolean(endReason);

  const batsmenStats = battingOrder.map((pid) => {
    const b = batsmenMap[pid];
    return {
      ...b,
      sr: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
    };
  });

  const bowlersStats = bowlingOrder.map((pid) => {
    const bw = bowlersMap[pid];
    const oversDec = bw.legalBalls / 6;
    return {
      ...bw,
      oversDisplay: formatOvers(bw.legalBalls),
      economy: oversDec > 0 ? Number((bw.runs / oversDec).toFixed(2)) : 0,
    };
  });

  const crr =
    legalBalls > 0 ? Number(((totalRuns / legalBalls) * 6).toFixed(2)) : 0;

  return {
    totalRuns,
    wickets,
    legalBalls,
    oversDisplay: formatOvers(legalBalls),
    crr,
    maxOvers,
    maxWickets,
    extras: {
      wides: wideRuns,
      noballs: noBallRuns,
      wideCount,
      noBallCount,
      total: wideRuns + noBallRuns,
    },
    strikerId,
    nonStrikerId,
    currentBowlerId,
    needsNewBatsman: !isInningsEnded && needsNewBatsman,
    needsNewBowler: !isInningsEnded && needsNewBowler,
    isOverJustCompleted,
    isInningsEnded,
    endReason,
    batsmenStats,
    bowlersStats,
    fallOfWickets,
    oversHistory,
    enrichedBalls,
    currentOverBalls:
      oversHistory[currentOverIndex]?.balls ||
      (isOverJustCompleted ? oversHistory[currentOverIndex - 1]?.balls || [] : []),
  };
}

export function getSquadsForInnings(match, innings) {
  const battingTeam = match[innings.battingTeamKey];
  const bowlingTeam = match[innings.bowlingTeamKey];
  return {
    battingTeam,
    bowlingTeam,
    battingSquad: battingTeam?.players || [],
    bowlingSquad: bowlingTeam?.players || [],
  };
}

export function computeMatchSummary(match) {
  const inningsList = match.innings || [];
  const computedInnings = inningsList.map((inn) => {
    const { battingSquad, bowlingSquad, battingTeam, bowlingTeam } =
      getSquadsForInnings(match, inn);
    const state = computeInningsState(inn, match, battingSquad, bowlingSquad);
    return {
      innings: inn,
      battingTeam,
      bowlingTeam,
      state,
    };
  });

  let result = match.manualResult || null;

  if (!result && match.format === 'LIMITED_OVER' && computedInnings.length >= 2) {
    const inn1 = computedInnings[0];
    const inn2 = computedInnings[1];
    if (inn2.state.isInningsEnded) {
      const r1 = inn1.state.totalRuns;
      const r2 = inn2.state.totalRuns;
      if (r2 > r1) {
        const wkRemaining = Math.max(1, inn2.state.maxWickets - inn2.state.wickets);
        result = {
          winnerKey: inn2.innings.battingTeamKey,
          winnerName: inn2.battingTeam.name,
          loserKey: inn1.innings.battingTeamKey,
          loserName: inn1.battingTeam.name,
          isTie: false,
          isDraw: false,
          marginText: `${inn2.battingTeam.name} won by ${wkRemaining} wicket${wkRemaining > 1 ? 's' : ''}`,
          winType: 'WICKETS',
          margin: wkRemaining,
        };
      } else if (r1 > r2) {
        const diff = r1 - r2;
        result = {
          winnerKey: inn1.innings.battingTeamKey,
          winnerName: inn1.battingTeam.name,
          loserKey: inn2.innings.battingTeamKey,
          loserName: inn2.battingTeam.name,
          isTie: false,
          isDraw: false,
          marginText: `${inn1.battingTeam.name} won by ${diff} run${diff > 1 ? 's' : ''}`,
          winType: 'RUNS',
          margin: diff,
        };
      } else {
        result = {
          winnerKey: null,
          winnerName: null,
          loserKey: null,
          loserName: null,
          isTie: true,
          isDraw: false,
          marginText: 'Match Tied',
          winType: 'TIE',
          margin: 0,
        };
      }
    }
  } else if (!result && match.format === 'TEST') {
    const teamARuns = computedInnings
      .filter((c) => c.innings.battingTeamKey === 'teamA')
      .reduce((acc, c) => acc + c.state.totalRuns, 0);
    const teamBRuns = computedInnings
      .filter((c) => c.innings.battingTeamKey === 'teamB')
      .reduce((acc, c) => acc + c.state.totalRuns, 0);

    const teamAInningsCount = computedInnings.filter(
      (c) => c.innings.battingTeamKey === 'teamA'
    ).length;
    const teamBInningsCount = computedInnings.filter(
      (c) => c.innings.battingTeamKey === 'teamB'
    ).length;

    const last = computedInnings[computedInnings.length - 1];

    // Automatic Innings Win check after 3 innings
    if (
      computedInnings.length === 3 &&
      last?.state.isInningsEnded &&
      ((teamAInningsCount === 1 && teamBInningsCount === 2 && teamARuns > teamBRuns) ||
        (teamBInningsCount === 1 && teamAInningsCount === 2 && teamBRuns > teamARuns))
    ) {
      const winnerKey = teamARuns > teamBRuns ? 'teamA' : 'teamB';
      const loserKey = winnerKey === 'teamA' ? 'teamB' : 'teamA';
      const diff = Math.abs(teamARuns - teamBRuns);
      result = {
        winnerKey,
        winnerName: match[winnerKey].name,
        loserKey,
        loserName: match[loserKey].name,
        isTie: false,
        isDraw: false,
        marginText: `${match[winnerKey].name} won by an innings and ${diff} run${diff > 1 ? 's' : ''}`,
        winType: 'INNINGS_RUNS',
        margin: diff,
      };
    } else if (computedInnings.length === 4 && last?.state.isInningsEnded) {
      if (last.state.endReason === 'TARGET_CHASED') {
        const wkRem = Math.max(1, last.state.maxWickets - last.state.wickets);
        const winnerKey = last.innings.battingTeamKey;
        const loserKey = winnerKey === 'teamA' ? 'teamB' : 'teamA';
        result = {
          winnerKey,
          winnerName: match[winnerKey].name,
          loserKey,
          loserName: match[loserKey].name,
          isTie: false,
          isDraw: false,
          marginText: `${match[winnerKey].name} won by ${wkRem} wicket${wkRem > 1 ? 's' : ''}`,
          winType: 'WICKETS',
          margin: wkRem,
        };
      } else if (teamARuns !== teamBRuns) {
        const winnerKey = teamARuns > teamBRuns ? 'teamA' : 'teamB';
        const loserKey = winnerKey === 'teamA' ? 'teamB' : 'teamA';
        const diff = Math.abs(teamARuns - teamBRuns);
        result = {
          winnerKey,
          winnerName: match[winnerKey].name,
          loserKey,
          loserName: match[loserKey].name,
          isTie: false,
          isDraw: false,
          marginText: `${match[winnerKey].name} won by ${diff} run${diff > 1 ? 's' : ''}`,
          winType: 'RUNS',
          margin: diff,
        };
      } else {
        result = {
          winnerKey: null,
          isTie: true,
          isDraw: false,
          marginText: 'Test Match Tied',
          winType: 'TIE',
          margin: 0,
        };
      }
    } else if (match.status === 'COMPLETED' && computedInnings.length >= 2) {
      // Single-innings-each gully Test match concluded
      if (teamARuns !== teamBRuns) {
        const winnerKey = teamARuns > teamBRuns ? 'teamA' : 'teamB';
        const loserKey = winnerKey === 'teamA' ? 'teamB' : 'teamA';
        const diff = Math.abs(teamARuns - teamBRuns);
        result = {
          winnerKey,
          winnerName: match[winnerKey].name,
          loserKey,
          loserName: match[loserKey].name,
          isTie: false,
          isDraw: false,
          marginText: `${match[winnerKey].name} won by ${diff} run${diff > 1 ? 's' : ''}`,
          winType: 'RUNS',
          margin: diff,
        };
      } else {
        result = {
          winnerKey: null,
          isTie: false,
          isDraw: true,
          marginText: 'Match Drawn',
          winType: 'DRAW',
          margin: 0,
        };
      }
    }
  }

  return {
    computedInnings,
    result,
    isCompleted: match.status === 'COMPLETED' || Boolean(result),
  };
}
