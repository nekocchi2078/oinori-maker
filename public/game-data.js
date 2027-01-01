// ゲーム、サーバー、共有画像で共通に使うデータ。文章を変えたら `npm run parts` で画像の部品を作り直す
// 1人目 → 2人目 → 3人目の順に、理由が飛躍していく
// 形は [長所, 落とす理由, 印]。印は結末に使う。c=会社の欠点、b=上司に都合が悪い
// 長所が4つある人は、毎回そのうち3つが出る。URLが変わらないよう、追加は4つ目の末尾だけにする
export const PEOPLE=[
 [
  ['佐藤 一郎',[['TOEIC 990点','英語が通じすぎる'],['御社が第一志望','愛が重い'],['簿記1級','経費を見られたくない','cb'],['数字に強い','残業代を計算できる','c']]],
  ['鈴木 花子',[['企業研究を徹底','弊社より弊社に詳しい'],['人の話をよく聞く','部長の話が終わらない','b'],['5か国語を話せる','悪口が全部バレる','c'],['記憶力がいい','求人票の内容を覚えている','c']]],
  ['高橋 健太',[['責任感が強い','責任の所在が判明する','cb'],['明日から働ける','今日から来てほしかった'],['インターン経験3社','うちが変だとバレる','c']]]
 ],[
  ['田中 美咲',[['無遅刻無欠席','部長が気まずい','b'],['起業経験あり','社長が2人になる','b'],['改善提案が得意','改善点が弊社そのもの','c']]],
  ['伊藤 大輔',[['リーダー経験が豊富','課長の席が危ない','b'],['AIを使いこなす','Excel担当が泣く'],['誰とでも仲良くなれる','派閥が崩壊する','c']]],
  ['山本 葵',[['仕事が早い','定時に帰れてしまう','c'],['字がきれい','社長の字が目立つ','b'],['うそをつかない','会議に出せない','c']]]
 ],[
  ['中村 翔',[['世界一周を達成','もう弊社に来る理由がない'],['エベレスト登頂','弊社は3階建て','c'],['宇宙で働いた経験','交通費が出せない','c'],['空を飛べる','通勤手当の区分がない','c']]],
  ['小林 結衣',[['特許を12件取得','弊社は0件','c'],['ノーベル賞候補','電話番を頼みにくい','b'],['国を救った経験','弊社も救われてしまう']]],
  ['加藤 誠',[['未来が見える','弊社の来期が見える','c'],['分身できる','名刺が足りない'],['時を止められる','勤怠が計算できない'],['心が読める','面接官が全員帰った','b']]]
 ]
];
export const TIMEOUT_REASON='なんとなく';
// 合計の秒数（0.1秒単位）がこれ未満なら「即決すぎる」
export const FAST_LIMIT=60;
// これ以下なら「人間ですか？」
export const AI_LIMIT=10;
export const MAX_TIME=150;
export const ENDINGS={
  fast:{mark:'採用',head:'即決すぎる'},
  slow:{mark:'不採用',head:'人の心とかないんか？'},
  late:{mark:'不採用',head:'上司に仕事を振る新人'},
  boss:{mark:'採用',head:'役員の器'},
  ai:{mark:'採用',head:'人間ですか？'},
  whistle:{mark:'不採用',head:'内部告発ですか？'},
  sontaku:{mark:'採用',head:'忖度の達人'}
};
// 理由の番号。0-2は1-3つ目の長所、3は時間切れ、4は4つ目の長所
export const TIMEOUT=3;
export const numberOf=i=>i<3?i:i+1;
const goodOf=(tier,[p,w])=>PEOPLE[tier][p][1][w>TIMEOUT?w-1:w];

// 上から順に調べ、最初に当てはまったものが結末になる
export const endingOf=(picks,time)=>{
  const missed=picks.filter(([,w])=>w===TIMEOUT).length;
  if(missed)return missed===3?'boss':'late';
  if(time<=AI_LIMIT)return 'ai';
  const marked=k=>picks.filter((p,i)=>goodOf(i,p)[2]?.includes(k)).length;
  if(marked('c')===3)return 'whistle';
  if(marked('b')>=2)return 'sontaku';
  return time<FAST_LIMIT?'fast':'slow';
};

// 結果を短い記号にする。例: 05a-22 → 3人分の「誰を・どの理由で」と、2.2秒
// 1文字 = 人の番号(0-2)×4 + 理由の番号(0-3)。4つ目の長所だけは 12 + 人の番号（c, d, e）
export const encode=(picks,time)=>{
  const missed=picks.some(([,w])=>w===TIMEOUT);
  return picks.map(([p,w])=>(w>TIMEOUT?12+p:p*4+w).toString(16)).join('')+(missed?'':`-${time}`);
};
// 正しい記号だけを受け付ける。違うものは null
export const decode=code=>{
  const m=/^([0-9a-e]{3})(?:-(0|[1-9]\d{0,2}))?$/.exec(code);
  if(!m)return null;
  const picks=[...m[1]].map(c=>{const n=parseInt(c,16);return n<12?[n>>2,n&3]:[n-12,4]});
  if(picks.some((p,i)=>p[1]!==TIMEOUT&&!goodOf(i,p)))return null;
  const missed=picks.some(([,w])=>w===TIMEOUT);
  const time=m[2]===undefined?null:+m[2];
  if(missed?time!==null:time===null||time>MAX_TIME)return null;
  return {picks,time,ending:endingOf(picks,time),
    reasons:picks.map((p,i)=>[PEOPLE[i][p[0]][0],p[1]===TIMEOUT?TIMEOUT_REASON:goodOf(i,p)[1]])};
};
