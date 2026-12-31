(() => {
  const records = Array.isArray(window.birthdayRecords) ? window.birthdayRecords : [];
  const $ = id => document.getElementById(id);
  const search = $("birthday-search"), month = $("birthday-month"), sort = $("birthday-sort");
  const list = $("birthday-list"), count = $("birthday-count"), empty = $("birthday-empty");
  const aInput = $("compare-a"), bInput = $("compare-b"), options = $("birthday-compare-options"), result = $("compare-result");
  const customCharacter = $("compare-custom-character"), customDateInput = $("compare-custom-date"), customResult = $("custom-date-result");
  const today = new Date();
  today.setHours(0,0,0,0);
  const DAY_MS = 86400000;
  const pad = n => String(n).padStart(2,"0");
  const dateOf = r => new Date(r.year, r.month - 1, r.day);
  const fmt = d => `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`;
  const fmtMonthDay = d => `${d.getMonth()+1}月${d.getDate()}日`;
  const daysBetween = (a,b) => Math.round((b-a)/DAY_MS);
  const escapeHtml = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  const nextBirthday = r => {
    let d = new Date(today.getFullYear(), r.month-1, r.day);
    if (d < today) d = new Date(today.getFullYear()+1, r.month-1, r.day);
    return d;
  };
  const ageOn = (r, date) => {
    let age = date.getFullYear() - r.year;
    const birthdayThisYear = new Date(date.getFullYear(), r.month-1, r.day);
    if (date < birthdayThisYear) age--;
    return age;
  };
  const ageAtToday = r => ageOn(r, today);

  // 年・月・日単位の差。start <= end で呼び出す。
  function calendarGap(start, end) {
    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();
    if (days < 0) {
      months--;
      days += new Date(end.getFullYear(), end.getMonth(), 0).getDate();
    }
    if (months < 0) { years--; months += 12; }
    return { years, months, days };
  }
  function gapText(g) { return `${g.years}年${g.months}か月${g.days}日`; }

  // 平年（365日）の暦を基準に、二人の誕生日を結ぶ二つの経路それぞれの中間日を求める。
  // 表示は日付のみ。半日になる場合は、近い日付へ四捨五入して表示する。
  // 2月29日は平年の暦上では3月1日として扱う。
  function middleBirthday(a, b) {
    const yearStart = Date.UTC(2001, 0, 1);
    const cycleDays = 365;
    const ordinal = r => Math.round((Date.UTC(2001, r.month-1, r.day) - yearStart) / DAY_MS);
    const x = ordinal(a), y = ordinal(b);
    const forwardAB = (y - x + cycleDays) % cycleDays;
    // 同じ誕生日の場合、反対側の経路は0日ではなく一年（365日）として扱う。
    const forwardBA = forwardAB === 0 ? cycleDays : (x - y + cycleDays) % cycleDays;
    const nearDays = Math.min(forwardAB, forwardBA);
    const farDays = Math.max(forwardAB, forwardBA);
    const nearStart = forwardAB <= forwardBA ? x : y;
    const farStart = forwardAB <= forwardBA ? y : x;
    const renderMidpoint = (start, distance) => {
      const dayIndex = Math.round((start + distance / 2) % cycleDays) % cycleDays;
      return fmtMonthDay(new Date(yearStart + dayIndex * DAY_MS));
    };
    return {
      near: { text: renderMidpoint(nearStart, nearDays), days: nearDays },
      opposite: { text: renderMidpoint(farStart, farDays), days: farDays }
    };
  }

  $("birthday-today").textContent = `今日は ${today.getFullYear()}年${today.getMonth()+1}月${today.getDate()}日`;
  for(let m=1;m<=12;m++){
    const op=document.createElement("option"); op.value=String(m); op.textContent=`${m}月`; month.appendChild(op);
  }

  const sorted = arr => [...arr].sort((x,y) => {
    if(sort.value === "year") return x.year-y.year || x.month-y.month || x.day-y.day;
    return x.month-y.month || x.day-y.day;
  });
  function render(){
    const q=search.value.trim().toLocaleLowerCase();
    const filtered=sorted(records.filter(r => (!q || r.name.toLocaleLowerCase().includes(q)) && (month.value==="all" || r.month===Number(month.value))));
    count.textContent=`${filtered.length}人`;
    list.innerHTML=filtered.map(r=>{
      const left=daysBetween(today,nextBirthday(r));
      const isToday=left===0;
      return `<article class="birthday-card${isToday?" is-today":""}">
        <strong>${escapeHtml(r.name)}${isToday?' <span class="today-mark">🎂今日！</span>':""}</strong>
        <span class="date">${r.month}月${r.day}日</span>
        <span class="birth-year">${r.year}年生まれ ／ 現在${ageAtToday(r)}歳</span>
        <span class="days-left">${isToday?"お誕生日おめでとう！":`次の誕生日まであと${left}日`}</span>
      </article>`;
    }).join("");
    empty.hidden=filtered.length!==0;
  }
  search.addEventListener("input",render); month.addEventListener("change",render); sort.addEventListener("change",render);

  records.forEach(r=>{
    const op=document.createElement("option");
    op.value=r.name;
    op.label=`${r.year}年${r.month}月${r.day}日`;
    options.appendChild(op);
  });

  function compare(){
    const nameA=aInput.value.trim(), nameB=bInput.value.trim();
    const a=records.find(r=>r.name===nameA), b=records.find(r=>r.name===nameB);
    if(!nameA || !nameB){
      result.textContent="二人の名前を入力すると、生年月日や真ん中バースデーを比較できます。";
      return;
    }
    if(!a || !b){
      result.textContent="候補からキャラクター名を選ぶか、登録されている名前を正確に入力してください。";
      return;
    }
    const da=dateOf(a), db=dateOf(b);
    const older=da<=db?a:b, younger=da<=db?b:a;
    const gap=calendarGap(dateOf(older),dateOf(younger));
    const total=Math.abs(daysBetween(da,db));
    const ageDiff=Math.abs(ageAtToday(a)-ageAtToday(b));
    const mid=middleBirthday(a,b);
    result.innerHTML=`<h3>${escapeHtml(a.name)} × ${escapeHtml(b.name)}</h3>
      <div class="mid-birthday-pair">
        <div class="mid-birthday"><span class="mid-birthday-label">近い方の真ん中バースデー</span><strong>${mid.near.text}</strong><small>二人の誕生日の間隔：${mid.near.days}日</small></div>
        <div class="mid-birthday"><span class="mid-birthday-label">反対側の真ん中バースデー</span><strong>${mid.opposite.text}</strong><small>反対回りの間隔：${mid.opposite.days}日</small></div>
      </div>
      <p><strong>${escapeHtml(older.name)}</strong>の方が<strong>${gapText(gap)}</strong>早く生まれています。</p>
      <p>実際の生年月日の間隔：<strong>${total.toLocaleString("ja-JP")}日</strong></p>
      <p>現在の年齢：${escapeHtml(a.name)} ${ageAtToday(a)}歳 ／ ${escapeHtml(b.name)} ${ageAtToday(b)}歳</p>
      <p>現在の年齢差：<strong>${ageDiff}歳</strong></p>`;
  }
  aInput.addEventListener("input",compare); bInput.addEventListener("input",compare);
  aInput.addEventListener("change",compare); bInput.addEventListener("change",compare);

  function parseDateInput(value) {
    if(!value) return null;
    const m=value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(!m) return null;
    const y=Number(m[1]), mo=Number(m[2]), d=Number(m[3]);
    const date=new Date(y,mo-1,d);
    if(date.getFullYear()!==y || date.getMonth()!==mo-1 || date.getDate()!==d) return null;
    date.setHours(0,0,0,0);
    return date;
  }
  function compareCustomDate(){
    const name=customCharacter.value.trim();
    const r=records.find(item=>item.name===name);
    const chosen=parseDateInput(customDateInput.value);
    if(!name || !customDateInput.value){
      customResult.textContent="キャラクター名と比べたい年月日の両方を入力してください。";
      return;
    }
    if(!r){
      customResult.textContent="候補からキャラクター名を選ぶか、登録されている名前を正確に入力してください。";
      return;
    }
    if(!chosen){
      customResult.textContent="有効な年月日を入力してください。";
      return;
    }
    const born=dateOf(r);
    const total=Math.abs(daysBetween(born,chosen));
    const g=born<=chosen?calendarGap(born,chosen):calendarGap(chosen,born);
    if(chosen>=born){
      const age=ageOn(r,chosen);
      customResult.innerHTML=`<h3>${escapeHtml(r.name)} × ${fmt(chosen)}</h3>
        <p>指定日には<strong>${age}歳</strong>です。</p>
        <p>生年月日 ${fmt(born)} から指定日まで、<strong>${total.toLocaleString("ja-JP")}日</strong>。</p>
        <p>経過した期間：<strong>${gapText(g)}</strong></p>`;
    } else {
      customResult.innerHTML=`<h3>${escapeHtml(r.name)} × ${fmt(chosen)}</h3>
        <p>指定日は生年月日より<strong>${total.toLocaleString("ja-JP")}日前</strong>です。</p>
        <p>${escapeHtml(r.name)}が生まれるまで：<strong>${gapText(g)}</strong></p>`;
    }
  }
  customCharacter.addEventListener("input",compareCustomDate);
  customCharacter.addEventListener("change",compareCustomDate);
  customDateInput.addEventListener("input",compareCustomDate);
  customDateInput.addEventListener("change",compareCustomDate);

  render(); compare(); compareCustomDate();
})();
