(function (root) {
  "use strict";
  const defaultNames = ["A面", "B面", "C面", "D面"];
  const festivalNames = ["A面", "B1面", "B2面"];
  const venueMaps = Object.freeze({
    "fureai-v1": "assets/yoshimi-fureai-venue-2-courts.svg",
    "fureai-v2": "assets/yoshimi-fureai-venue-3-courts.svg",
  });
  const normalize = value => String(value || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
  const clock = minutes => String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
  function minute(value) {
    const match = /^(\d{1,2}):([0-5]\d)$/.exec(value || "");
    return match && +match[1] < 24 ? +match[1] * 60 + +match[2] : NaN;
  }

  function settings(value, count) {
    let saved = value;
    if (typeof value === "string") {
      try { saved = JSON.parse(value); } catch (error) { saved = null; }
    }
    const length = Math.min(4, Math.max(1, Number(count) || saved?.names?.length || 1));
    return {
      names: defaultNames.slice(0, length).map((name, index) => String(saved?.names?.[index] ?? name)),
      allocation: defaultNames.slice(0, length).map((_, index) => String(saved?.allocation?.[index] || "")),
      peer: String(saved?.peer || ""),
      sharedFrom: String(saved?.sharedFrom || ""),
      map: ["fureai-v1","fureai-v2"].includes(saved?.map) ? saved.map : safeImage(saved?.map),
    };
  }

  function safeImage(value) {
    return typeof value === "string" && value.length <= 850000 &&
      /^data:image\/(?:jpeg|png);base64,[a-z\d+/]+={0,2}$/i.test(value) ? value : "";
  }
  function mapSource(config) {
    if(config.map==="fureai-v1")return config.names.join("|")==="A面|B面"?venueMaps[config.map]:"";
    if (config.map !== "fureai-v2") return safeImage(config.map);
    return config.names.join("|") === festivalNames.join("|") ? venueMaps[config.map] : "";
  }
  function courtIndex(match, names) {
    if (Number.isInteger(match.courtIndex)) return match.courtIndex;
    if (match.court === "メイン" || !match.court) return 0;
    const named = names.indexOf(match.court);
    return named >= 0 ? named : defaultNames.indexOf(match.court);
  }
  function matchTiming(match, standardLength) {
    if (match.format !== "friendly") return { play: standardLength, slot: standardLength };
    const play = Number(match.playMinutes);
    const changeover = Number(match.changeoverMinutes);
    if (!Number.isInteger(play) || play < 1 || play > 180 ||
        !Number.isInteger(changeover) || changeover < 0 || changeover > 180) {
      return { play: NaN, slot: NaN };
    }
    return { play, slot: play + changeover };
  }
  function overlaps(a, b) {
    return a.start < b.end && b.start < a.end;
  }
  function collision(a, b, checkTeam=true) {
    if (!overlaps(a, b)) return "";
    const period = clock(Math.max(a.start, b.start)) + "〜" + clock(Math.min(a.end, b.end));
    if (a.court === b.court) return a.court + "の" + period + "に試合が重なっています。";
    if(!checkTeam)return "";
    const other = [normalize(b.home), normalize(b.away)];
    const common = [a.home, a.away].find(team => other.includes(normalize(team)));
    return common ? common + "が" + period + "に複数の試合に入っています。" : "";
  }

  function eligibleCourtIndexes(config, eventId) {
    return config.names.map((_, index) => index).filter(index =>
      !config.allocation[index] || config.allocation[index] === eventId);
  }

  function plan({ blocks, manual, disabledFinals, config, eventId, start, length, breakStart, breakLength }) {
    const names = config.names;
    const eligible = eligibleCourtIndexes(config, eventId);
    const kickoff = minute(start);
    const lunchStart = minute(breakStart);
    const hasLunch = Number.isFinite(lunchStart) && breakLength > 0;
    const rows = [];
    const errors = new Set();
    if (!Number.isFinite(kickoff) || !Number.isInteger(length) || length < 1 || length > 180) {
      return { rows, errors: ["開始時刻と1試合の枠（1〜180分）を確認してください。"], end: 0 };
    }
    if (!eligible.length) return { rows, errors: ["この大会で使うコートを割り当ててください。"], end: kickoff };

    function row(match, kind, block, court, time) {
      const timing = matchTiming(match, length);
      return { ...match, kind, block, courtIndex: court, court: names[court], start: time,
        playEnd: time + timing.play, end: time + timing.slot };
    }
    function add(match) {
      const label = match.home + " 対 " + match.away;
      if (!eligible.includes(match.courtIndex) || !Number.isFinite(match.start) || !Number.isFinite(match.end) || match.end > 1440) {
        errors.add(label + "のコート・開始時刻を確認してください。");
        return;
      }
      if (hasLunch && overlaps(match, { start: lunchStart, end: lunchStart + breakLength })) {
        errors.add(label + "が昼食休憩と重なっています。");
      }
      rows.forEach(other => { const warning = collision(match, other); if (warning) errors.add(warning); });
      rows.push(match);
    }
    manual.forEach(match => add(row(match, "manual", -1, courtIndex(match, names), minute(match.time))));
    blocks.forEach((block, index) => block.matches.filter(match => match.placement).forEach(match =>
      add(row(match, "league", index, match.placement.courtIndex, minute(match.placement.time)))));

    let time = kickoff;
    const classic = blocks.length === eligible.length && eligible.length <= 2;
    const queues = blocks.map(block => block.matches.filter(match => !match.placement));
    while (queues.some(queue => queue.length) && time + length <= 1440) {
      if (hasLunch && overlaps({ start: time, end: time + length }, { start: lunchStart, end: lunchStart + breakLength })) {
        time = lunchStart + breakLength;
      }
      eligible.forEach((court, courtOrder) => {
        const order = classic ? [courtOrder] : queues.map((_, index) => (courtOrder + index) % queues.length);
        for(const block of order){
          const index=queues[block].findIndex((match,index)=>
            (!classic||index===0)&&!rows.some(other=>collision(row(match,"league",block,court,time),other)));
          if(index<0)continue;
          const [next]=queues[block].splice(index,1);
          add(row(next,"league",block,court,time));
          break;
        }
      });
      time += length;
    }
    if (queues.some(queue => queue.length)) errors.add("当日中に収まらない試合があります。開始時刻・試合枠を調整してください。");

    if (blocks.length === 2 && (blocks[0].teams.length >= 4 && blocks[1].teams.length >= 4 || classic)) {
      time = Math.max(time, ...rows.filter(match => match.kind === "league").map(match => match.end));
      [4, 3, 2, 1].forEach((rank, index) => {
        if (disabledFinals.includes(index)) return;
        const final = { id: index, home: "A" + rank + "位", away: "B" + rank + "位", note: rank + "位同士" };
        while (time + length <= 1440) {
          if (hasLunch && overlaps({ start: time, end: time + length }, { start: lunchStart, end: lunchStart + breakLength })) {
            time = lunchStart + breakLength;
          }
          const court = eligible.find(index => !rows.some(other => collision(row(final, "final", -1, index, time), other)));
          if (court !== undefined) { add(row(final, "final", -1, court, time)); return; }
          time += length;
        }
        errors.add("順位戦が当日中に収まりません。");
      });
    }
    rows.sort((a, b) => a.start - b.start || a.courtIndex - b.courtIndex);
    return { rows, errors: [...errors], end: Math.max(kickoff, ...rows.map(match => match.end)) };
  }

  async function saveEntry(base, id, entry, expectedAt) {
    if (!base) throw Error("クラウドの保存先を確認できません。");
    const url = base + "/tournament_saves/" + encodeURIComponent(id) + ".json";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const conflict = "別の端末で更新されています。最新の内容を読み込んでから保存してください。";
    function check(response) {
      if (response.status === 412) throw Error(conflict);
      if (!response.ok) throw Error("クラウドに保存できませんでした（" + response.status + "）。");
    }
    try {
      const read = await fetch(url, { cache: "no-store", headers: { "X-Firebase-ETag": "true" }, signal: controller.signal });
      check(read);
      const etag = read.headers.get("ETag");
      const current = await read.json();
      if ((current?.savedAt || "") !== expectedAt) throw Error(conflict);
      if (!etag) throw Error("クラウド上の更新状態を確認できませんでした。");
      check(await fetch(url, {
        method: "PUT", headers: { "If-Match": etag, "Content-Type": "application/json" },
        body: JSON.stringify(entry), signal: controller.signal,
      }));
    } catch (error) {
      if (error.name === "AbortError" || error instanceof TypeError) {
        throw Error("クラウド保存を確認できませんでした。入力はこの画面に残っています。");
      }
      throw error;
    } finally { clearTimeout(timer); }
  }
  const api = { defaultNames, festivalNames, normalize, clock, minute, settings, safeImage, venueMaps, mapSource, courtIndex, collision, matchTiming, eligibleCourtIndexes, plan, saveEntry };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SMCTournamentCourts = api;
})(globalThis);
