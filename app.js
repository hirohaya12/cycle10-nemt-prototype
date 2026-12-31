import './data.js';

// ===== 案A 描画＋インタラクション（挙動は u1 プロトタイプを踏襲） =====
(function(){
  const F=window.PLANA, fmt=F.fmt;
  const I=(n,s)=>`<svg${s?` style="width:${s}px;height:${s}px"`:''}><use href="#ico-${n}"/></svg>`;
  const el=id=>document.getElementById(id);
  const boardAssets={
    info:['38111622795ffb33',16], driverOpen:['69e010b2a2c714ee',16], aideOpen:['ca71a9d8c1bc71a0',16],
    depot:['a9c96dbbacbc1142',16],
    scheduleWalker:['18ddc93eae13c896',15], scheduleWheel:['9d98bd91e4bf05e3',15],
    driver:['a13695915af9d80b',13], read:['7eb07cac4409cb50',10], aide:['22682541e5fb2db3',13],
    seatAide:['bff863197b90e95b',16], seatDriver:['c9b7f8a088cad399',16],
    seatWalker:['449c54b018844f3c',16], seatWheel:['5b8589afd19fbfe0',16], countWheel:['f80079d33ceb1990',12],
    countWalker:['664be92b8ff6078a',12], emptyWheel:['821a49c99e0e7e77',10.5435,13.0001],
    list:['cde076e9df887c0b',14], grid:['d38ca3ea8600bff6',14]
  };
  const headerAssets={
    back:['b275e6dda53a37d2',18,'arrowl'], status:['f7a202eb5d737420',16,'person'],
    search:['ad74d2d9924da369',18,'search'], undo:['a01e0dc8f1147951',16,'undo'],
    redo:['f5d338f3a4d44307',16,'redo'], published:['c7cd0d8ca84dc58e',14,'check']
  };
  const assetIcon=(folder,[file,width,fallback,height=width])=>`<span class="board-icon" aria-hidden="true"><img src="./assets/${folder}/${file}.svg" width="${width}" height="${height}" alt="">${I(fallback,width)}</span>`;
  const boardIcon=(name,fallback)=>{
    const [file,width,height]=boardAssets[name];
    return assetIcon('dispatch-board',[file,width,fallback,height]);
  };
  const headerIcon=name=>assetIcon('dispatch-header',headerAssets[name]);
  document.addEventListener('error',({target})=>{
    if(target instanceof HTMLImageElement&&target.matches('.board-icon img'))target.parentElement.classList.add('icon-fallback');
  },true);
  document.querySelectorAll('[data-header-icon]').forEach(button=>{button.innerHTML=headerIcon(button.dataset.headerIcon);});
  // 車両ごとの配色（順番の色）。bar=アクセント濃／bg=バッジ淡tint／fg=番号文字。※紫は不使用
  const VP=[
    {bar:'#0089e4',bg:'#c9e1ff',fg:'#0089e4'}, // 1 青
    {bar:'#e46ba0',bg:'#fad1e3',fg:'#e46ba0'}, // 2 ピンク
    {bar:'#2fae9b',bg:'#c7efe9',fg:'#1f8f80'}, // 3 ティール
    {bar:'#e0954a',bg:'#f9e3cb',fg:'#c6762a'}, // 4 オレンジ
    {bar:'#d2603f',bg:'#f6d7cd',fg:'#b64a2c'}, // 5 テラコッタ
    {bar:'#2f9fd6',bg:'#cce9f7',fg:'#1f86ba'}, // 6 スカイ
    {bar:'#3f9e6b',bg:'#cfeadd',fg:'#2d8456'}, // 7 グリーン
    {bar:'#c7973f',bg:'#f1e3c6',fg:'#a67b27'}, // 8 ゴールド
    {bar:'#d2524f',bg:'#f6d2d1',fg:'#b83e3b'}, // 9 レッド
    {bar:'#1fa6b8',bg:'#c6edf2',fg:'#15889a'}  // 10 シアン
  ];
  const vp=i=>VP[i%VP.length];
  // #3 車両名＝車種(model)。同車種が複数なら①②…で区別。号車は副次ラベル。
  // #5 丸数字(①)は詳細アイコン(ⓘ)と紛らわしいため普通の数字で同車種を区別
  const CIRC=['','1','2','3','4','5','6','7','8','9','10'];
  const VNAME=(()=>{const total={},seen={},map={};
    F.vehicles.forEach(v=>total[v.model]=(total[v.model]||0)+1);
    F.vehicles.forEach(v=>{seen[v.model]=(seen[v.model]||0)+1;
      map[v.v]=total[v.model]>1?`${v.model} ${CIRC[seen[v.model]]}`:v.model;});
    return map;})();
  const vname=veh=>VNAME[veh.v]||veh.model;
  // 号車の表示（数字＋「号車」）。見た目はCSSで 案A=数字アイコン / 案B=チップ を切替
  const vnoBadge=veh=>`<span class="vnobadge" title="${veh.v}"><b>${veh.v.replace('号車','')}</b><span class="g">号車</span></span>`;
  let edited=false, lastAbsent=null;
  let changedKeys=[];   // 再振分で変わった利用者キー（次の操作まで持続ハイライト）
  const collapsed=new Set();   // 折りたたみ中の車両（左右ペイン連動）
  const crewChanged=new Set(); // cycle6: クルーを変更した枠(veh.v/role)。ここに在る時だけ未読(灰)表示
  let seatView='van';          // ⑦ 右の座席表示：van=車両ビュー / grid=2×nグリッド
  let sortMode='dep';          // ボードの並び替え：dep=出発順 / vno=号車順
  // クルー候補（運転手／添乗員）
  const DRIVERS=[...new Set(F.vehicles.map(v=>v.drv).filter(d=>d&&d!=='当日決定'))].sort();
  const AIDES=[...new Set(F.vehicles.map(v=>v.att).filter(a=>a&&a!=='—'))].sort();

  /* ---------- 統計バー（モード別・中央寄せ・3項目） ---------- */
  function renderStats(){
    const veh=F.vehicles.length, ppl=F.attending.length, iss=F.ISS();
    const un=F.vehicles.reduce((a,v)=>a+v.people.filter(p=>!Object.values(v.seat).includes(p.no)).length,0);
    // 矛盾の割当：0=normal(黒) / >0=error(アンバー)。利用者：全員割当済み=ok(緑)。
    document.querySelector('.win').dataset.seatview=seatView;
    const allC=collapsed.size>=F.vehicles.length;   // #17 すべて折りたたみ中か
    const svtHTML=`<div class="svtoggle" role="group" aria-label="座席配置の表示切替">${[['van','list','リスト'],['grid','grid','グリッド']].map(([view,icon,label])=>`<button type="button" data-sv="${view}" aria-pressed="${seatView===view}" class="${seatView===view?'on':''}">${boardIcon(icon,icon)}${label}</button>`).join('')}</div>`;
    el('stats').innerHTML=`<button class="svall" data-collapseall title="すべての車両を開閉">${I('collapse',16)}<span>${allC?'すべて展開':'すべて折りたたむ'}</span></button>
    <div class="stats">
      <span class="stat ${iss?'err':''}" data-scroll><span class="ic">${I('warn',16)}</span><span class="l">矛盾の割当</span><b>${iss}</b></span>
      <span class="stat"><span class="ic">${I('truck',16)}</span><span class="l">車両</span><b>${veh}</b></span>
      <span class="stat"><span class="ic">${I('person',16)}</span><span class="l">利用者</span><b>${ppl} / ${ppl}</b></span>
    </div>
    <div class="sv-tools">
      <div class="svdrop crumb-drop" title="車両の並び替え">
        <button class="svdrop-btn" data-crumb-toggle>${I(sortMode==='dep'?'clock':'truck',14)}${sortMode==='dep'?'時刻順':'号車順'}${caret}</button>
        <div class="svmenu">
          <button data-sort="dep" class="${sortMode==='dep'?'on':''}">時刻順</button>
          <button data-sort="vno" class="${sortMode==='vno'?'on':''}">号車順</button>
        </div>
      </div>
      ${svtHTML}
    </div>`;
    // 表示切替＝ヘッダー(ローカルナビ)配置のときは、同じトグルをヘッダー枠にも描画（CSSで出し分け）
    const tbsvt=el('tbsvt'); if(tbsvt)tbsvt.innerHTML=svtHTML;
  }

  // 矛盾なし/あり の丸チェック＝ホバーで説明パネル（1行テキストではなく根拠を表示）
  function vcheckHTML(veh,side){
    const iss=F.issues(veh), bad=iss.length>0;
    let body;
    if(bad){
      const seen=new Set();
      const lines=iss.filter(x=>{const k=x.no+x.type;if(seen.has(k))return false;seen.add(k);return true;})
        .map(x=>`<li class="bad">${I('warn',13)}<span><b>${x.who}</b>：${x.txt}</span></li>`).join('');
      body=`<div class="vcp-hd bad"><span class="vcp-badge bad">${I('warn',12)}</span>この車両の矛盾</div><ul class="vcp-list">${lines}</ul>`;
    }else{
      const items=side==='seat'
        ? ['乗り降りしやすい配置で割り当て','車椅子・歩行器の配慮と一致','全員のこだわりと矛盾なし']
        : ['送迎時間が所定時間内に収まっている','送迎時間が最短になるよう割り当て','全員のこだわりと矛盾なく割り当て'];
      const head=side==='seat'?'乗り降りしやすい配置':'矛盾なく割り当て済み';
      body=`<div class="vcp-hd ok"><span class="vcp-badge">${I('check',12)}</span>${head}</div><ul class="vcp-list">${items.map(t=>`<li>${I('check',13)}<span>${t}</span></li>`).join('')}</ul>`;
    }
    return `<span class="vcheck tipL${bad?' bad':''}">${I(bad?'warn':'check',16)}<span class="vcheck-pop">${body}</span></span>`;
  }
  /* ---------- 時刻表セル（左） ---------- */
  function ttCell(veh,idx){
    const T=F.times(veh), iss=F.issues(veh);
    const vhasIssue=iss.length>0;   // 送迎時間・座席・同乗NG いずれかの矛盾
    const vck=vcheckHTML(veh,'tt');
    // ③クルー＋①既読/未読ドット（✓バッジ：緑=既読／グレー=未読）。クリックで指定
    const crewChip=(role,name)=>{const empty=(name==='—'||!name), tbd=(name==='当日決定'), rl=role==='drv'?'運転手':'添乗員';
      const read=!crewChanged.has(veh.v+'/'+role);   // cycle6: 初期は全員既読(緑)。変更した枠だけ未読(灰)
      const crewIcon=role==='drv'?(empty||tbd?'driverOpen':'driver'):(empty?'aideOpen':'aide');
      return `<button class="crew${empty?' empty':''}${tbd?' tbd':''}" data-crew="${role}/${veh.v}" title="${empty?'クリックで'+rl+'を指定':tbd?rl+'は当日決定':name+'（'+rl+'）'}">
        <span class="cav">${boardIcon(crewIcon,role==='drv'?'steer':'person')}${(empty||tbd)?'':`<span class="cbadge${read?'':' unread'}" title="${read?'既読':'未読（伝達済み）'}">${read?boardIcon('read','check'):I('check',10)}</span>`}</span>
        <span class="cmeta"><span class="cn">${empty?rl+'を指定':name}</span></span></button>`;};
    const crew=`<div class="tt-crew">${crewChip('drv',veh.drv)}${crewChip('att',veh.att)}</div>`;
    // 時刻＝数字（濃）＋発/着の小さな添字（薄）。Figma 1191-27217
    const tm=(mins,suf)=>`<span class="tt-tm"><span class="tt-h">${fmt(mins)}</span><span class="tt-u">${suf}</span></span>`;
    // デポ行＝家アイコン＋（名称は空欄・Figma通り）＋時刻
    const depot=(mins,suf)=>`<div class="tt-row depot"><span class="hm">${boardIcon('depot','home')}</span>${tm(mins,suf)}</div>`;
    const rows=veh.people.map((p,i)=>{
      const late=F.lateOf(p,T.rows[i]), ng=veh.ngPair&&veh.ngPair.includes(p.no), bad=late||ng;
      const pref=p.pref?`<span class="tt-pref" role="img" aria-label="${p.pref==='wheel'?'車椅子':'歩行器'}">${boardIcon(p.pref==='wheel'?'scheduleWheel':'scheduleWalker',p.pref)}</span>`:'';
      const flag=bad?`<span class="tt-flag">${I('warn')}</span>`:'';
      const pop=bad?ttPop(veh,p,ng):'';   // #1 矛盾をホバー→解消ポップオーバー
      // 順番も含めて、時間割の行全体を選択・ドラッグの対象にする。
      return `<div class="tt-row pass${bad?' ng haspop':''}" draggable="true" data-k="${veh.v}/${p.no}" data-s="${veh.v}/${p.no}">
        <button type="button" class="tt-card">
          <span class="tt-no">${i+1}</span>
          <span class="tt-nm">${p.nm}</span>${pref}${flag}
          ${tm(T.rows[i],'着')}
        </button>
        <button type="button" class="tt-kebab" data-kebab="${veh.v}/${p.no}" aria-label="${p.nm}の操作" aria-haspopup="dialog" aria-expanded="false">${I('more')}</button>
        ${pop}
      </div>`;}).join('');
    const c=vp(idx), col=collapsed.has(veh.v)?' collapsed':'';
    const rowsHtml=`<div class="tt-rows">${depot(T.dep,'発')}${rows}${depot(T.arr,'着')}</div>`;
    // 時刻表レイアウト案（.win[data-tt] で切替）。a=Figma 710-19107（クルー下部＋送迎時間帯）
    const ttv=(document.querySelector('.win')?.dataset.tt)||'';
    const winStr=`${fmt(Math.floor(T.dep/60)*60)}–${fmt(Math.ceil(T.arr/60)*60)}`;
    const crewBottom=`<div class="tt-crew tt-crew-b"><div class="crew-grp">${crewChip('drv',veh.drv)}${crewChip('att',veh.att)}</div><span class="tt-window">${I('clock',14)} ${winStr}</span></div>`;
    const body=ttv==='a'?`${rowsHtml}${crewBottom}`:`${crew}${rowsHtml}`;
    return `<div class="cell left${col}" data-vcell="${veh.v}" style="--acc:${c.bar};--nobg:${c.bg};--nofg:${c.fg}">
      <div class="tt-vh">
        ${vnoBadge(veh)}<span class="nm">${vname(veh)}</span>
        ${vehicleInfo(veh)}
        <span class="tt-sum"><b>${veh.people.length}名</b><span class="tt-sep">・</span>${Math.max(0,Math.round(T.arr-T.dep))}min</span>
        <span class="vchev" data-collapse="${veh.v}" title="折りたたみ">${I('cr')}</span></div>
      ${body}
    </div>`;
  }

  function vehicleInfo(veh){
    return `<span class="vinfo-wrap"><button type="button" class="vinfo" aria-label="${vname(veh)}の詳細" aria-expanded="false">${boardIcon('info','info')}</button>${vehPopHTML(veh)}</span>`;
  }
  function closeVehicleInfo(){
    document.querySelectorAll('.vinfo[aria-expanded="true"]').forEach(btn=>{
      btn.setAttribute('aria-expanded','false');
      btn.nextElementSibling.classList.remove('pinned','show');
    });
  }

  /* ---------- 座席グリッド（2ペイン・グリッドビュー共通） ---------- */
  function seatCellsHTML(veh){
    const seats=F.seatsOf(veh);
    const orderNo=no=>veh.people.findIndex(p=>p.no===no)+1;
    return seats.map(s=>{
      if(s.empty)return `<div class="seat empty"></div>`;
      if(s.crew)return `<div class="seat crew ${s.crew==='att'?'attendant':'driver'}">${s.crew==='att'?boardIcon('seatAide','person'):boardIcon('seatDriver','steer')}<span class="role">${s.crew==='drv'?'運転手':'添乗員'}</span></div>`;
      // 予備(flex)は自動割当対象外（passSeatsで除外）だが、空席としてドラッグ移動可（下の通常描画＝data-seat付き）
      if(s.walker)return `<div class="seat store">${boardIcon('seatWalker','walker')}<span class="role">歩行器収納</span></div>`;
      const wide=s.wheel?' wide wheelseat':'';
      const no=veh.seat[s.id], p=no&&veh.people.find(x=>x.no===no);
      // 乗りやすさ（席位置ごと）＝空席にも提案を出す
      const lab=s.wheel?'車椅子':(F.EASE[s.ease]||'普通');   // 車椅子席=車椅子、他はEASE語彙
      const easeTipFor=on=>on?`<span class="seat-ease e${s.ease}">席の乗りやすさ：${lab}</span>`:'';
      if(!p)return `<div class="seat pass emptyseat${wide}" data-seat="${veh.v}/${s.id}">${s.wheel?`<span class="empty-wheel-symbol" role="img" aria-label="空いている車椅子席">${boardIcon('emptyWheel','wheel')}</span>`:''}${easeTipFor(true)}</div>`;
      const bad=F.seatBad(veh,s.id);
      // 車椅子/歩行器アイコンは右上
      const prefIc=p.pref?`<span class="pref-ic" role="img" aria-label="${p.pref==='wheel'?'車椅子':'歩行器'}">${boardIcon(p.pref==='wheel'?'seatWheel':'seatWalker',p.pref)}</span>`:'';
      const pop=bad?seatPop(veh,s.id):'';
      const easeTip=easeTipFor(!bad);
      return `<div class="seat pass${wide}${bad?' bad haspop':''}" draggable="true" data-seat="${veh.v}/${s.id}" data-k="${veh.v}/${p.no}">
        <span class="sn">${orderNo(p.no)}</span>${prefIc}
        <span class="snm">${p.nm}</span>
        ${bad?`<span class="warn">${I('warn')}</span>`:''}${pop}${easeTip}
      </div>`;}).join('');
  }

  /* ---------- 座席セル（右） ---------- */
  function seatCell(veh,idx){
    const seats=F.seatsOf(veh), iss=F.issues(veh);
    const seatIssue=iss.length>0;   // 車両の矛盾を左右で一致させる
    const chip=vcheckHTML(veh,'seat');
    // ⑤ 車椅子スペース／歩行器収納の使用数・キャパ（優先度低め）
    const wCap=seats.filter(s=>s.wheel).length, wUse=veh.people.filter(p=>p.pref==='wheel').length;
    const sCap=seats.filter(s=>s.walker).length, sUse=Math.min(sCap,veh.people.filter(p=>p.pref==='walker').length);
    const ss=[];
    if(wCap)ss.push(`<span class="ss" title="車椅子スペース 使用/キャパ">${boardIcon('countWheel','wheel')}${wUse}/${wCap}</span>`);
    if(sCap)ss.push(`<span class="ss" title="歩行器収納 使用/キャパ">${boardIcon('countWalker','walker')}${sUse}/${sCap}</span>`);
    const seatStats=ss.length?`<span class="seat-stats">${ss.join('')}</span>`:'';
    const cells=seatCellsHTML(veh);
    const c=vp(idx), col=collapsed.has(veh.v)?' collapsed':'';
    return `<div class="cell right${col}" data-vcell="${veh.v}" style="--acc:${c.bar};--nobg:${c.bg};--nofg:${c.fg}">
      <div class="seat-head">${vnoBadge(veh)}<span class="nm">${vname(veh)}</span>${vehicleInfo(veh)}${seatStats}<span class="vchev" data-collapse="${veh.v}" title="折りたたみ">${I('cr')}</span></div>
      <div class="seat-wrap"><div class="seat-grid">${cells}</div></div>
    </div>`;
  }
  // 矛盾ポップオーバー 共通ビルダー（LN案と同様、.win[data-pop] で複数案を切替）
  //   既定 / a=提案型(図2 Grammarly風) / b=解説型(図3 Grammarly風)
  // o:{extraCls,badge,title,reason,descLong,desc(diff用),canFix,fixLabel,fixAttr,noFix}
  function buildPop(o){
    const v=(document.querySelector('.win')?.dataset.pop)||'';
    const fixBtn=(cls='')=>o.canFix
      ? `<button class="ap ${cls}" ${o.fixAttr}>${I('spark',13)} ${o.fixLabel}</button>`
      : `<div class="pr pr-none">${o.noFix||'提案はありません'}</div>`;
    const ghost=`<button class="pop-ghost" data-dismisspop>閉じる</button>`;
    if(v==='a'){   // 案A 提案型：ライトヘッダ（仕切り線で分離）＋before→after。余計な理由行は削除
      return `<div class="seatpop ${o.extraCls} pop-a">
        <div class="pop-hd"><span class="pop-mk">${I('spark',14)}</span><b>${o.badge}</b><span class="pop-sub">自動提案</span></div>
        <div class="pop-bd">
          <div class="pop-ttl">${o.title}</div>
          ${o.desc?`<div class="pop-diff">${o.desc}</div>`:''}
          <div class="pop-act">${fixBtn()}${ghost}</div>
        </div></div>`;
    }
    if(v==='b'){   // 案B 解説型：ダークヘッダ＋アイコン＋説明文
      return `<div class="seatpop ${o.extraCls} pop-b">
        <div class="pop-hd"><span class="pop-star">${I('spark',12)}</span><b>${o.badge}</b></div>
        <div class="pop-bd">
          <div class="pop-row2"><span class="pop-ic">${I('warn',15)}</span>
            <div class="pop-col"><div class="pop-ttl">${o.title}</div>
            <p class="pop-desc">${o.descLong||o.reason}</p></div></div>
          <div class="pop-act">${fixBtn('solid')}${ghost}</div>
        </div></div>`;
    }
    // 既定：シンプル白
    return `<div class="seatpop ${o.extraCls}">
      <div class="pt">${o.title}</div>
      <div class="pr">${I('warn',14)}${o.reason}</div>
      ${fixBtn()}
    </div>`;
  }
  // #1 時刻表の矛盾（同乗NG／送迎時間）＝ホバーで解消ポップオーバー
  function ttPop(veh,p,ng){
    const title=ng?'同乗NGの矛盾':'送迎時間の矛盾';
    const reason=ng?'同乗できない利用者が同じ車両にいます':'ご希望の時間帯を外れています';
    return buildPop({extraCls:'ttpop',badge:'矛盾の解消',title,reason,
      descLong:reason+'。別の車両へ移すと解消できます。',
      canFix:true,fixLabel:'解消（移動先を選ぶ）',fixAttr:`data-resolve="${veh.v}/${p.no}"`});
  }
  function seatPop(veh,seatId){
    const sug=F.suggestSeat(veh,seatId);
    const reason=F.seatBadReason(veh,seatId);
    // 理由ごとに文言を切替：wheel=車椅子席でない / ease=乗りやすさのこだわりと矛盾
    const o=reason==='wheel'
      ? {title:'車椅子席と不一致',
         msg:'車椅子席でない座席です',
         descLong:'車椅子をご利用の方が車椅子席以外の席に割り当てられています。空いている車椅子席へ自動で移し、矛盾を解消します。',
         desc:`<span class="d-old">一般席</span>${I('cr',12)}<span class="d-new">車椅子席へ</span>`}
      : {title:'席こだわりと矛盾',
         msg:'乗りやすさのこだわりと矛盾（乗りにくい席）',
         descLong:'この利用者は乗りにくい席に割り当てられています。空いている乗りやすい席へ自動で移し、矛盾を解消します。',
         desc:`<span class="d-old">乗りにくい席</span>${I('cr',12)}<span class="d-new">乗りやすい席へ</span>`};
    return buildPop({extraCls:'',badge:'席の最適化',title:o.title,reason:o.msg,
      descLong:o.descLong,desc:o.desc,
      canFix:!!sug,fixLabel:'自動振り分けで解消',fixAttr:`data-apply="${veh.v}/${seatId}"`,noFix:'振り分け先がありません'});
  }

  /* ---------- ボード全体 ---------- */
  let gridScroll=0;
  // ボードの並び順：dep=出発時刻順 / vno=号車順。色は号車に固定するため元のindexを渡す
  const boardOrder=()=>sortMode==='vno'?F.vehicles.slice():[...F.vehicles].sort((a,b)=>F.toMin(a.dep)-F.toMin(b.dep));
  const origIdx=v=>F.vehicles.indexOf(v);
  function renderBoard(){
    const b=el('board'), sc=b.scrollTop, vs=boardOrder();
    if(seatView==='grid'){
      // ⑦ グリッド：左=時刻表1列 / 右=座席vanを2列グリッド。左右別スクロールを比率同期（同じ車両を表示）
      b.className='board gridmode';
      b.innerHTML=`<div class="tt-col">${vs.map(v=>ttCell(v,origIdx(v))).join('')}</div>`
        +`<div class="seat-col"><div class="seat-deck">${vs.map(v=>seatCell(v,origIdx(v))).join('')}</div></div>`;
      syncGridScroll();
    }else{
      // 時間割と座席のペアを同じ行に置き、狭い画面では車両ごとに縦に並べる。
      b.className='board split';
      b.innerHTML=vs.map(v=>`<section class="route-pair" aria-label="${v.v} ${vname(v)}">${ttCell(v,origIdx(v))}${seatCell(v,origIdx(v))}</section>`).join('');
      b.scrollTop=sc;
    }
    updateCnav();
  }

  /* ---------- 矛盾ジャンプ フローティングチップ（Figma 1263-1879） ----------
     矛盾席(.seat.bad)が「存在し、かつ可視域の外にある」ときだけ上/下チップを表示。
     クリックで一番近い矛盾席へスムーススクロール。 */
  let cnavUp=null, cnavDown=null;
  function cnavArrow(up){
    const d=up?'M9 3.5v11M4.5 8 9 3.5 13.5 8':'M9 14.5v-11M4.5 10 9 14.5 13.5 10';
    return `<svg class="cnav-ic" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function ensureCnav(){
    const mv=document.querySelector('.mainview'); if(!mv)return null;
    let wrap=document.getElementById('cnav');
    if(!wrap){
      wrap=document.createElement('div'); wrap.id='cnav';
      wrap.innerHTML=`<button class="cnav up" type="button">${cnavArrow(true)}<span>矛盾の箇所へ</span></button>`
                    +`<button class="cnav down" type="button">${cnavArrow(false)}<span>矛盾の箇所へ</span></button>`;
      mv.appendChild(wrap);
      wrap.querySelector('.cnav.up').addEventListener('click',()=>jumpCnav('up'));
      wrap.querySelector('.cnav.down').addEventListener('click',()=>jumpCnav('down'));
    }
    return wrap;
  }
  function positionCnav(){
    const board=el('board'), wrap=document.getElementById('cnav'), mv=document.querySelector('.mainview');
    if(!board||!wrap||!mv)return;
    const br=board.getBoundingClientRect(), mr=mv.getBoundingClientRect();
    wrap.style.top=(br.top-mr.top)+'px'; wrap.style.left=(br.left-mr.left)+'px';
    wrap.style.width=br.width+'px'; wrap.style.height=br.height+'px';
  }
  function updateCnav(){
    const wrap=ensureCnav(); if(!wrap)return;
    const up=wrap.querySelector('.cnav.up'), dn=wrap.querySelector('.cnav.down');
    const board=el('board'), scr=document.querySelector('.win')?.dataset.screen;
    if(!board||scr!=='detail'||seatView!=='van'){cnavUp=cnavDown=null;up.classList.remove('show');dn.classList.remove('show');return;}
    const bads=[...board.querySelectorAll('.cell.right .seat.bad')];
    const br=board.getBoundingClientRect();
    let above=null, below=null;
    bads.forEach(elm=>{const r=elm.getBoundingClientRect();
      if(r.bottom < br.top+6) above=elm;
      else if(r.top > br.bottom-6 && !below) below=elm;});
    cnavUp=above; cnavDown=below;
    up.classList.toggle('show', !!above);
    dn.classList.toggle('show', !!below);
    positionCnav();
  }
  function jumpCnav(dir){
    const t=dir==='up'?cnavUp:cnavDown; if(!t)return;
    t.scrollIntoView({behavior:'smooth',block:'center'});
    setTimeout(updateCnav,420);
  }
  el('board').addEventListener('scroll',updateCnav,{passive:true});
  window.addEventListener('resize',()=>{positionCnav();updateCnav();});
  function syncGridScroll(){
    const tt=el('board').querySelector('.tt-col'), scol=el('board').querySelector('.seat-col');
    if(!tt||!scol)return;
    // ペースを「車両基準」に調整：ピクセル比率でなく“何台目＋車両内の割合”を左右で一致。
    // スクロール連動で滑らか、こだま無視でブレ無し。1px未満は動かさない。
    const tops=(col,sel)=>boardOrder().map(v=>{const c=col.querySelector(`${sel}[data-vcell="${v.v}"]`);return c?c.offsetTop:null;});
    const ms=tops(tt,'.cell.left'), md=tops(scol,'.cell.right');
    const prog=(a,y)=>{let i=0;for(let k=0;k<a.length;k++){if(a[k]!=null&&a[k]<=y+1)i=k;else if(a[k]!=null)break;}
      const nx=a[i+1], range=nx!=null?nx-a[i]:Math.max(1,y-a[i]+1); return i+Math.min(1,Math.max(0,(y-a[i])/Math.max(1,range)));};
    const toY=(a,p,max)=>{const i=Math.min(a.length-1,Math.max(0,Math.floor(p))); if(a[i]==null)return 0;
      const nx=a[i+1], range=nx!=null?nx-a[i]:0; return Math.max(0,Math.min(max,a[i]+(p-i)*range));};
    let suppress=null;
    // 左駆動：車両基準で右を合わせる（アライメント良）
    tt.onscroll=()=>{
      gridScroll=tt.scrollTop;
      if(suppress===tt){suppress=null;return;}
      const target=Math.round(toY(md, prog(ms,tt.scrollTop), scol.scrollHeight-scol.clientHeight));
      if(Math.abs(scol.scrollTop-target)>1){suppress=scol;scol.scrollTop=target;}
    };
    // 右駆動：比率で左を滑らかに（2列由来の飛びを回避）
    scol.onscroll=()=>{
      if(suppress===scol){suppress=null;return;}
      const sm=scol.scrollHeight-scol.clientHeight, dm=tt.scrollHeight-tt.clientHeight;
      const target=sm>0?Math.round((scol.scrollTop/sm)*dm):0;
      if(Math.abs(tt.scrollTop-target)>1){suppress=tt;tt.scrollTop=target;gridScroll=tt.scrollTop;}
    };
    { tt.scrollTop=gridScroll; suppress=scol; scol.scrollTop=Math.round(toY(md,prog(ms,gridScroll),scol.scrollHeight-scol.clientHeight)); }
  }
  function pubBtns(){
    return edited?`<button class="btn ghost" data-tip="編集前の状態に戻します" data-reset>元に戻す</button><button class="btn pri" data-tip="編集内容を全員に公開します" data-pub>${I('check',14)} 全ての編集を公開</button>`
                 :`<span class="btn pri done" role="status">${headerIcon('published')}全プラン公開中</span>`;
  }
  function renderActions(){ el('tbpub').innerHTML=pubBtns(); }   // 公開はトップバーのみ（一括最適化は廃止）

  /* ---------- 画面ルーター（送迎プラン一覧 ⇄ 詳細） ---------- */
  let screen='list', plan='am';     // screen: list=一覧 / detail=詳細、plan: am=お迎え / pm=お送り
  const DATES=['11/22(日)','11/23(月)','11/24(火)','11/25(水)']; let crumbDate='11/23(月)';   // パンくずの日付（切替可）
  function syncTopbar(){
    const status=document.getElementById('tbStatus'), issue=document.getElementById('tbIssue');
    // LN（ローカルナビ）：詳細＝ステータス文＋矛盾の割当カウント。一覧＝非表示（Figma 1263-1567）
    if(status) status.innerHTML = screen==='detail' ? `${headerIcon('status')}<span>出席者の制約に基づいて割当済み</span>` : '';
    if(issue){
      if(screen==='detail'){const iss=F.ISS();
        issue.innerHTML=`<span class="l">矛盾の割当</span><b>${iss}</b>`;
        issue.classList.toggle('err', iss>0);}
      else issue.innerHTML='';
    }
    renderCrumb();
  }
  // パンくず（日付バー案d）：送迎プラン / 日付 / 便▾（便はお迎え/お送りのドロップダウン）
  const caret=`<svg class="crumb-caret" viewBox="0 0 16 16" width="12" height="12"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function renderCrumb(){
    const c=document.querySelector('.tb-crumb'); if(!c)return;
    const label=plan==='pm'?'お送り':'お迎え';
    // 戻る矢印はトップバー左に独立配置。ここは「日付 便のプラン」をプレーン太字タイトルで表示（Figma 1263-694・ドロップダウン無し）
    if(screen==='detail'){
      c.innerHTML=`<span class="tb-ttl-txt">${crumbDate} ${label}のプラン</span>`;
    }else{
      c.innerHTML=`${dateDrop()}`;
    }
  }
  function switchPlan(id){ plan=id; F.setPlan(id); edited=false; changedKeys=[]; renderAll(); }
  // 日付ピッカー（カレンダー）。2026年11月。日付クリックで crumbDate を更新
  function calHTML(){
    const y=2026,m=10,WK=['日','月','火','水','木','金','土'];
    const startDow=new Date(y,m,1).getDay(), days=new Date(y,m+1,0).getDate();
    let cells='';
    for(let i=0;i<startDow;i++)cells+='<span class="cal-x"></span>';
    for(let d=1;d<=days;d++){const lab=`11/${String(d).padStart(2,'0')}(${WK[new Date(y,m,d).getDay()]})`;
      cells+=`<button class="cal-d${lab===crumbDate?' on':''}" data-crumb-date="${lab}">${d}</button>`;}
    return `<div class="cal"><div class="cal-hd">2026年11月</div><div class="cal-wk">${WK.map(w=>`<span>${w}</span>`).join('')}</div><div class="cal-g">${cells}</div></div>`;
  }
  const dateDrop=()=>`<span class="crumb-drop"><button class="crumb-mid" data-crumb-toggle>${crumbDate}${caret}</button><div class="crumb-menu cal-menu">${calHTML()}</div></span>`;
  // ホームの見た目は .win[data-home] で切替。送迎データは各案で共通。
  const planDate=()=>String(F.DATE||'').replace(/^\d{4}\//,'').replace('（','(').replace('）',')'); // 2026/09/14（月）→09/14(月)
  const homeVariant=()=>document.querySelector('.win').dataset.home;
  let workspaceFilter='all';
  const workspaceFilters=[['all','すべて'],['am','お迎え'],['pm','お送り']];
  const hasWorkspacePlans=()=>crumbDate==='11/23(月)';
  function renderPlanList(){
    if(homeVariant()==='workspace')renderHomeWorkspace();
    else if(homeVariant()==='panel')renderHomePanel();
    else renderHomeBoard();
  }
  // 図1：Trello ボード一覧ふう（サブサイドバー＋ボード風カード）
  function renderHomeBoard(){
    const host=el('planlist'); if(!host)return;
    const atts=F.attending, inits=atts.slice(0,4).map(p=>p.nm.trim().charAt(0)), more=Math.max(0,atts.length-4);
    // 選択日（crumbDate）で1日分を表示。今日=09/13。日付に応じて運行ステータスを出し分け
    const dayNum=parseInt(crumbDate.slice(3,5))||23, isTmr=crumbDate==='11/23(月)', isTdy=crumbDate==='11/22(日)';
    const st = dayNum<=22 ? {t:'送迎済み',c:'done'} : {t:'予定',c:'plan'};
    const real = isTmr;   // データがあるのは明日(09/14)のみ。他日はプレースホルダ
    const dayChip = isTmr?'<span class="pl-tmr">明日</span>':isTdy?'<span class="pl-tmr today">本日</span>':'';
    const box=(ic,l,v)=>`<span class="pl-s"><span class="pl-si">${I(ic,18)}</span><span class="pl-sl">${l}</span><b>${v}</b></span>`;
    // 情報設計を旧カードに寄せる：サムネ＋[タイトル＋ステータス]＋時間帯＋3指標
    const bcard=p=>`<button class="bcard rich"${real?` data-plan="${p.id}"`:' data-home-past'}>
        <span class="bcard-thumb bt-${p.id}${real?'':' past'}"><span class="bcard-grid"></span>${I('truck',30)}</span>
        <span class="bcard-body">
          <span class="bcard-top"><span class="bcard-nm">${p.nm}</span><span class="bstatus ${st.c}">${st.t}</span></span>
          <span class="bcard-span">${p.span}</span>
          <span class="pl-stats">${box('truck','送迎車両',F.vehicles.length+'/'+F.vehicles.length)}${box('person','利用者',atts.length+'/'+atts.length)}${box('check','未整合',p.ng)}</span>
        </span>
      </button>`;
    const userCard=`<button class="bcard" data-home-users>
      <span class="bcard-thumb bt-users">${inits.map(n=>`<span class="bc-av">${n}</span>`).join('')}<span class="bc-av more">+${more}</span></span>
      <span class="bcard-ft"><span class="bcard-nm">利用者</span><span class="bcard-sub"><span class="bcard-time">${atts.length} 名</span></span></span>
    </button>`;
    host.innerHTML=`<div class="home">
      <aside class="home-nav">
        <button class="hn-item on">${I('grid',16)}ボード</button>
        <button class="hn-item">${I('home',16)}ホーム</button>
        <div class="hn-sep"></div>
        <div class="hn-ws">ワークスペース</div>
        <button class="hn-item hn-wsitem"><span class="hn-logo">G</span>gugenca${caret}</button>
      </aside>
      <div class="home-main">
        <div class="home-datebar">${dayChip}<span class="crumb-drop pl-date-drop"><button class="pl-date" data-crumb-toggle>${crumbDate}${caret}</button><div class="crumb-menu cal-menu">${calHTML()}</div></span></div>
        <section class="home-sec">
          <h3 class="home-h">${I('route',18)}送迎プラン</h3>
          <div class="home-cards">${F.PLANS.map(bcard).join('')}</div>
        </section>
        <section class="home-sec">
          <h3 class="home-h">${I('people',18)}利用者</h3>
          <div class="home-cards">${userCard}</div>
        </section>
      </div>
    </div>`;
  }
  function workspacePlansHTML(){
    if(!hasWorkspacePlans())return `<p class="workspace-empty">${crumbDate}の送迎プランはありません。</p>`;
    const plans=F.PLANS.filter(p=>workspaceFilter==='all'||p.id===workspaceFilter);
    return `<ul class="workspace-rows">${plans.map(p=>`<li>
      <button type="button" class="workspace-row" data-plan="${p.id}">
        <span class="workspace-row-icon ${p.id}" aria-hidden="true">${I('truck',18)}</span>
        <span class="workspace-row-main"><strong>${p.nm}</strong><span class="workspace-row-meta"><span>${p.span}</span><span>送迎車両 ${F.vehicles.length}/${F.vehicles.length}</span><span>利用者 ${F.attending.length}/${F.attending.length}</span></span></span>
        <span class="workspace-row-end"><span class="workspace-badge${p.pub==='公開済'?' published':''}">${p.pub}</span><span class="workspace-issue">未整合 <strong>${p.ng}</strong></span><span aria-hidden="true">${I('cr',16)}</span></span>
      </button></li>`).join('')}</ul>`;
  }
  function renderHomeWorkspace(){
    const valid=hasWorkspacePlans(), attendees=valid?F.attending:[];
    const [,month,day,weekday]=crumbDate.match(/^(\d+)\/(\d+)\((.)\)$/);
    const nav=[['workspace-top','home','ホーム'],['workspace-plans','route','送迎プラン'],['workspace-users','people','利用者']];
    el('planlist').innerHTML=`<div class="workspace">
      <nav class="workspace-nav" aria-label="送迎ワークスペース">
        <span class="workspace-nav-title"><span class="hn-logo">G</span>gugenca</span>
        ${nav.map(([id,icon,label],i)=>`<a class="hn-item${i===0?' on':''}" href="#${id}">${I(icon,18)}${label}</a>`).join('')}
      </nav>
      <div class="workspace-canvas">
        <div class="workspace-content">
          <header class="workspace-hero" id="workspace-top" tabindex="-1">
            <div class="workspace-hero-copy">
              <p>${Number(month)}月${Number(day)}日${weekday}曜日</p>
              <h1>送迎ワークスペース</h1>
              <p>お迎えとお送りのプランを確認できます。</p>
            </div>
            <svg class="workspace-art" viewBox="0 0 480 160" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
              <path fill="#97c54b" d="M115 0h365v160H48l32-63 65-10z"/>
              <path fill="#83b339" d="M316 0h164v160H374l-46-47 37-56z"/>
              <path fill="#c8e69b" d="M252 0l31 48-26 45-72 15-39-45 29-63z"/>
              <path fill="none" stroke="#e0f2c1" stroke-width="2" d="M113-8l45 74-58 105m174-180l20 53-45 58 49 67m102-181l-19 53 52 52-20 79M73 101l82-35 139-22 87-3 99 24"/>
              <path fill="none" stroke="#315118" stroke-width="2.5" stroke-dasharray="5 7" stroke-linecap="round" d="M152 120c30-40 64-15 102-47s68-23 102 2"/>
              <circle cx="152" cy="120" r="5" fill="#f4fbe8" stroke="#315118" stroke-width="2"/>
              <circle cx="356" cy="75" r="7" fill="#f4fbe8" stroke="#315118" stroke-width="2"/>
            </svg>
            <span class="workspace-hero-tag">${I('route',16)} 送迎プラン ${valid?F.PLANS.length:0}件</span>
          </header>
          <section class="workspace-section" id="workspace-plans" tabindex="-1" aria-labelledby="workspace-plans-heading">
            <div class="workspace-section-head">
              <h2 id="workspace-plans-heading">送迎プラン</h2>
              <div class="workspace-filter" role="group" aria-label="送迎便の絞り込み">${workspaceFilters.map(([value,label])=>`<button type="button" data-workspace-filter="${value}" aria-pressed="${value===workspaceFilter}" aria-controls="workspace-plan-rows">${label}</button>`).join('')}</div>
            </div>
            <div id="workspace-plan-rows" aria-live="polite">${workspacePlansHTML()}</div>
          </section>
          <section class="workspace-section" id="workspace-users" tabindex="-1" aria-labelledby="workspace-users-heading">
            <div class="workspace-section-head"><h2 id="workspace-users-heading">利用者</h2></div>
            ${attendees.length?`<details class="workspace-attendees">
              <summary><span class="workspace-row-icon" aria-hidden="true">${I('people',18)}</span><span class="workspace-row-main"><strong>出席者一覧</strong><span class="workspace-row-meta">${attendees.length}名</span></span><span class="workspace-disclosure">${caret}</span></summary>
              <ul class="workspace-names">${attendees.map(p=>`<li>${p.nm}</li>`).join('')}</ul>
            </details>`:`<p class="workspace-empty">${crumbDate}の出席者データはありません。</p>`}
          </section>
        </div>
      </div>
    </div>`;
  }
  // 従来の左パネル（日付・出席者・アバター・プランカード）＋右エンプティステート
  function renderHomePanel(){
    const host=el('planlist'); if(!host)return;
    const atts=F.attending, inits=atts.slice(0,4).map(p=>p.nm.trim().charAt(0)), more=Math.max(0,atts.length-4);
    const box=(ic,l,v)=>`<span class="pl-s"><span class="pl-si">${I(ic,18)}</span><span class="pl-sl">${l}</span><b>${v}</b></span>`;
    const card=p=>`<button class="pl-card" data-plan="${p.id}">
        ${p.unread?'<span class="pl-unread"></span>':''}
        <span class="pl-top"><span class="pl-nm">${p.nm}</span><span class="pl-badge${p.pub==='未公開'?' off':''}">${p.pub}</span></span>
        <span class="pl-span">${p.span}</span>
        <span class="pl-stats">${box('truck','送迎車両',F.vehicles.length+'/'+F.vehicles.length)}${box('person','利用者',atts.length+'/'+atts.length)}${box('check','未整合',p.ng)}</span>
      </button>`;
    host.innerHTML=`<div class="pl-layout">
      <aside class="pl-side">
        <div class="pl-datebar"><span class="pl-tmr">明日</span><span class="crumb-drop pl-date-drop"><button class="pl-date" data-crumb-toggle>${crumbDate}${caret}</button>
          <div class="crumb-menu cal-menu">${calHTML()}</div></span></div>
        <div class="pl-att"><span class="pl-attn">出席者 <b>${atts.length}</b></span><span class="pl-sync">${I('redo',14)}同期済み</span></div>
        <div class="pl-avatars">${inits.map(n=>`<span class="pl-av">${n}</span>`).join('')}${more?`<span class="pl-av more">+${more}</span>`:''}</div>
        <div class="pl-cards">${F.PLANS.map(card).join('')}</div>
      </aside>
      <div class="pl-empty"><div class="pl-empty-ic">${I('truck',72)}</div><p class="pl-empty-t">プランを選択すると<br>ここに詳細が表示されます</p></div>
    </div>`;
  }
  function renderAll(){
    document.querySelector('.win').dataset.screen=screen; syncTopbar();
    if(screen==='list'){renderPlanList();return;}
    renderStats();renderBoard();renderActions();applyChanged();
    const P=F.PLANS.find(x=>x.id===plan); if(P)P.ng=F.ISS();   // 一覧の「未整合」を実数で更新
  }
  function openPlan(id){ plan=id; F.setPlan(id); screen='detail'; edited=false; changedKeys=[]; renderAll(); }
  function goList(){ closeSearch(); screen='list'; renderAll(); }
  renderAll();

  /* デザイン案の切替パネル（4案を1つに統合・超小さく最小化可能） */
  (function designSwitch(){
    const win=document.querySelector('.win');
    const GROUPS=[
      {attr:'card',  label:'カルテ',  opts:[['c','C タブ'],['d','D プロフ固定']], karte:true, def:'c'},
      {attr:'states',label:'状態',    opts:[['','既定'],['md3','MD3 state layers']], render:false},
      {attr:'tt',    label:'時刻表',  opts:[['','既定(クルー上)'],['a','クルー下+時間帯']], render:true},
      {attr:'pop',   label:'矛盾ポップ',opts:[['','既定'],['a','提案型'],['b','解説型']], render:true},
      {attr:'vcheck',label:'矛盾チップ',opts:[['on','表示'],['off','非表示']], def:'on'},
      {attr:'gn',    label:'GN',      opts:[['','既定'],['a','塗りピル'],['b','アイコンのみ'],['c','左アクセント'],['d','横ラベル'],['e','丸アイコン']], render:false},
      {attr:'hdr',   label:'日付バー',opts:[['','既定'],['a','チップ'],['b','カード'],['c','ミニマル'],['d','パンクズ']], render:true},
      {attr:'mact',  label:'公開ボタン',opts:[['','既定'],['a','成功チップ'],['b','ブランド淡'],['c','アウトライン']], render:false},
      {attr:'sortui',label:'並び替えUI',opts:[['on','あり'],['off','なし']], def:'on'},
      {attr:'svbtn', label:'表示切替',  opts:[['','既定(埋込)'],['a','ヘッダー(ローカルナビ)'],['b','フローティング']], render:false},
      {attr:'home',  label:'ホーム',   opts:[['','ボード(図1)'],['panel','左パネル'],['workspace','ワークスペース(図2)']], render:true},
      {attr:'ln',    label:'LN',      opts:[['','既定'],['a','ボタン'],['b','バッジ'],['c','CTA']], render:false},
      {attr:'pubdlg',label:'公開確認',opts:[['','既定(即時)'],['a','警告型'],['b','設定ポップ'],['c','ミニマル']], render:false},
    ];
    const box=document.createElement('div');box.className='dswitch';box.dataset.open='0';
    const rows=GROUPS.map(g=>`<div class="dsw-g"><span class="dsw-l">${g.label}</span><div class="dsw-opts" data-g="${g.attr}">${g.opts.map(([v,l])=>`<button data-v="${v}" class="${v===(g.def||'')?'on':''}" aria-pressed="${v===(g.def||'')}">${l}</button>`).join('')}</div></div>`).join('');
    const markChoice=(opts,active)=>opts.querySelectorAll('[data-v]').forEach(b=>{
      b.classList.toggle('on',b===active);
      b.setAttribute('aria-pressed',String(b===active));
    });
    box.innerHTML=`<button class="dsw-chip" title="デザイン案">案</button>
      <div class="dsw-panel"><div class="dsw-hd"><b>デザイン案</b><button class="dsw-min" title="最小化">–</button></div>
        <div class="dsw-body">${rows}</div>
        <div class="dsw-foot"><button class="dsw-save">既定に保存</button><button class="dsw-reset" title="保存をクリア">リセット</button><button class="dsw-reload" title="ページを再読み込み">${I('redo',12)}リロード</button></div></div>`;
    document.body.appendChild(box);
    box.querySelector('.dsw-chip').onclick=()=>box.dataset.open='1';
    box.querySelector('.dsw-min').onclick=()=>box.dataset.open='0';
    box.querySelectorAll('.dsw-opts').forEach(opts=>{
      const attr=opts.dataset.g, g=GROUPS.find(x=>x.attr===attr);
      opts.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{
        const v=b.dataset.v; if(v)win.dataset[attr]=v; else delete win.dataset[attr];
        markChoice(opts,b);
        if(g.render)renderAll();
        if(g.karte)renderKarte();   // カルテが開いていればレイアウトを即切替
      });
    });
    // 選択肢を既定として保存／復元（per-viewer の localStorage。失敗しても無害）
    const PREF='c73-dsw';
    const curSel=()=>{const o={};GROUPS.forEach(g=>{const on=box.querySelector(`.dsw-opts[data-g="${g.attr}"] .on`);o[g.attr]=on?on.dataset.v:'';});return o;};
    const applyPref=p=>{let needRender=false;GROUPS.forEach(g=>{if(!(g.attr in p))return;const v=p[g.attr];
      const opts=box.querySelector(`.dsw-opts[data-g="${g.attr}"]`);
      const btn=[...opts.querySelectorAll('[data-v]')].find(x=>x.dataset.v===v); if(!btn)return;
      if(v)win.dataset[g.attr]=v; else delete win.dataset[g.attr];
      markChoice(opts,btn);
      if(g.render)needRender=true;});
      if(needRender)renderAll(); renderKarte();};
    try{const saved=JSON.parse(localStorage.getItem(PREF)||'null'); if(saved)applyPref(saved);}catch(e){}
    box.querySelector('.dsw-save').onclick=e=>{const b=e.currentTarget;
      try{localStorage.setItem(PREF,JSON.stringify(curSel())); b.classList.add('saved'); b.textContent='保存しました';
        setTimeout(()=>{b.classList.remove('saved'); b.textContent='既定に保存';},1200);}catch(err){b.textContent='保存できません';}};
    box.querySelector('.dsw-reset').onclick=e=>{try{localStorage.removeItem(PREF);}catch(err){}
      const b=e.currentTarget; b.textContent='クリア済み'; setTimeout(()=>b.textContent='リセット',1000);};
    box.querySelector('.dsw-reload').onclick=()=>location.reload();
  })();
  // 初期カルテ案=A
  if(!document.querySelector('.win').dataset.card)document.querySelector('.win').dataset.card='c';

  /* ---------- 共通 ---------- */
  const vehOf=vn=>F.vehicles.find(x=>x.v===vn);

  /* ---------- #10 undo/redo（状態スナップショット履歴） ---------- */
  const POOL={}; F.vehicles.forEach(v=>v.people.forEach(p=>POOL[p.no]=p));
  function captureState(){return F.vehicles.map(v=>({v:v.v,order:v.people.map(p=>p.no),seat:{...v.seat},ngPair:v.ngPair?v.ngPair.slice():null,drv:v.drv,att:v.att}));}
  function applyState(st){st.forEach(s=>{const veh=vehOf(s.v);
    veh.people=s.order.map(no=>POOL[no]); veh.seat={...s.seat};
    if(s.ngPair)veh.ngPair=s.ngPair.slice(); else delete veh.ngPair;
    veh.drv=s.drv; veh.att=s.att;});}
  let hist=[], hptr=-1;
  function histInit(){hist=[captureState()]; hptr=0; updateUndoRedo();}
  function histPush(){hist=hist.slice(0,hptr+1); hist.push(captureState()); hptr=hist.length-1; updateUndoRedo();}
  function histUndo(){if(hptr<=0)return; hptr--; applyState(hist[hptr]); edited=(hptr>0); changedKeys=[]; renderAll(); updateUndoRedo(); toast('元に戻しました');}
  function histRedo(){if(hptr>=hist.length-1)return; hptr++; applyState(hist[hptr]); edited=(hptr>0); changedKeys=[]; renderAll(); updateUndoRedo(); toast('やり直しました');}
  function updateUndoRedo(){const u=el('btn-undo'),r=el('btn-redo');
    if(u)u.classList.toggle('off',u.disabled=hptr<=0); if(r)r.classList.toggle('off',r.disabled=hptr>=hist.length-1);}
  histInit();   // 初期状態を履歴に記録

  function toast(msg,undo){
    let t=document.querySelector('.toast'); if(t)t.remove();
    t=document.createElement('div'); t.className='toast';
    t.innerHTML=`${I('check',15)}<span>${msg}</span>${undo?'<span class="undo" data-undo>元に戻す</span>':''}`;
    document.body.appendChild(t); requestAnimationFrame(()=>t.classList.add('show'));
    const to=setTimeout(()=>{t.classList.remove('show');setTimeout(()=>t.remove(),200);},3200);
    if(undo)t.querySelector('[data-undo]').onclick=()=>{clearTimeout(to);t.remove();undo();histPush();};
  }
  // 計算中トースト（スピナー）。少し見せてから完了トーストに差し替える演出用
  function toastCalc(msg){
    let t=document.querySelector('.toast'); if(t)t.remove();
    t=document.createElement('div'); t.className='toast calc';
    t.innerHTML=`<span class="spin"></span><span>${msg}</span>`;
    document.body.appendChild(t); requestAnimationFrame(()=>t.classList.add('show'));
  }
  const CALC_MS=720;   // 「計算中」を見せる時間
  // recalc(msg,undo,opts) — opts.calc を渡すと「計算中→完了」の二段演出、flash=車両番号で座席点滅
  function recalc(msg,undo,opts){
    edited=true; opts=opts||{};
    const apply=()=>{ renderAll(); histPush(); markChanged(opts.flash||[],opts.moved); if(msg)toast(msg,undo); };
    if(opts.calc){ toastCalc(opts.calc); setTimeout(apply,CALC_MS); }
    else apply();
  }
  // 再振分で変わった「特定の利用者」の行カード／座席に、次の操作まで持続する .changed を付ける
  // （ホバー/選択とは別デザイン）。再描画を跨いで保持するため changedKeys に記録して applyChanged で再適用。
  function applyChanged(){
    document.querySelectorAll('.changed').forEach(x=>x.classList.remove('changed'));
    changedKeys.forEach(k=>document.querySelectorAll(`[data-k="${k}"]`).forEach(el=>{
      const t=el.classList.contains('tt-row')?el.querySelector('.tt-card'):el; if(t)t.classList.add('changed');
    }));
  }
  function markChanged(keys,moved){ changedKeys=(keys||[]).filter(Boolean); applyChanged(); if(moved)flashOnce(moved); }
  // 動かした本人だけ：ベタ塗りの上に一瞬のフラッシュを重ねる（再描画後に呼ぶこと）
  function flashOnce(key){
    document.querySelectorAll(`[data-k="${key}"]`).forEach(el=>{
      const t=el.classList.contains('tt-row')?el.querySelector('.tt-card'):el;
      if(t){t.classList.remove('flashpulse');void t.offsetWidth;t.classList.add('flashpulse');
        setTimeout(()=>t.classList.remove('flashpulse'),900);}
    });}

  /* ---------- ホバー連動（左右） ---------- */
  el('board').addEventListener('mouseover',e=>{
    // #3/#2 車両詳細ポップオーバーを fixed で表示（overflow で見切れない・横スクロールを生まない）
    const vw=e.target.closest('.vinfo-wrap');
    if(vw){const pop=vw.querySelector('.vpop'); if(pop){const r=vw.getBoundingClientRect();
      pop.style.left=Math.max(8,Math.min(r.left-6,window.innerWidth-250))+'px';
      pop.style.top=Math.min(r.bottom+6,window.innerHeight-330)+'px';
      pop.classList.add('show');}}
    const k=e.target.closest('[data-k]'); if(!k)return;
    document.querySelectorAll('.board .hl').forEach(x=>x.classList.remove('hl'));
    document.querySelectorAll(`[data-k="${k.dataset.k}"]`).forEach(x=>x.classList.add('hl'));
  });
  el('board').addEventListener('mouseout',e=>{
    const vw=e.target.closest('.vinfo-wrap');
    if(vw && !vw.contains(e.relatedTarget)){const pop=vw.querySelector('.vpop');
      if(pop && !pop.classList.contains('pinned'))pop.classList.remove('show');}   // ピン留め中は消さない
    if(e.target.closest('[data-k]'))document.querySelectorAll('.board .hl').forEach(x=>x.classList.remove('hl'));
  });

  /* ---------- クリック（選択連動・提案反映・最適化・N1） ---------- */
  document.addEventListener('click',e=>{
    const filter=e.target.closest('[data-workspace-filter]');
    if(filter){
      workspaceFilter=filter.dataset.workspaceFilter;
      filter.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===filter)));
      el('workspace-plan-rows').innerHTML=workspacePlansHTML();
      return;
    }
    // 送迎プラン一覧：カード→詳細を開く／戻る矢印→一覧へ戻る
    const pcard=e.target.closest('[data-plan]');
    if(pcard){openPlan(pcard.dataset.plan);return;}
    if(e.target.closest('[data-home-users]')){toast('利用者一覧へ（準備中）');return;}  // 利用者カード＝ショートカット
    if(e.target.closest('[data-home-past]')){toast('本日分は送迎済みです');return;}      // 本日(過去)カード
    if(e.target.closest('.tb-back')){ if(screen==='detail')goList(); return; }
    // 車両詳細ポップ：ⓘ クリックで固定（消えない）／再クリックで解除
    const vinfoBtn=e.target.closest('.vinfo');
    if(vinfoBtn){ const vw=vinfoBtn.closest('.vinfo-wrap'), pop=vw.querySelector('.vpop');
      const willPin=!pop.classList.contains('pinned');
      closeVehicleInfo();
      if(willPin){const r=vw.getBoundingClientRect();
        pop.style.left=Math.max(8,Math.min(r.left-6,window.innerWidth-250))+'px';
        pop.style.top=Math.min(r.bottom+6,window.innerHeight-330)+'px';
        pop.classList.add('pinned','show');
        vinfoBtn.setAttribute('aria-expanded','true');}
      return; }
    if(!e.target.closest('.vpop'))closeVehicleInfo(); // 外側クリックで解除
    // パンくず（案d）：一覧へ／便ドロップダウン開閉／お迎え・お送り切替
    if(e.target.closest('[data-crumb-list]')){ if(screen==='detail')goList(); return; }
    const ctog=e.target.closest('[data-crumb-toggle]');
    if(ctog){ const drop=ctog.closest('.crumb-drop'), wasOpen=drop.classList.contains('open');
      document.querySelectorAll('.crumb-drop.open').forEach(d=>d.classList.remove('open'));
      if(!wasOpen)drop.classList.add('open'); return; }
    const cpl=e.target.closest('[data-crumb-plan]');
    if(cpl){ switchPlan(cpl.dataset.crumbPlan); return; }
    const cdate=e.target.closest('[data-crumb-date]');
    if(cdate){ crumbDate=cdate.dataset.crumbDate; renderAll(); return; }
    document.querySelectorAll('.crumb-drop.open').forEach(d=>d.classList.remove('open')); // 外側クリックで閉じる
    // ポップオーバーの「閉じる」：この回のホバー中は再表示しない（セルから離れたら戻す）
    if(e.target.closest('[data-dismisspop]')){
      const pop=e.target.closest('.seatpop'), host=pop&&pop.closest('.haspop');
      if(pop){pop.style.display='none'; if(host)host.addEventListener('mouseleave',()=>{pop.style.display='';},{once:true});}
      return;}
    const ap=e.target.closest('[data-apply]');
    if(ap){const[vn,id]=ap.dataset.apply.split('/'),veh=vehOf(vn),to=F.suggestSeat(veh,id);
      if(to){const pA=veh.seat[id],pB=veh.seat[to];swapSeat(veh,id,to);
        recalc(`自動で座席を振り分けて矛盾を解消しました`,null,{calc:'座席配置を再計算中…',flash:[pA&&`${vn}/${pA}`,pB&&`${vn}/${pB}`],moved:pA&&`${vn}/${pA}`});}return;}
    // #1 矛盾の解消：ホバー解消ボタン→他車両移動と同じ選択メニュー（提案入り）
    const rs=e.target.closest('[data-resolve]');
    if(rs){const[vn,no]=rs.dataset.resolve.split('/'),veh=vehOf(vn),p=veh.people.find(x=>x.no===no);
      openConflictResolve(rs,veh,p); return;}
    // #10 undo / redo
    if(e.target.closest('#btn-undo')){histUndo();return;}
    if(e.target.closest('#btn-redo')){histRedo();return;}
    // #13 検索候補 → 当該車両／利用者にフォーカス
    const go=e.target.closest('[data-go]');
    if(go){
      if(screen==='list'&&homeVariant()==='workspace')openPlan(plan);
      focusVehicle(go.dataset.go,go.dataset.no);el('searchInput').value='';closeSearch(true);return;
    }
    // ボードの並び替え：出発順⇄号車順（ドロップダウン選択→再描画でメニューを閉じる）
    const so=e.target.closest('[data-sort]');
    if(so){sortMode=so.dataset.sort; renderStats(); renderBoard(); return;}
    // ⑦ 右の座席配置：車両ビュー⇄グリッド(2×n) 切替（UI組み込みトグル）
    const sv=e.target.closest('[data-sv]');
    if(sv){seatView=sv.dataset.sv; document.querySelector('.win').dataset.seatview=seatView;
      document.querySelectorAll('.svtoggle [data-sv]').forEach(b=>{
        const active=b.dataset.sv===seatView;
        b.classList.toggle('on',active);
        b.setAttribute('aria-pressed',String(active));
      }); renderBoard(); return;}
    // #17 すべて展開/折りたたみ
    if(e.target.closest('[data-collapseall]')){
      if(collapsed.size>=F.vehicles.length)collapsed.clear();
      else F.vehicles.forEach(v=>collapsed.add(v.v));
      renderStats(); renderBoard(); return;}
    // ④ 折りたたみ（同一車両の左右ペインを連動して開閉）
    const cl=e.target.closest('[data-collapse]');
    if(cl){const v=cl.dataset.collapse; collapsed.has(v)?collapsed.delete(v):collapsed.add(v); renderStats(); renderBoard(); return;}
    // ② 車両の詳細情報はホバーのポップオーバーに変更（クリック処理なし）
    const cp=e.target.closest('[data-crew]');
    if(cp){const[role,vn]=cp.dataset.crew.split('/');openCrewPick(cp,role,vehOf(vn));return;}
    // 統計「矛盾の割当」クリック→矛盾のある車両へ自動スクロール（既存踏襲）
    if(e.target.closest('[data-scroll]')){const bad=F.BADV()[0];
      if(bad){const c=document.querySelector(`.cell.left[data-vcell="${bad.v}"]`);if(c)c.scrollIntoView({behavior:'smooth',block:'center'});}return;}
    if(e.target.closest('[data-reset]')){location.reload();return;}
    if(e.target.closest('[data-pub]')){openPubConfirm(e.target.closest('[data-pub]'));return;}
    const kb=e.target.closest('[data-kebab]');
    if(kb){openMenu(kb,kb.dataset.kebab);return;}
  });

  function highlightPassenger(key){
    el('board').querySelectorAll('[data-k]').forEach(item=>{
      item.classList.toggle('sel',item.dataset.k===key);
    });
  }

  // 時間割と座席の強調は押下中のみ。離した位置やドラッグの有無にかかわらず解除する。
  let passengerPress=null, searchFocusTimer;
  function beginPassengerPress(key,input){
    clearTimeout(searchFocusTimer);
    passengerPress=input;
    highlightPassenger(key);
  }
  function endPassengerPress(){
    if(passengerPress===null)return;
    passengerPress=null;
    highlightPassenger(null);
  }
  el('board').addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('[data-kebab],.shandle,.seatpop'))return;
    const item=e.target.closest('[data-k]');
    if(item)beginPassengerPress(item.dataset.k,e.pointerId);
  });
  for(const event of ['pointerup','pointercancel']){
    window.addEventListener(event,e=>{
      if(passengerPress===e.pointerId)endPassengerPress();
    },true);
  }
  el('board').addEventListener('keydown',e=>{
    if(e.repeat||(e.key!=='Enter'&&e.key!==' '))return;
    const item=e.target.closest('.tt-card')?.closest('[data-k]');
    if(item)beginPassengerPress(item.dataset.k,e.key);
  });
  window.addEventListener('keyup',e=>{
    if(passengerPress===e.key)endPassengerPress();
  },true);
  el('board').addEventListener('focusout',()=>{
    if(typeof passengerPress==='string')endPassengerPress();
  });
  window.addEventListener('blur',endPassengerPress);

  /* ---------- ドラッグ（時刻表＝並べ替え交換 / 座席＝入替）→ 同車両再計算 ---------- */
  let dKey=null,dMode=null;
  document.addEventListener('dragstart',e=>{
    const row=e.target.closest('.tt-row.pass[data-s]'), seat=e.target.closest('.seat.pass[data-seat]');
    if(row){dMode='row';dKey=row.dataset.s;row.classList.add('drag-ghost');}
    else if(seat){dMode='seat';dKey=seat.dataset.seat;seat.classList.add('drag-ghost');}
    else return;
    endPassengerPress();
    document.body.classList.add('dragging');   // ドラッグ中はツールチップ(乗りやすさ等)を抑止
    try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dKey);}catch(_){}
  });
  document.addEventListener('dragover',e=>{
    if(!dKey)return;
    if(dMode==='row'){const r=e.target.closest('.tt-row.pass[data-s]');
      if(!r||r.dataset.s.split('/')[0]!==dKey.split('/')[0])return;
      e.preventDefault();
      // A3: 交換ではなく「順番の挿入」。カーソル位置の上半分/下半分で行間に挿入線を出す
      document.querySelectorAll('.insert-before,.insert-after').forEach(x=>x.classList.remove('insert-before','insert-after'));
      const rc=r.getBoundingClientRect(), after=e.clientY>rc.top+rc.height/2;
      r.classList.add(after?'insert-after':'insert-before');return;}
    const c=e.target.closest('.seat.pass[data-seat]');
    if(!c||c.dataset.seat.split('/')[0]!==dKey.split('/')[0])return;
    e.preventDefault();document.querySelectorAll('.drop-ok').forEach(x=>x.classList.remove('drop-ok'));
    if(c.dataset.seat!==dKey)c.classList.add('drop-ok');
  });
  document.addEventListener('drop',e=>{
    if(!dKey)return; e.preventDefault();
    if(dMode==='row'){const r=e.target.closest('.tt-row.pass[data-s]');if(!r){clear();return;}
      const[vn,a]=dKey.split('/'),[vn2,b]=r.dataset.s.split('/'); if(vn!==vn2){clear();return;}
      // A3: 対象カードの間（上半分=前／下半分=後ろ）へ挿入。先頭・末尾も可
      const veh=vehOf(vn), rc=r.getBoundingClientRect(), after=e.clientY>rc.top+rc.height/2;
      const tIdx=veh.people.findIndex(p=>p.no===b); let insertIdx=after?tIdx+1:tIdx;
      const ia=veh.people.findIndex(p=>p.no===a); let fin=insertIdx; if(ia<insertIdx)fin--;
      if(a===b||fin===ia){clear();return;}        // 位置が変わらなければ何もしない
      const nm=veh.people[ia].nm; const[moved]=veh.people.splice(ia,1); veh.people.splice(fin,0,moved);
      F.assignSeats(veh);                         // 順番変更→座席配置も自動で再計算
      recalc(`${nm} の順番を変更 → 到着時刻と座席配置を再計算しました`,null,{calc:'時刻表と座席配置を再計算中…',flash:[`${vn}/${a}`],moved:`${vn}/${a}`});
      clear();return;}
    const c=e.target.closest('.seat.pass[data-seat]');if(!c){clear();return;}
    const[vn,ida]=dKey.split('/'),[vn2,idb]=c.dataset.seat.split('/'); if(vn!==vn2||ida===idb){clear();return;}
    // ★逆方向の再計算：座席を編集したら、席の最新状況をもとに時間割（送迎順＋到着時刻）を再振分
    const veh=vehOf(vn); const pA=veh.seat[ida], pB=veh.seat[idb]; const wasSwap=pA!=null&&pB!=null;
    swapSeat(veh,ida,idb); orderFromSeats(veh);
    recalc(`座席を${wasSwap?'入れ替え':'移動'} → 送迎順と到着時刻を再計算しました`,null,{calc:'席をもとに時間割を再振分中…',flash:[pA&&`${vn}/${pA}`,pB&&`${vn}/${pB}`],moved:pA&&`${vn}/${pA}`});clear();
  });
  document.addEventListener('dragend',clear);
  function clear(){document.querySelectorAll('.drag-ghost,.swap-hint,.drop-ok,.insert-before,.insert-after').forEach(x=>x.classList.remove('drag-ghost','swap-hint','drop-ok','insert-before','insert-after'));dKey=null;document.body.classList.remove('dragging');}
  function swapSeat(veh,a,b){const t=veh.seat[a];
    if(veh.seat[b]===undefined)delete veh.seat[a];else veh.seat[a]=veh.seat[b];
    if(t===undefined)delete veh.seat[b];else veh.seat[b]=t;}
  // 席→送迎順の再導出（assignSeats の逆）。乗りにくい席(ease小)の人ほど先に乗車。
  // 車椅子席は最も乗りやすい(ease5相当)＝最後に乗車扱い。席未割当は元の相対順を維持。
  function orderFromSeats(veh){
    const seats=F.seatsOf(veh), easeBy={};
    seats.forEach(s=>{const occ=veh.seat[s.id]; if(occ!=null)easeBy[occ]=s.wheel?5:(s.ease||0);});
    const withIdx=veh.people.map((p,i)=>[p,i]);
    withIdx.sort((A,B)=>{
      const ea=easeBy[A[0].no], eb=easeBy[B[0].no];
      if(ea==null&&eb==null)return A[1]-B[1];
      if(ea==null)return 1; if(eb==null)return -1;
      return ea!==eb?ea-eb:A[1]-B[1];
    });
    veh.people=withIdx.map(x=>x[0]);
  }

  /* ===== 公開確認ダイアログ 3案（.win[data-pubdlg]）===== */
  function doPublish(){ closeMenus(); edited=false; renderAll(); toast('全ての編集を公開しました（担当ドライバーへ配信）'); }
  function gotoConflict(){ closeMenus(); const bad=F.BADV()[0];
    if(bad){const c=document.querySelector(`.cell.left[data-vcell="${bad.v}"]`); if(c)c.scrollIntoView({behavior:'smooth',block:'center'});} }
  function bindPub(root){
    root.querySelectorAll('[data-pub-cancel]').forEach(b=>b.onclick=e=>{e.stopPropagation();closeMenus();});
    root.querySelectorAll('[data-pub-go]').forEach(b=>b.onclick=e=>{e.stopPropagation();doPublish();});
    root.querySelectorAll('[data-pub-review]').forEach(b=>b.onclick=e=>{e.stopPropagation();gotoConflict();});
  }
  function openPubConfirm(btn){
    const win=document.querySelector('.win'); const mode=win.dataset.pubdlg||'';
    if(!mode){ doPublish(); return; }   // 既定＝即時公開（挙動は現状維持）
    closeMenus();
    const iss=F.ISS(), drivers=F.vehicles.length;
    if(mode==='b'){   // Notion風：公開ボタン直下の設定ポップ
      const scrim=document.createElement('div');scrim.className='scrim';scrim.onclick=closeMenus;document.body.appendChild(scrim);
      const r=btn.getBoundingClientRect();
      const pop=document.createElement('div');pop.className='pubpop';
      pop.style.top=Math.min(r.bottom+8,window.innerHeight-230)+'px';
      pop.style.left=Math.max(8,Math.min(r.right-300,window.innerWidth-308))+'px';
      pop.innerHTML=`<div class="pp-hd">プランを公開</div>
        <div class="pp-row"><span class="pp-k">配信先</span><span class="pp-v">担当ドライバー 全${drivers}名</span></div>
        <div class="pp-tg"><span>公開後に自動配信</span><span class="pp-sw on"></span></div>
        ${iss>0?`<div class="pp-warn">${I('warn',14)}<span>矛盾の割当 ${iss}件（未解消）</span><button class="pp-link" data-pub-review>確認</button></div>`
                :`<div class="pp-ok">${I('check',14)}矛盾なし</div>`}
        <div class="pp-foot"><button class="btn ghost" data-pub-cancel>キャンセル</button><button class="btn pri" data-pub-go>公開</button></div>`;
      document.body.appendChild(pop); bindPub(pop); return;
    }
    // a / c ＝中央モーダル（.dbmodal 流用：背景クリックで閉じる）
    const modal=document.createElement('div');modal.className='dbmodal pubdlg';modal.dataset.v=mode;
    modal.onclick=e=>{ if(e.target===modal)closeMenus(); };
    if(mode==='a'){   // Routific風：警告ダイアログ
      modal.innerHTML=`<div class="pubcard var-a">
        <div class="pc-hd warn"><span class="pc-ic">${I('warn',18)}</span><div class="pc-t">このまま公開しますか？</div><button class="pc-x" data-pub-cancel>${I('x',14)}</button></div>
        <div class="pc-bd">
          ${iss>0?`<p class="pc-msg"><b>矛盾の割当が ${iss}件</b> あります。このまま公開すると、担当ドライバーに誤った座席のまま配信されます。</p>`
                 :`<p class="pc-msg">全担当ドライバー（${drivers}名）のアプリへ自動配信されます。</p>`}
          <label class="pc-chk"><input type="checkbox">今後このダイアログを表示しない</label>
        </div>
        <div class="pc-ft"><button class="btn ghost" data-pub-cancel>キャンセル</button>
          ${iss>0?`<button class="btn ghost pc-review" data-pub-review>${I('warn',14)}矛盾を確認</button>`:''}
          <button class="btn pri" data-pub-go>${iss>0?'無視して公開':'公開'}</button></div></div>`;
    } else {   // c＝Claude風：ミニマル確認
      modal.innerHTML=`<div class="pubcard var-c">
        <button class="pc-x" data-pub-cancel>${I('x',14)}</button>
        <div class="pc-ttl">プランを公開</div>
        <div class="pc-note">${I('info',14)}<span>公開すると、全担当ドライバー（${drivers}名）のアプリへ自動配信されます。</span></div>
        ${iss>0?`<button class="pc-warnline" data-pub-review>${I('warn',14)}矛盾 ${iss}件（未解消）・確認</button>`:''}
        <button class="btn pri pc-main" data-pub-go>${I('check',14)}公開して通知</button></div>`;
    }
    document.body.appendChild(modal); bindPub(modal);
  }

  /* ===== Trello風 二層メニュー＋マスク ===== */
  let rowMenuTrigger=null;
  function closeMenus(){
    document.querySelectorAll('.scrim,.menu,.menu2,.dbmodal,.crewpop,.pubpop').forEach(x=>x.remove());
    document.querySelectorAll('.tt-row.focus').forEach(x=>x.classList.remove('focus','raised'));
    if(rowMenuTrigger){
      const trigger=rowMenuTrigger;
      rowMenuTrigger=null;
      trigger.setAttribute('aria-expanded','false');
      if(trigger.isConnected)trigger.focus({preventScroll:true});
    }
  }
  window.addEventListener('resize',()=>{if(rowMenuTrigger)closeMenus();});
  el('board').addEventListener('scroll',()=>{if(rowMenuTrigger)closeMenus();},true);
  /* ---------- クルー（運転手／添乗員）指定ポップオーバー ---------- */
  function openCrewPick(elem,role,veh){
    closeMenus();
    const scrim=document.createElement('div');scrim.className='scrim';scrim.onclick=closeMenus;document.body.appendChild(scrim);
    const cur=role==='drv'?veh.drv:veh.att, r=elem.getBoundingClientRect(), ros=F.ROSTER[role==='drv'?'drv':'att'];
    const roleL=role==='drv'?'運転手':'添乗員';
    const pop=document.createElement('div');pop.className='crewpop';
    pop.style.top=Math.max(8,Math.min(r.bottom+6,window.innerHeight-310))+'px';
    pop.style.left=Math.max(8,Math.min(r.left,window.innerWidth-230))+'px';
    // 他の車両に割当済み（名前→号車）。cur本人（この枠の人）は除外し、未割当グループに出す。
    const assigned={};
    F.vehicles.forEach(v=>{const c=role==='drv'?v.drv:v.att; if(c&&c!=='—'&&c!=='当日決定')assigned[c]=v.v;});
    const curReal=cur&&cur!=='—'&&cur!=='当日決定';
    const ck=`<span class="ci-ck">${I('check',14)}</span>`;
    const rAvail=(nm,on)=>`<div class="ci${on?' cur':''}" data-pick="${nm}"><span class="av">${I('person',14)}</span><span class="ci-nm">${nm}</span>${on?ck:''}</div>`;
    const rInact=(nm,meta)=>`<div class="ci inactive"><span class="av">${I('person',14)}</span><span class="ci-nm">${nm}</span><span class="ci-meta">${meta}</span></div>`;
    const others=Object.keys(assigned).filter(nm=>nm!==cur);
    let h=`<div class="ch">${roleL}を選択</div>`;
    // ① 添乗なし（添乗員のみ） ② 当日決定
    if(role==='att')h+=`<div class="ci none${cur==='—'?' cur':''}" data-pick="—"><span class="av">${I('x',13)}</span><span class="ci-nm">添乗なし</span>${cur==='—'?ck:''}</div>`;
    h+=`<div class="ci${cur==='当日決定'?' cur':''}" data-pick="当日決定"><span class="av tbd">${I('clock',14)}</span><span class="ci-nm">当日決定</span>${cur==='当日決定'?ck:''}</div>`;
    // ③ 他の未割当（出勤）＋この枠の本人（チェック）
    h+=`<div class="sec">空いている${roleL}</div>`;
    if(curReal)h+=rAvail(cur,true);
    h+=ros.spare.map(nm=>rAvail(nm,false)).join('');
    // ④ 割当済み（他車両・非アクティブ）
    if(others.length)h+=`<div class="sec">他の車両に割当済み</div>`+others.map(nm=>rInact(nm,assigned[nm])).join('');
    // ⑤ 本日出勤なし（非アクティブ）
    if(ros.off.length)h+=`<div class="sec">本日出勤なし</div>`+ros.off.map(nm=>rInact(nm,'出勤外')).join('');
    pop.innerHTML=h;
    document.body.appendChild(pop);
    pop.querySelectorAll('[data-pick]').forEach(x=>x.onclick=ev=>{ev.stopPropagation();
      const nm=x.dataset.pick;
      if(role==='drv')veh.drv=nm; else veh.att=nm;
      crewChanged.add(veh.v+'/'+role);   // cycle6: 変更したので未伝達(灰✓)に
      closeMenus();
      recalc(`${veh.v} の${role==='drv'?'運転手':'添乗員'}を ${nm==='—'?'なし':nm} に変更しました`);
    });
  }
  function openMenu(kbEl,key){
    closeMenus();
    const row=kbEl.closest('.tt-row'); const r=kbEl.getBoundingClientRect();
    const bounds=row.getBoundingClientRect(), boardBounds=el('board').getBoundingClientRect();
    const top=Math.max(bounds.top,boardBounds.top);
    const bottom=Math.min(bounds.bottom,boardBounds.bottom);
    const scrim=document.createElement('div');scrim.className='scrim scrim--row';scrim.onclick=closeMenus;
    scrim.style.setProperty('--spot-top',`${top}px`);
    scrim.style.setProperty('--spot-left',`${bounds.left}px`);
    scrim.style.setProperty('--spot-width',`${bounds.width}px`);
    scrim.style.setProperty('--spot-height',`${Math.max(0,bottom-top)}px`);
    document.body.appendChild(scrim);
    rowMenuTrigger=kbEl;
    kbEl.setAttribute('aria-expanded','true');
    row.classList.add('focus','raised');
    const[vn,no]=key.split('/'),veh=vehOf(vn),p=veh.people.find(x=>x.no===no);
    const m=document.createElement('div');m.className='menu';
    m.setAttribute('role','dialog');
    m.setAttribute('aria-modal','true');
    m.setAttribute('aria-label',`${p.nm}の操作`);
    m.style.top=Math.max(8,Math.min(r.bottom+6,window.innerHeight-280))+'px';
    m.style.left=Math.max(8,Math.min(r.right-234,window.innerWidth-244))+'px';
    m.innerHTML=`
      <button type="button" class="mi" data-act="move">${I('truck')}他車両に移動</button>
      <button type="button" class="mi" data-act="db">${I('db')}データベースを見る</button>
      <button type="button" class="mi" data-act="ng">${I('person')}同乗NGペアがいる</button>
      <button type="button" class="mi danger" data-act="absent">${I('x')}欠席にする</button>`;
    document.body.appendChild(m);
    const items=m.querySelectorAll('.mi');
    items[0].focus({preventScroll:true});
    m.addEventListener('keydown',e=>{
      if(e.key!=='Tab')return;
      const first=items[0],last=items[items.length-1];
      if(e.target===(e.shiftKey?first:last)){
        e.preventDefault();
        (e.shiftKey?last:first).focus();
      }
    });
    m.querySelectorAll('.mi').forEach(mi=>mi.onclick=ev=>{ev.stopPropagation();
      const a=mi.dataset.act;
      if(a==='move')level2Move(m,veh,p);
      else if(a==='ng')level2NG(m,veh,p);
      else if(a==='db'){closeMenus();openDB(p,veh);}
      else if(a==='absent'){doAbsent(veh,p);}
    });
  }
  function panel2(anchor,title,bodyHTML){
    const isMenu=!!(anchor.classList&&anchor.classList.contains('menu'));
    const r=anchor.getBoundingClientRect();
    const p2=document.createElement('div');p2.className='menu2';
    if(isMenu){ // #9 遷移：前段階（1層目）を隠して同じ位置に2層目を出す（出現でなく遷移）
      anchor.style.display='none';
      p2.style.top=Math.max(8,Math.min(r.top,window.innerHeight-360))+'px';
      p2.style.left=Math.max(8,Math.min(r.left,window.innerWidth-298))+'px';
    }else{
      p2.style.top=Math.max(8,Math.min(r.top,window.innerHeight-360))+'px';
      p2.style.left=Math.max(8,Math.min(r.right+8,window.innerWidth-298))+'px';
    }
    const back=isMenu?`<span class="bk" data-bk title="戻る">${I('cl')}</span>`:'';
    p2.innerHTML=`<div class="hd">${back}${title}<span class="x" data-x>${I('x')}</span></div><div class="bd">${bodyHTML}</div>`;
    document.body.appendChild(p2);
    p2.querySelector('[data-x]').onclick=closeMenus;
    if(isMenu){
      p2.tabIndex=-1;
      (p2.querySelector('input')||p2).focus({preventScroll:true});
      p2.querySelector('[data-bk]').onclick=()=>{p2.remove();anchor.style.display='';anchor.querySelector('.mi')?.focus();};
    }
    return p2;
  }
  // 他車両へ移動する車両ピッカー（他車両移動・NG解消で共通利用）
  function movePanel(anchor,veh,person,title,onMoved){
    const others=F.vehicles.filter(v=>v.v!==veh.v);
    const cap=v=>F.passSeats(v).length-v.people.length;
    const suggest=others.filter(v=>cap(v)>0).sort((a,b)=>cap(b)-cap(a)).slice(0,2);
    const li=(v,sug)=>`<div class="li${sug?' suggest':''}${cap(v)<=0?' full':''}" data-mv="${v.v}"><span class="av">${sug?I('spark',13):v.v.replace('号車','')}</span>${vname(v)}<span class="li-vno">${v.v}</span><span class="meta">${cap(v)<=0?'満席':'空き '+cap(v)}</span></div>`;
    const body=`<div class="srch">${I('search')}<input placeholder="車両を検索" data-f></div>
      ${suggest.length?`<div class="sec">自動提案（空きあり）</div>${suggest.map(v=>li(v,1)).join('')}`:''}
      <div class="sec">すべての車両</div><div data-list>${others.map(v=>li(v)).join('')}</div>`;
    const p2=panel2(anchor,title,body);
    const bind=x=>{if(x.classList.contains('full'))return;x.onclick=()=>{const to=vehOf(x.dataset.mv);const undo=moveTo(veh,person,to);closeMenus();onMoved&&onMoved(to,undo);};};
    p2.querySelectorAll('.li').forEach(bind);
    p2.querySelector('[data-f]').addEventListener('input',e=>{const q=e.target.value;
      p2.querySelector('[data-list]').innerHTML=others.filter(v=>v.v.includes(q)||vname(v).includes(q)||(v.model&&v.model.includes(q))).map(v=>li(v)).join('');
      p2.querySelectorAll('[data-list] .li').forEach(bind);});
    return p2;
  }
  function level2Move(menu,veh,p){
    movePanel(menu,veh,p,'他車両に移動',(to,undo)=>{
      toastCalc('両車両の座席配置を再計算中…');
      setTimeout(()=>{ renderAll(); histPush(); markChanged([`${to.v}/${p.no}`],`${to.v}/${p.no}`);
        toast(`${p.nm} を ${to.v} へ移動 → 両車両の座席を再計算しました`,undo); },CALC_MS);
    });
  }
  // #1 矛盾ホバー「解消」→ 他車両移動と同じ選択メニュー（自動提案入り）
  function openConflictResolve(anchor,veh,p){
    closeMenus();
    const scrim=document.createElement('div');scrim.className='scrim';scrim.onclick=closeMenus;document.body.appendChild(scrim);
    movePanel(anchor,veh,p,'矛盾を解消：移動先を選ぶ',(to,undo)=>{
      toastCalc('座席配置を再計算中…');
      setTimeout(()=>{ renderAll(); histPush(); markChanged([`${to.v}/${p.no}`],`${to.v}/${p.no}`);
        toast(`${p.nm} を ${to.v} へ移動して矛盾を解消しました`,undo); },CALC_MS);
    });
  }
  // 同乗NG：相手を選ぶ→自動で一人を適切な他車両へ振り分けて解消
  function level2NG(menu,veh,p){
    const mates=veh.people.filter(x=>x.no!==p.no);
    const body=`<div class="sec">同じ車両の他の利用者（同乗NGの相手を選択）</div>
      <div>${mates.map(m=>`<div class="li" data-ng="${m.no}"><span class="av">${I('person',15)}</span>${m.nm}<span class="meta">${m.pref==='wheel'?'車椅子':m.pref==='walker'?'歩行器':m.no}</span></div>`).join('')}</div>`;
    const p2=panel2(menu,'同乗NGペアを指定',body);
    p2.querySelectorAll('[data-ng]').forEach(x=>x.onclick=()=>{
      const q=veh.people.find(y=>y.no===x.dataset.ng);
      // #1 すぐ他車両に振り分けず、まず「矛盾」として記録 → 矛盾をホバーして解消
      veh.ngPair=[p.no,q.no];
      closeMenus();
      recalc(`同乗NG（${p.nm} × ${q.nm}）を矛盾として記録しました。矛盾をホバーして解消できます`);
    });
  }
  // 他車両へ移動（移動元・移動先とも座席配置を再計算）。undo関数を返す。
  function moveTo(from,p,to){
    const fromIdx=from.people.findIndex(x=>x.no===p.no), ng=from.ngPair?from.ngPair.slice():null;
    if(from.ngPair&&from.ngPair.includes(p.no))delete from.ngPair;
    from.people=from.people.filter(x=>x.no!==p.no);
    to.people.push(p);
    F.assignSeats(from); F.assignSeats(to);     // ★両車両の座席配置を自動で再計算
    edited=true;   // 描画・履歴・完了トーストは呼び出し側（計算中演出）で行う
    return ()=>{ to.people=to.people.filter(x=>x.no!==p.no);
      from.people.splice(fromIdx,0,p); if(ng)from.ngPair=ng;
      F.assignSeats(from); F.assignSeats(to); renderAll(); };
  }
  function doAbsent(veh,p){
    const idx=veh.people.findIndex(x=>x.no===p.no), ng=veh.ngPair?veh.ngPair.slice():null;
    veh.people=veh.people.filter(x=>x.no!==p.no);
    if(veh.ngPair&&veh.ngPair.includes(p.no))delete veh.ngPair;
    F.assignSeats(veh);                         // 欠席→残りで座席配置を再計算
    closeMenus(); recalc(`${p.nm} を欠席にし、座席配置を再計算しました`,
      ()=>{veh.people.splice(idx,0,p);if(ng)veh.ngPair=ng;F.assignSeats(veh);renderAll();},
      {calc:'座席配置を再計算中…'});  // 欠席＝対象者が消えるため個別ハイライトなし
  }
  // U1-3 こだわりカルテ＝右ドロワー。レイアウトは .win[data-card] で A/C/D 切替
  let karteP=null, karteV=null;
  function openDB(p,veh){
    karteP=p; karteV=veh;
    let panel=document.querySelector('.detailpanel');
    if(!panel){panel=document.createElement('div');panel.className='detailpanel';
      document.querySelector('.mainview').appendChild(panel);requestAnimationFrame(()=>panel.classList.add('on'));}
    renderKarte();
  }
  function closeKarte(){const p=document.querySelector('.detailpanel');
    if(p)p.remove();karteP=null;}
  function renderKarte(){
    const panel=document.querySelector('.detailpanel'); if(!panel||!karteP)return;
    const p=karteP, veh=karteV, mode=(document.querySelector('.win').dataset.card)==='d'?'d':'c';
    const pin=`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.1 2 5 5.1 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.9-3.1-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/></svg>`;
    const pl=x=>x==='wheel'?'車椅子':x==='walker'?'歩行器':'なし';
    const vN=v=>v?`${v.v} ${v.model}`:'未割当';
    const row=(k,v)=>`<div class="kt-row"><span class="kt-k">${k}</span><span class="kt-v">${v||'—'}</span></div>`;
    // オプション項目（選択式）はタグで表示。フリーテキストはプレーン文字のまま
    const tag=t=>`<span class="kt-tag">${t}</span>`;
    const tags=a=>Array.isArray(a)&&a.length?a.map(tag).join('') : 'なし';
    const opt=v=>v&&v!=='なし'?tag(v):'なし';
    const card=(t,rows,hd)=>`<div class="kt-c"><div class="kt-chd">${t}${hd||''}</div><div class="kt-dl">${rows}</div></div>`;
    const map=()=>`<div class="kt-map"><div class="kt-map-grid"></div><span class="kt-pin">${pin}</span><div class="kt-zoom"><button type="button">＋</button><button type="button">－</button></div></div>`;
    // 住所は住所カードに一本化（重複を避けるためプロフィールからは省略）
    const mini=()=>`<div class="kt-mini"><div class="kt-photo">${I('person')}</div><div class="m"><span class="nk">${p.kana}</span><br>${p.sex}・${p.birth}（${p.age}歳）<br>${p.care}</div></div>`;
    const secAssign=card('割当',row('お迎え時の割当車両',vN(veh))+row('お送り時の割当車両',vN(veh)),`<span class="kt-badge">割当済み</span>`);
    // こだわり：出発時間=値、車椅子/順番/車両=選択式タグ、座席の制限/同乗拒否=複数選択タグ
    const secKodawari=card('こだわり',row('出発時間の制限',p.win)+row('車椅子・歩行器',opt(pl(p.pref)))+row('順番の好み',opt(p.orderPref))+row('車両の好み',opt(p.vehPref))+row('座席の制限',tags(p.seatReq))+row('同乗拒否の相手',tags(p.ngmate)));
    // 確認事項：すべてフリーテキスト（タグにしない）
    const secConfirm=card('ドライバー用の確認事項',row('送迎前の準備',p.prep)+row('乗降介助',p.assist)+row('玄関まで',p.genkan));
    const head=`<div class="kt-head"><div class="kt-title" title="${p.nm}">${p.nm}</div><div class="kt-acts"><button class="dp-ib">${I('more',16)}</button><button class="dp-ib" data-x>${I('x',16)}</button></div></div>`;
    // 住所カード：ヘッダー直下にマップを全幅配置（カードは overflow:hidden）、下に住所行
    const secAddr=`<div class="kt-c"><div class="kt-chd">住所</div>${map()}<div class="kt-dl">${row('住所',p.addr)}</div></div>`;
    let body;
    if(mode==='d'){
      // D案：プロフィールを上部に固定（flush）し、下のカードだけ縦スクロール
      body=`${mini()}<div class="kt-body">${secAddr}${secKodawari}${secConfirm}</div>`;
    }else{
      // C案：プロフィール固定＋タブ（こだわり／確認事項／マップ）
      body=`${mini()}<div class="kt-tabs"><button class="kt-tab on" data-t="k">こだわり</button><button class="kt-tab" data-t="c">確認事項</button><button class="kt-tab" data-t="m">マップ</button></div>
        <div class="kt-tabc"><div class="kt-tabp on" data-p="k">${secKodawari}</div><div class="kt-tabp" data-p="c">${secConfirm}</div><div class="kt-tabp" data-p="m"><div class="kt-stack">${secAddr}${secAssign}</div></div></div>`;
    }
    panel.innerHTML=head+body;
    panel.querySelector('[data-x]').onclick=closeKarte;
    panel.querySelectorAll('.kt-tabs .kt-tab').forEach(b=>b.onclick=()=>{
      panel.querySelectorAll('.kt-tab').forEach(x=>x.classList.toggle('on',x===b));
      panel.querySelectorAll('.kt-tabp').forEach(x=>x.classList.toggle('on',x.dataset.p===b.dataset.t));});
  }
  // ② 車両の詳細＝ホバーで出るポップオーバー（写真プレースホルダ付き）
  function vehPopHTML(veh){
    const cap=F.passSeats(veh).length, occ=veh.people.length;
    const wheel=F.seatsOf(veh).filter(s=>s.wheel).length;
    const walker=F.seatsOf(veh).filter(s=>s.walker).length;
    return `<div class="vpop">
      <div class="vpop-photo">${I('truck',30)}<span>${veh.model}</span></div>
      <div class="vpop-nm">${vname(veh)}<span class="vpop-sub">${veh.v}</span></div>
      <div class="vpop-row"><span>車種</span><b>${veh.model}</b></div>
      <div class="vpop-row"><span>車両ナンバー</span><b>${veh.plate||'—'}</b></div>
      <div class="vpop-row"><span>外部車両</span><b>${veh.ext?'はい':'いいえ'}</b></div>
    </div>`;
  }
  /* ---------- #13 検索（候補→当該車両にフォーカス） ---------- */
  function focusVehicle(vn,no){
    const cell=document.querySelector(`.cell.left[data-vcell="${vn}"]`);
    if(cell){cell.scrollIntoView({behavior:'smooth',block:'center'});
      cell.classList.add('flash'); setTimeout(()=>cell.classList.remove('flash'),1600);}
    if(no){
      clearTimeout(searchFocusTimer);
      highlightPassenger(`${vn}/${no}`);
      searchFocusTimer=setTimeout(()=>highlightPassenger(null),2600);
    }
  }
  function closeSearch(restoreFocus=false){
    const trigger=el('searchTrigger');
    trigger.closest('.search').classList.remove('open');
    trigger.setAttribute('aria-expanded','false');
    el('searchPop').classList.remove('on');
    if(restoreFocus&&screen==='detail')trigger.focus();
  }
  (function(){const si=el('searchInput'), sp=el('searchPop'), trigger=el('searchTrigger');
    trigger.addEventListener('click',()=>{
      if(screen!=='detail'){si.focus();return;}
      if(trigger.getAttribute('aria-expanded')==='true'){closeSearch(true);return;}
      trigger.closest('.search').classList.add('open');
      trigger.setAttribute('aria-expanded','true');
      si.focus();
      if(si.value)si.dispatchEvent(new Event('input'));
    });
    si.addEventListener('input',()=>{const q=si.value.trim();
      if(!q){sp.innerHTML='';sp.classList.remove('on');return;}
      const res=[];
      const vehicles=screen==='list'&&homeVariant()==='workspace'&&!hasWorkspacePlans()?[]:F.vehicles;
      vehicles.forEach(v=>{
        if(vname(v).includes(q)||v.v.includes(q))res.push({t:'車両',l:vname(v),s:v.v,v:v.v});
        [['運転手',v.drv],['添乗員',v.att]].forEach(([role,c])=>{if(c&&c!=='—'&&c!=='当日決定'&&c.includes(q))res.push({t:role,l:c,s:v.v,v:v.v});});
        v.people.forEach(p=>{if(p.nm.includes(q)||(p.kana&&p.kana.includes(q)))res.push({t:'利用者',l:p.nm,s:v.v,v:v.v,no:p.no});});
      });
      sp.innerHTML=res.length?res.slice(0,8).map(r=>`<button type="button" class="si-item" data-go="${r.v}"${r.no?` data-no="${r.no}"`:''}><span class="si-type">${r.t}</span><span class="si-label">${r.l}</span><span class="si-sub">${r.s}</span></button>`).join(''):'<div class="si-item empty">該当なし</div>';
      sp.classList.add('on');
    });
    trigger.closest('.search').addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();closeSearch(true);}});
  })();

  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenus();closeVehicleInfo();}});
  // 検索候補の外側クリックで閉じる
  document.addEventListener('click',e=>{if(!e.target.closest('.search'))closeSearch();});
})();
