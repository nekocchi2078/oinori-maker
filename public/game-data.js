// ゲーム、サーバー、共有画像で共通に使うデータ。文章を変えたら `npm run parts` で画像の部品を作り直す
// 1人目 → 2人目 → 3人目の順に、理由が飛躍していく
export const PEOPLE=[
 [
  ['佐藤 一郎',[['TOEIC 990点','英語が通じすぎる'],['御社が第一志望','愛が重い'],['簿記1級','経費を見られたくない']]],
  ['鈴木 花子',[['企業研究を徹底','弊社より弊社に詳しい'],['人の話をよく聞く','部長の話が終わらない'],['5か国語を話せる','悪口が全部バレる']]],
  ['高橋 健太',[['責任感が強い','責任の所在が判明する'],['明日から働ける','弊社の心の準備がない'],['インターン経験3社','比べられたくない']]]
 ],[
  ['田中 美咲',[['無遅刻無欠席','部長が気まずい'],['起業経験あり','社長が2人になる'],['改善提案が得意','改善されてしまう']]],
  ['伊藤 大輔',[['リーダー経験が豊富','課長の席が危ない'],['AIを使いこなす','Excel担当が泣く'],['誰とでも仲良くなれる','派閥が崩壊する']]],
  ['山本 葵',[['仕事が早い','定時に帰れてしまう'],['字がきれい','社長の字が目立つ'],['うそをつかない','会議に出せない']]]
 ],[
  ['中村 翔',[['世界一周を達成','もう弊社に来る理由がない'],['エベレスト登頂','弊社は3階建て'],['宇宙で働いた経験','交通費が出せない']]],
  ['小林 結衣',[['特許を12件取得','弊社は0件'],['ノーベル賞候補','電話番を頼みにくい'],['国を救った経験','弊社も救われてしまう']]],
  ['加藤 誠',[['未来が見える','弊社の来期が見える'],['分身できる','名刺が足りない'],['時を止められる','勤怠が計算できない']]]
 ]
];
export const TIMEOUT_REASON='なんとなく';
// 合計の秒数（0.1秒単位）がこれ未満なら「即決すぎる」
export const FAST_LIMIT=60;
export const MAX_TIME=150;
export const ENDINGS={
  fast:{mark:'採用',head:'即決すぎる'},
  slow:{mark:'不採用',head:'人の心とかないんか？'},
  late:{mark:'不採用',head:'仕事が遅い'},
  boss:{mark:'採用',head:'役員の器'}
};
// 合否は「速さ」だけで決まる
export const endingOf=(missed,time)=>missed===3?'boss':missed?'late':time<FAST_LIMIT?'fast':'slow';

// 結果を短い記号にする。例: 05a-22 → 3人分の「誰を・どの理由で」と、2.2秒
// 1文字 = 人の番号(0-2)×4 + 理由の番号(0-2、時間切れは3)
export const encode=(picks,time)=>{
  const missed=picks.filter(([,w])=>w===3).length;
  return picks.map(([p,w])=>(p*4+w).toString(12)).join('')+(missed?'':`-${time}`);
};
// 正しい記号だけを受け付ける。違うものは null
export const decode=code=>{
  const m=/^([0-9ab]{3})(?:-(0|[1-9]\d{0,2}))?$/.exec(code);
  if(!m)return null;
  const picks=[...m[1]].map(c=>{const n=parseInt(c,12);return [n>>2,n&3]});
  const missed=picks.filter(([,w])=>w===3).length;
  const time=m[2]===undefined?null:+m[2];
  if(missed?time!==null:time===null||time>MAX_TIME)return null;
  return {picks,time,ending:endingOf(missed,time),
    reasons:picks.map(([p,w],i)=>{const [name,good]=PEOPLE[i][p];return [name,w===3?TIMEOUT_REASON:good[w][1]]})};
};
