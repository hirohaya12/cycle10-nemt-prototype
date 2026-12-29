// ===== 案A 専用データ＋ロジック（新規生成・挙動は u1/fleet.js を踏襲） =====
// 10車両／40名・車両サイズ可変（標準8/小型5/リフト車=車椅子幅広席）。
// 座席セル種別: crew(添乗/運転) / seat(通常・ease) / wheel(車椅子=幅広span2) / walker(歩行器収納) / empty
window.PLANA=(function(){
  const DEPOT='デイサービスそら';
  const DATE='2026/11/23（月）';
  const WORK={from:'08:00',to:'17:00'};
  // cycle6: 元気度＝乗りやすさ。数字が大きいほど乗りやすい（5段階）。
  // 1助手席(最も乗りにくい) / 2車椅子となり / 3 2列目真ん中 / 4 2列目奥 / 5車椅子席(最も乗りやすい)
  // 席の乗りやすさ＝ユーザー指定の選択肢語彙（乗りやすい/普通/やや乗りにくい/乗りにくい、車椅子席=車椅子）
  const EASE={1:'乗りにくい',2:'やや乗りにくい',3:'普通',4:'乗りやすい',5:'乗りやすい'};
  // 利用者 [氏名, ふりがな, DS番号, 住所, pref(''|wheel|walker), 希望時間帯, 乗車分, 性別, 年齢]
  const R=[
    ['田中 静江','たなか しずえ','DS-001','中野区江古田2-11-6','','08:00 – 08:30',2,'女',82],
    ['小林 清','こばやし きよし','DS-002','中野区江原町1-4-9','walker','08:00 – 08:35',3,'男',78],
    ['渡辺 トミ子','わたなべ とみこ','DS-003','中野区丸山2-8-1','','08:05 – 08:40',2,'女',85],
    ['中村 一郎','なかむら いちろう','DS-004','中野区上高田4-21-7','wheel','08:00 – 08:40',3,'男',80],
    ['林 久子','はやし ひさこ','DS-005','中野区新井1-9-12','','08:05 – 08:40',2,'女',77],
    ['佐藤 太郎','さとう たろう','DS-006','中野区中央4-2-9','','08:15 – 08:30',2,'男',84],
    ['吉田 光男','よしだ みつお','DS-007','中野区本町3-18-4','walker','08:10 – 08:45',3,'男',79],
    ['山口 ハル','やまぐち はる','DS-008','中野区弥生町5-6-20','wheel','08:00 – 08:15',3,'女',88],
    ['松本 和子','まつもと かずこ','DS-009','中野区若宮2-13-5','','08:10 – 08:45',2,'女',81],
    ['井上 茂','いのうえ しげる','DS-010','中野区大和町1-27-3','','08:15 – 08:50',2,'男',76],
    ['山田 英雄','やまだ ひでお','DS-011','中野区沼袋3-24-11','walker','08:30 – 09:00',3,'男',83],
    ['木村 節子','きむら せつこ','DS-012','中野区鷺宮4-7-16','','08:10 – 08:45',2,'女',79],
    ['清水 勇','しみず いさむ','DS-013','中野区白鷺2-19-8','wheel','08:15 – 08:50',3,'男',86],
    ['斎藤 みつ','さいとう みつ','DS-014','中野区上鷺宮3-5-2','','08:20 – 08:55',2,'女',80],
    ['村上 幸子','むらかみ さちこ','DS-015','中野区野方6-14-9','','08:15 – 08:35',2,'女',78],
    ['森 康夫','もり やすお','DS-016','中野区都町1-3-17','','08:20 – 08:55',2,'男',82],
    ['池田 ヨシ','いけだ よし','DS-017','中野区大和町3-22-6','walker','08:20 – 08:55',3,'女',85],
    ['鈴木 花子','すずき はなこ','DS-018','中野区野方5-8-2','','08:30 – 09:00',2,'女',77],
    ['橋本 進','はしもと すすむ','DS-019','中野区中野5-31-4','','08:25 – 09:00',2,'男',81],
    ['石川 テル','いしかわ てる','DS-020','中野区東中野3-12-7','wheel','08:20 – 08:55',3,'女',87],
    ['前田 良一','まえだ りょういち','DS-021','中野区中野2-9-15','','08:25 – 09:00',2,'男',75],
    ['高橋 正','たかはし ただし','DS-022','中野区東中野1-6-14','','08:40 – 09:00',2,'男',83],
    ['藤田 ミヤ','ふじた みや','DS-023','中野区新井5-2-11','','08:25 – 09:00',2,'女',80],
    ['岡田 敏','おかだ さとし','DS-024','中野区松が丘2-17-3','walker','08:30 – 09:05',3,'男',78],
    ['後藤 千代','ごとう ちよ','DS-025','中野区江古田4-6-8','','08:30 – 09:05',2,'女',84],
    ['長谷川 昭','はせがわ あきら','DS-026','中野区沼袋1-18-2','','08:30 – 09:05',2,'男',79],
    ['村田 いと','むらた いと','DS-027','中野区新井3-28-9','wheel','08:25 – 09:00',3,'女',86],
    ['近藤 誠','こんどう まこと','DS-028','中野区上高田1-7-13','','08:35 – 09:10',2,'男',77],
    ['坂本 フミ','さかもと ふみ','DS-029','中野区野方1-21-5','','08:35 – 09:10',2,'女',82],
    ['伊藤 みどり','いとう みどり','DS-030','中野区新井2-30-7','wheel','08:40 – 09:00',3,'女',85],
    ['西村 豊','にしむら ゆたか','DS-031','中野区弥生町2-4-18','','08:35 – 09:10',2,'男',76],
    ['原 キミ','はら きみ','DS-032','中野区本町6-11-2','walker','08:35 – 09:10',3,'女',88],
    ['青木 健','あおき けん','DS-033','中野区中央2-25-6','','08:40 – 09:10',2,'男',80],
    ['福田 スエ','ふくだ すえ','DS-034','中野区南台4-3-9','wheel','08:30 – 09:05',3,'女',83],
    ['太田 昇','おおた のぼる','DS-035','中野区弥生町1-16-4','','08:40 – 09:10',2,'男',78],
    ['三浦 ノブ','みうら のぶ','DS-036','中野区鷺宮1-8-21','','08:40 – 09:10',2,'女',81],
    ['中島 昌','なかじま まさし','DS-037','中野区若宮3-9-7','','08:45 – 09:15',2,'男',79],
    ['金子 ハナ','かねこ はな','DS-038','中野区大和町2-5-14','walker','08:45 – 09:15',3,'女',84],
    ['和田 徹','わだ とおる','DS-039','中野区丸山1-12-3','','08:45 – 09:15',2,'男',77],
    ['大野 文雄','おおの ふみお','DS-040','中野区上鷺宮2-3-10','','08:45 – 09:15',2,'男',82],
    ['千葉 和子','ちば かずこ','DS-041','中野区江古田1-5-2','','08:00 – 08:35',2,'女',80],
    ['大塚 保','おおつか たもつ','DS-042','中野区松が丘2-7-11','','08:00 – 08:35',2,'男',83],
    ['原田 ミエ','はらだ みえ','DS-043','中野区沼袋3-2-6','walker','08:00 – 08:35',3,'女',85],
    ['村田 進','むらた すすむ','DS-044','中野区上高田1-9-4','','08:25 – 09:00',2,'男',78],
    ['岡本 スミ','おかもと すみ','DS-045','中野区新井4-6-18','','08:25 – 09:00',2,'女',81],
    ['栗原 豊','くりはら ゆたか','DS-046','中野区野方5-3-7','','08:25 – 09:00',2,'男',84],
    ['佐久間 実','さくま みのる','DS-047','中野区中央2-8-5','','08:30 – 09:15',2,'男',80],
    ['藤田 静江','ふじた しずえ','DS-048','中野区弥生町3-4-9','','08:30 – 09:15',2,'女',78],
    ['木下 正','きのした ただし','DS-049','中野区新井2-11-6','wheel','08:00 – 08:40',2,'男',82],
    ['荒川 ふみ','あらかわ ふみ','DS-050','中野区中央5-3-14','wheel','08:00 – 08:40',2,'女',85],
    ['内藤 清','ないとう きよし','DS-051','中野区鷺宮2-9-8','wheel','08:25 – 09:10',2,'男',83]
  ].map(a=>{
    const win0=a[5].split('–')[0].trim();
    const winEnd='09:40';    // 希望時間帯の終端。ヘルパー在室終了と同一にして矛盾を無くす
    const o={nm:a[0],kana:a[1],no:a[2],addr:a[3],pref:a[4],
      win:win0+' – '+winEnd,   // 希望時間帯の終端を安全側に＝初期は遅れ0（Figma:送迎時間の矛盾なし）
      dwell:a[6],sex:a[7],age:a[8],
      note:a[4]==='wheel'?'車椅子で乗り移り。前方席を希望。':a[4]==='walker'?'歩行器を収納。乗降に介助。':'特記なし。'};
    // ── U1-3 こだわりDB：既存データ(DS番号/年齢/pref/希望時間帯)からロジカルに生成 ──
    const seed=parseInt(String(a[2]).replace(/\D/g,''))||1, pick=arr=>arr[seed%arr.length];
    // 住所：約3/4はマンション名＋部屋番号。残り(seed%4===0)は一軒家でマンション名なし
    const apt = seed%4!==0;
    if(apt){
      const town=(a[3].split('中野区')[1]||a[3]).replace(/[0-9].*$/,'').trim();   // 町名（丁目の前まで）
      const bnm=pick(['ハイツ','レジデンス','ハウス','パレス','マンション','ハイム','コート']);
      o.addr = `${a[3]} ${town}${bnm} ${seed%5+1}${String(seed%8+1).padStart(2,'0')}号室`;  // 例：…江古田ハイツ 302号室
    }
    o.care = a[4]==='wheel'?pick(['要介護3','要介護4','要介護5']) : a[4]==='walker'?pick(['要介護1','要介護2']) : (a[8]>=85?pick(['要支援2','要介護1']):pick(['要支援1','要支援2']));
    o.birth = `${2026-a[8]}/${String(seed%12+1).padStart(2,'0')}/${String(seed%27+1).padStart(2,'0')}`;
    o.orderPref = seed%5===0?'早い便を希望' : seed%5===1?'遅い便を希望' : 'なし';
    o.vehPref   = seed%7===0?'リフト車を希望' : 'なし';
    o.ngmate    = [];   // 同乗拒否の相手＝複数選択（氏名の配列／初期は空＝なし）
    // 座席の制限＝複数選択（固定オプションの配列。フリーテキストではない）
    o.seatReq   = a[4]==='wheel'?['車椅子','乗り移り可能'] : a[4]==='walker'?['乗りやすい'] : [];
    // 玄関まで：短め（最大2件）。鍵・ヘルパーは全員ではなく、一部は確認事項なし＝特になし
    const gk=[
      apt ? pick([`オートロック：暗証番号 ${1000+seed%9000}`, 'インターホンで呼び出し', null, null])
          : pick([`鍵は玄関右の鍵BOX（番号 ${10+seed%90}）`, 'インターホンで呼び出し', null, null]),
      seed%6===0?'認知症・インターホンに出ないことあり。施設へ電話':null,
      apt&&seed%7===0?'上階・EVあり。玄関まで同行':null,
      a[4]==='walker'?'歩行器を玄関内に収納':null,
      seed%3===0?`ヘルパーが ${winEnd} まで在室`:null
    ].filter(Boolean);
    o.genkan = gk.length ? gk.slice(0,2).join(' ／ ') : '特になし';
    // 乗降介助（表A：身体状況×乗せ方。pref・年齢で出し分け、文はどれも1行）
    o.assist = a[4]==='wheel'
      ? pick(['リフトで後部の車椅子スペースへ。添乗員が誘導。','スロープで乗り込み、車椅子を固定。','電動車椅子の収納に手を貸す。段差で介助。','ドライバーがリフト操作、添乗員が車内で誘導。'])
      : a[4]==='walker'
      ? pick(['歩行器をトランクに収納し、普通席へ。手引き介助。','一度車椅子に移乗し、降車時に歩行器へ戻す。','歩行器を畳んで収納。足元が不安定で手引き介助。','乗り降りは手引き。日により車椅子移乗のことも。'])
      : pick(a[8] < 80
          ? ['特になし','所持品（杖）の収納を確認','自力で乗降可。段差の高い助手席でも可。','最奥・車椅子横の席まで歩ける。']
          : ['特になし','玄関前の段差で手すり介助','真ん中の手すり付き席だと乗りやすい。','すぐ乗れる前方席へ。手引きで誘導。']);
    // 送迎前の準備（お送り時のお弁当持ち帰り中心。多くは特になし）
    o.prep = pick(['帰りにお弁当を持ち帰る。忘れず持たせる','お弁当の持ち帰りあり','特になし','特になし','特になし']);
    return o;
  });

  // 座席レイアウト定義（3カラムグリッド）。cellは種別付き。wheelはspan2(幅広=リフト)。
  // cycle6: ease は「元気度＝乗りやすさ」5段階、数字が大きいほど乗りやすい。
  //   ランキング: 1助手席 / 2車椅子となり / 3 2列目真ん中 / 4 2列目奥 / 5車椅子席
  //   方針: 前列(クルー寄り)ほど乗りにくい=小、後方・窓側・車椅子ほど乗りやすい=大。車椅子幅広=5。
  const LAYOUTS={
    // 8人乗り パターンB（図103 右）＝席の配置と種類：通常3＋予備3(破線)＋車椅子幅広1
    //  r2: 通常×3 / r3: 予備×3(破線) / r4: (空) 車椅子幅広(col2-3)
    van8b:[
      {id:'att',crew:'att'},{id:'gap',empty:true},{id:'drv',crew:'drv'},
      {id:'s1',ease:5},{id:'s2',ease:4},{id:'s3',ease:5},            // 2列目: 窓(奥)=乗りやすい5 / 真ん中=4
      {id:'f1',flex:true,ease:3},{id:'f2',flex:true,ease:3},{id:'f3',flex:true,ease:3},   // 3列目(予備)=他=普通3
      {id:'gap2',empty:true},{id:'w1',ease:5,wheel:true,span:2}      // 車椅子席(幅広)
    ],
    // 標準8人乗り：クルー2＋通常6席（車椅子席なし）
    std:[
      {id:'att',crew:'att'},{id:'gap',empty:true},{id:'drv',crew:'drv'},
      {id:'s1',ease:5},{id:'s2',ease:4},{id:'s3',ease:5},   // 2列目: 窓(奥)=5 / 真ん中=4
      {id:'s4',ease:3},{id:'s5',ease:3},{id:'s6',ease:3}    // 3列目=他=普通3
    ],
    // 車椅子1台対応：通常3席＋車椅子幅広1（＝Figma 1号車）
    v1:[
      {id:'att',crew:'att'},{id:'gap',empty:true},{id:'drv',crew:'drv'},
      {id:'s1',ease:5},{id:'s2',ease:4},{id:'s3',ease:5},   // 2列目: 窓(奥)=5 / 真ん中=4
      {id:'w1',ease:5,wheel:true,span:2},{id:'gap2',empty:true} // 車椅子席=5
    ],
    // 小型5人乗り：クルー2＋通常3席
    mini:[
      {id:'att',crew:'att'},{id:'gap',empty:true},{id:'drv',crew:'drv'},
      {id:'s1',ease:5},{id:'s2',ease:4},{id:'s3',ease:5}    // 2列目: 窓(奥)=5 / 真ん中=4
    ],
    // リフト車（図102 パターンA）＝席の配置と種類を忠実に：通常2＋予備2＋車椅子幅広2＋歩行器収納
    //  r2: 通常 通常 予備(破線) / r3: 予備(破線) 車椅子幅広 / r4: 車椅子幅広 歩行器収納
    lift:[
      {id:'att',crew:'att'},{id:'gap',empty:true},{id:'drv',crew:'drv'},
      {id:'s1',ease:5,near:1},{id:'s2',ease:4,near:2},{id:'f1',flex:true,ease:5,near:3},   // r2: ドアすぐ / やや遠 / 遠(予備窓)
      {id:'f2',flex:true,ease:2,near:1},{id:'w1',ease:5,wheel:true,span:2,near:3},          // r3: 予備(ドア1側) + 車椅子席=遠
      {id:'w2',ease:5,wheel:true,span:2,near:1},{id:'store',walker:true}     // r4: 車椅子席=ドア2すぐ + 歩行器収納
      // near: ドアからの距離(小=すぐ)。ドア1=左側/ドア2=後方下。お迎え=順番先ほど遠い席(奥)、お送り=順番先ほど near 小(手前)
    ]
  };
  const seatsOf=veh=>LAYOUTS[veh.layout]||LAYOUTS.std;
  const passSeats=veh=>seatsOf(veh).filter(s=>s.ease);  // 乗客が座れる席（予備も実容量として算入）
  const seatById=(veh,id)=>seatsOf(veh).find(s=>s.id===id);
  // cycle6: 必要とする「最低限の乗りやすさ」（数字大=乗りやすい）。車椅子=専用席／歩行器=3以上／他=1以上
  const needOf=p=>p.pref==='wheel'?5:p.pref==='walker'?3:1;
  const byNo=no=>R.find(p=>p.no===no);

  // 車両定義：v/号車, layout, dep出発, legs区間分, drv運転, att添乗, m乗客DS番号, model車種
  // 車椅子利用者(004,008,013,020,027,030,034)は車椅子席のある車両にのみ配置。全40名。
  const PLAN=[
    {v:'1号車',layout:'v1',  dep:'08:13',legs:[4,5,4,5,4],drv:'佐野 健',att:'大西 健太',model:'ハイエース',m:['DS-003','DS-002','DS-001','DS-004']},
    {v:'2号車',layout:'lift',dep:'08:24',legs:[5,6,5,4,5,4,4,4],drv:'岩本 誠',att:'小川 みな',model:'キャラバン',m:['DS-007','DS-006','DS-009','DS-049']},
    {v:'3号車',layout:'lift',dep:'08:02',legs:[4,4,5,4,4],drv:'当日決定',att:'—',model:'リフト車',ext:true,m:['DS-011','DS-012','DS-014','DS-008','DS-013']},
    {v:'4号車',layout:'v1',  dep:'08:19',legs:[5,5,4,5,5],drv:'桑原 剛',att:'柴田 あや',model:'ハイエース',m:['DS-015','DS-016','DS-019','DS-020']},
    {v:'5号車',layout:'std', dep:'08:07',legs:[3,3,3,3,2],drv:'南 和彦',att:'高木 るみ',model:'キャラバン',m:['DS-010','DS-018','DS-022','DS-023','DS-047']},
    {v:'6号車',layout:'mini',dep:'08:26',legs:[5,5,5,5],drv:'菅野 学',att:'—',model:'小型バン',m:['DS-021','DS-024']},
    {v:'7号車',layout:'v1',  dep:'08:05',legs:[4,5,4,4,4],drv:'白石 亮',att:'石井 大輔',model:'ハイエース',m:['DS-026','DS-028','DS-017','DS-027']},
    {v:'8号車',layout:'lift',dep:'08:11',legs:[5,4,5,5,5],drv:'当日決定',att:'—',model:'リフト車',ext:true,m:['DS-032','DS-033','DS-042','DS-030','DS-034']},
    {v:'9号車',layout:'mini',dep:'08:16',legs:[5,5,5],drv:'安田 光',att:'内田 のり',model:'小型バン',m:['DS-029','DS-031']},
    {v:'10号車',layout:'van8b',dep:'08:09',legs:[4,5,5,4,4,4,4,4],drv:'当日決定',att:'近藤 亮',model:'ハイエース',ext:true,m:['DS-038','DS-037','DS-039','DS-043','DS-044']}
  ];

  // 座席割当：席配置は「数字の昇順」ではなく、送迎順・乗りやすさ・こだわりで決まる。
  //   ① 車椅子利用者 → 車椅子席（幅広）
  //   ② それ以外 → 乗りやすさで配置。先に乗る人ほど奥（乗りにくい席）、
  //      歩行器・高齢など配慮が要る人ほど入口近く（乗りやすい席）。
  // 時刻表の順番を変えたら、この関数で座席配置も再計算する（1要素の編集→他も再計算）。
  let curPlan='am';   // 'am'=お迎え / 'pm'=お送り（setPlanで切替）
  // dir: 'am'(お迎え)=先に乗る人ほど奥 / 'pm'(お送り)=先に降りる人ほどドア側(乗りやすい席)
  function assignSeats(veh,dir){
    const plan=(dir||curPlan)==='pm'?'pm':'am';
    const seats=seatsOf(veh);
    const chairs=veh.people.filter(p=>p.pref==='wheel');   // 車椅子利用者（送迎順）
    const rest  =veh.people.filter(p=>p.pref!=='wheel');   // その他（送迎順）
    const seat={};
    if(seats.some(s=>s.near!=null)){
      // ── ドア距離で割当（near小=ドアすぐ）。お迎え=順番先ほど奥(遠)／お送り=順番先ほど手前(近) ──
      const doorSort=a=>a.slice().sort((x,y)=>plan==='pm'?x.near-y.near:y.near-x.near);
      // ① 車椅子 → 車椅子席（送迎順×ドア距離）。あふれは通常席へ
      const bays=doorSort(seats.filter(s=>s.ease&&s.wheel)), overflow=[];
      chairs.forEach((p,i)=>{ i<bays.length?seat[bays[i].id]=p.no:overflow.push(p); });
      // ② その他 → 座り心地の良い席から使い（予備は最後）、使う席をドア距離で並べて送迎順に割当
      const riders=rest.concat(overflow);
      const norm=seats.filter(s=>s.ease&&!s.wheel).sort((x,y)=>y.ease-x.ease);
      const used=doorSort(norm.slice(0,riders.length));
      riders.forEach((p,i)=>{ if(i<used.length)seat[used[i].id]=p.no; });
    } else {
      // ── 距離データ未定義の車種は従来どおり ease(乗りやすさ)を奥/手前の近似に使う ──
      const sgn=plan==='pm'?1:-1, idx=p=>veh.people.indexOf(p);
      const wheelIds=seats.filter(s=>s.ease&&s.wheel).map(s=>s.id);
      const normCells=seats.filter(s=>s.ease&&!s.wheel);
      chairs.forEach((p,i)=>{ if(i<wheelIds.length)seat[wheelIds[i]]=p.no; else rest.push(p); });
      const score=p=>(sgn*idx(p)) - (p.pref==='walker'?100:0) - (p.age>=85?20:0);
      const cells=normCells.slice().sort((a,b)=>b.ease-a.ease);
      rest.slice().sort((a,b)=>score(a)-score(b)).forEach((p,i)=>{ if(i<cells.length)seat[cells[i].id]=p.no; });
    }
    // ③ あふれ・未配置 → 残りの空席へ
    const taken=new Set(Object.keys(seat)), placed=new Set(Object.values(seat));
    veh.people.forEach(p=>{ if(!placed.has(p.no)){
      const c=seats.find(s=>s.ease&&!taken.has(s.id)); if(c){seat[c.id]=p.no;taken.add(c.id);placed.add(p.no);} }});
    veh.seat=seat;
  }
  // 車両ナンバー（ナンバープレート）
  const PLATES=['練馬 500 あ 12-34','練馬 500 か 21-07','練馬 800 さ 33-18','練馬 500 な 46-02','練馬 300 は 58-91',
                '練馬 480 ま 11-26','練馬 500 や 64-30','練馬 800 ら 72-15','練馬 300 わ 29-44','練馬 500 き 83-57'];
  const V=PLAN.map((pl,i)=>{const v=Object.assign({},pl,{people:pl.m.map(byNo),seat:{},plate:PLATES[i]});assignSeats(v,'am');return v;});
  // cycle6: 初期状態は矛盾ゼロ（最初から矛盾があるのは不自然）。矛盾はユーザー操作で初めて発生する。

  // ── お迎え(am)／お送り(pm) のプラン切替 ──
  // お送りは「送迎順番（時刻表）を反転」する。座席配置はその反転後の順番どおりに、
  // お迎えと同じ割当ロジック(assignSeats)で振り分けられる（席ロジック自体は反転しない）。
  // pm は各車両の出発を夕方へ(+8h)、希望時間帯を 16:00–17:30 に。
  function setPlan(plan){
    curPlan = plan==='pm' ? 'pm' : 'am';
    V.forEach(v=>{
      if(v._peopleAM===undefined) v._peopleAM=v.people.slice();            // 初回に基準（お迎え）順を退避
      v.people = curPlan==='pm' ? v._peopleAM.slice().reverse() : v._peopleAM.slice();  // お送り＝送迎順番を反転
      if(v._depAM===undefined) v._depAM=v.dep;
      v.dep = curPlan==='pm' ? fmt(toMin(v._depAM)+8*60) : v._depAM;
    });
    R.forEach(p=>{ if(p._winAM===undefined)p._winAM=p.win; p.win = curPlan==='pm'?'16:00 – 17:30':p._winAM; });
    V.forEach(v=>{ v.seat={}; assignSeats(v,curPlan); });                  // 送迎順にそって座席を割当（お送り=先に降りる人ほどドア側）
  }
  const getPlan=()=>curPlan;
  // 送迎プラン一覧用サマリ（当日のプラン＝お迎え/お送り）。ng は詳細を開いた際に実数へ更新。
  const PLANS=[
    {id:'am',nm:'お迎えの送迎',span:'08:00 – 09:00',pub:'公開済',unread:true,ng:0},
    {id:'pm',nm:'お送りの送迎',span:'16:00 – 17:30',pub:'未公開',unread:true,ng:0}
  ];

  const toMin=t=>{const[h,m]=t.split(':').map(Number);return h*60+m;};
  const pad=n=>String(n).padStart(2,'0');
  const fmt=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  function times(veh,order){
    const L=order||veh.people,legs=veh.legs;
    let t=toMin(veh.dep);const rows=[];
    L.forEach((p,k)=>{t+=legs[k%legs.length];rows.push(t);t+=p.dwell;});
    return {dep:toMin(veh.dep),rows,arr:t+legs[L.length%legs.length]};
  }
  const lateOf=(p,arr)=>Math.max(0,arr-toMin(p.win.split('–')[1].trim()));
  // 席が利用者の条件を満たさない＝矛盾。reason: 'wheel'(車椅子席でない) / 'ease'(乗りやすさのこだわりと矛盾) / null
  const seatBadReason=(veh,seatId)=>{
    const s=seatById(veh,seatId),pid=veh.seat[seatId];
    if(!s||!s.ease||!pid)return null;
    const p=veh.people.find(x=>x.no===pid); if(!p)return null;
    if(p.pref==='wheel')return s.wheel?null:'wheel';   // 車椅子は車椅子席でないと矛盾
    if(s.ease<needOf(p))return 'ease';                  // cycle6: 乗りやすさのこだわりと矛盾（必要な乗りやすさ未満の席）
    return null;
  };
  const seatBad=(veh,seatId)=>!!seatBadReason(veh,seatId);
  const badSeats=veh=>Object.keys(veh.seat).filter(id=>seatBad(veh,id));
  function issues(veh){
    const T=times(veh),out=[];
    veh.people.forEach((p,k)=>{const l=lateOf(p,T.rows[k]);
      if(l)out.push({type:'late',who:p.nm,no:p.no,txt:`希望時間より${l}分 遅れ到着`});});
    if(veh.ngPair){
      const a=veh.people.find(p=>p.no===veh.ngPair[0]),b=veh.people.find(p=>p.no===veh.ngPair[1]);
      if(a&&b)out.push({type:'ng',who:a.nm,no:a.no,other:b.no,txt:`${b.nm} と同乗不可`});
    }
    badSeats(veh).forEach(sid=>{const p=veh.people.find(x=>x.no===veh.seat[sid]);const r=seatBadReason(veh,sid);
      if(p)out.push({type:'seat',who:p.nm,no:p.no,seat:sid,reason:r,
        txt:r==='wheel'?'車椅子席でない座席です':'乗りやすさのこだわりと矛盾（乗りにくい席）'});});
    return out;
  }
  const ISS=()=>V.reduce((a,b)=>a+issues(b).length,0);
  const BADV=()=>V.filter(v=>issues(v).length);
  // 提案：矛盾席の人を、条件を満たす空き席へ
  function suggestSeat(veh,seatId){
    const pid=veh.seat[seatId],p=veh.people.find(x=>x.no===pid);
    for(const s of passSeats(veh)){
      if(s.id===seatId)continue;
      const ok=p.pref==='wheel'?s.wheel:(!s.wheel&&s.ease>=needOf(p));   // cycle6: 数字大=乗りやすい
      if(!ok)continue;
      const occ=veh.seat[s.id];
      if(occ){const q=veh.people.find(x=>x.no===occ);
        const backOk=q.pref==='wheel'?!!seatById(veh,seatId).wheel:(!seatById(veh,seatId).wheel&&seatById(veh,seatId).ease>=needOf(q));
        if(!backOk)continue;}
      return s.id;
    }
    return null;
  }
  const attending=V.flatMap(v=>v.people.map(p=>Object.assign({veh:v.v},p)));
  const VCOLOR={};['#7c3aed','#2563eb','#e07b1a','#0d9488','#c2410c','#0891b2','#7e22ce','#b91c1c','#15803d','#4f46e5']
    .forEach((c,i)=>VCOLOR[(i+1)+'号車']=c);
  const lastReturn=()=>{let best=-1,who='';V.forEach(v=>{const a=times(v).arr;if(a>best){best=a;who=v.v;}});
    return {at:fmt(best),veh:who,within:best<=toMin(WORK.to)};};
  const clone=()=>JSON.parse(JSON.stringify(V));

  // クルー名簿：車両に割当済みの人は車両定義から導出。ここでは「出勤・未割当(spare)」と
  // 「本日出勤なし(off)」の予備名簿だけを定義する（クルー選択メニューの分類に使用）。
  const ROSTER={
    drv:{spare:['森田 隆','大久保 洋'],   off:['渡部 修','片山 大']},
    att:{spare:['中野 誠','藤井 めい'], off:['林田 ちか','浜田 亘']}
  };

  return {DEPOT,DATE,WORK,EASE,LAYOUTS,seatsOf,passSeats,seatById,needOf,assignSeats,ROSTER,
          vehicles:V,times,lateOf,seatBad,seatBadReason,badSeats,issues,ISS,BADV,suggestSeat,
          toMin,fmt,attending,all:R,VCOLOR,lastReturn,clone,total:R.length,
          setPlan,getPlan,PLANS};
})();
