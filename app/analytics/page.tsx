'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, X, Compass } from 'lucide-react';

interface Type16Definition {
  no: number;
  code: string;
  title: string;
  feature: string;
  tagline: string;
  imagePath: string;
  paragraphs: string[];
}

const DIAGNOSIS_16_TYPES: Record<string, Type16Definition> = {
  'P-C-H-M': {
    no: 1,
    code: 'P - C - H - M',
    title: 'ムードメーカー',
    feature: '「みんなと楽しめそう！」「今これ来てるよね！」というワクワク感と共感の熱量でパッと動き出します。迷って止まるより、まず飛び込んで場の熱気を上げる推進力があります。',
    tagline: '流行や楽しい話題をすぐ拾ってきて、みんなでワイワイ盛り上がる中心にいる人。',
    imagePath: '/images/types/ムードメーカー.jpg',
    paragraphs: [
      '「みんなと楽しめそう！」「今これ来てるよね！」というワクワク感と共感の熱量でパッと動き出します。迷って止まるより、まず飛び込んで場の熱気を上げる推進力があります。',
      '世間の王道ノリとシェア感覚が噛み合い、初対面でも自然に距離を縮めます。楽しい話題や体験をみんなで分かち合うことで、場の一体感と親しみやすさを生み出します。',
      'いつも明るく楽しそうに見えますが、実は「場がシラけないか」「誰かが浮いていないか」を無意識にスキャンしている気配り屋。予定がぽっかり空くと、ふと寂しさを覚える一面もあります。',
      '文化祭・イベント・飲み会・グループワークなどで「気づいたら中心や盛り上げ役になっていた」「みんなで同じ話題で盛り上がって一体感を味わった経験が何度もあった」はず。逆に、一人きりで黙々と作業する時間が続くと少し物足りなさを感じたことがあるのではないでしょうか。',
    ],
  },
  'P-C-H-U': {
    no: 2,
    code: 'P - C - H - U',
    title: '火付け役',
    feature: '前例や世間の「普通」よりも、「心が震えるか」「面白そうか」という直感と熱量で即決します。まだ誰も目をつけていないアイデアにも飛び込み、最初の火種を作るタイプです。',
    tagline: '「これ絶対面白いからやろうよ！」と直感で新しい波を作り、周りを巻き込む人。',
    imagePath: '/images/types/火付け役.jpg',
    paragraphs: [
      '前例や世間の「普通」よりも、「心が震えるか」「面白そうか」という直感と熱量で即決します。まだ誰も目をつけていないアイデアにも飛び込み、最初の火種を作るタイプです。',
      '独自の面白さへの嗅覚を持ちつつ、そのワクワクを「一緒にやろう！」と仲間に共有したい人。理屈よりも温度感で通じ合う相手と一気に距離を縮まります。',
      'ノリと勢いで動いているように見えて、実は「自分の心が本当に面白がるか」に一切妥協しない純粋なこだわりを持っています。周りがまだ様子見でも、自分から仕掛けて空気を変えたい衝動があります。',
      '「みんながまだ気づいていない面白いもの・場所・遊びをいち早く見つけて周りに勧めた」「自分が言い出しっぺになって企画や新しい流れを作った」経験があるはず。周りが冷めていても「なんでこの面白さが伝わらないんだろう？」と少し悔しくなったこともあるのではないでしょうか。',
    ],
  },
  'P-C-I-M': {
    no: 3,
    code: 'P - C - I - M',
    title: 'こだわり派',
    feature: '周囲の反応や空気感を把握したうえで、最後は「自分が心から好きか」「しっくりくるか」という感情の納得感で選びます。気になるものには迷わず手を伸ばす行動力があります。',
    tagline: '周りの空気はちゃんと読んでいるのに、自分の「好き」やこだわりはブレずに貫く人。',
    imagePath: '/images/types/こだわり派.jpg',
    paragraphs: [
      '周囲の反応や空気感を把握したうえで、最後は「自分が心から好きか」「しっくりくるか」という感情の納得感で選びます。気になるものには迷わず手を伸ばす行動力があります。',
      '世間の共感ポイントや空気はわかるものの、群れて流されることはしません。自分の世界観やペースを大切にしながら、心地よい距離感で人と関わります。',
      '周囲に合わせられる器用さがあるからこそ、「ここだけは譲れない」という自分の核がはっきりしています。好きなもの・推しているものに対しては、感情の熱量もリサーチ力もかなり高めです。',
      '「流行やみんなの意見はわかっているけど、自分が本当に好きなものだけは妥協せず選んだ」「好きなジャンルや趣味になると、気づけばかなり深く調べて語れるようになっていた」経験があるはず。周りに流されそうな場面でも、結局は自分の好きを貫いて後悔しなかったのではないでしょうか。',
    ],
  },
  'P-C-I-U': {
    no: 4,
    code: 'P - C - I - U',
    title: '異端児',
    feature: '「みんながそうするから」という基準には動かず、自分だけの感覚や美意識、心が動くポイントに従って動きます。既存の枠を飛び越えるような選択をしがちです。',
    tagline: 'みんなと全く違う視点や感性を持っていて、ふとした一言でハッとさせられる人。',
    imagePath: '/images/types/異端児.jpg',
    paragraphs: [
      '「みんながそうするから」という基準には動かず、自分だけの感覚や美意識、心が動くポイントに従って動きます。既存の枠を飛び越えるような選択をしがちです。',
      '集団の同調や王道のノリとは距離を置き、自分の感性や世界観を守る一人の時間を必要とします。表面的な付き合いより、深く感性が響き合う相手と濃密につながります。',
      '「なんでみんな同じことを言うんだろう？」と内心思うことが多く、独自すぎて理解されにくいと感じる瞬間があっても、自分の感覚を信じて表現し続ける芯の強さがあります。',
      '「みんなと同じ答えや感想にならず、自分なりの視点を出したら『面白いね』『そういう見方があるのか』と言われた」経験があるはず。一方で、集団の中で浮いたり「ちょっと変わってるよね」と言われたりして、少し居心地の悪さを感じたこともあるのではないでしょうか。',
    ],
  },
  'P-F-H-M': {
    no: 5,
    code: 'P - F - H - M',
    title: '推進リーダー',
    feature: '「どうすれば一番うまくいくか？」を合理的に見極めつつ、チャンスには素早く動きます。感情論よりも納得できる段取り・効率・成果の大きさを重視するタイプです。',
    tagline: '段取りや効率も考えつつ、みんなで成果を出す流れをスマートに作れる人。',
    imagePath: '/images/types/推進リーダー.jpg',
    paragraphs: [
      '「どうすれば一番うまくいくか？」を合理的に見極めつつ、チャンスには素早く動きます。感情論よりも納得できる段取り・効率・成果の大きさを重視するタイプです。',
      '王道の分かりやすさと共有力を活かし、みんなの役割や動きを整えながら前へ進むスタイルです。オープンな連携とチーム全体の成果を大切にします。',
      'スマートで頼りがいがある一方、無駄な混乱や空回りを見ると「ここを整えればもっと良くなるのに」とつい手を出したくなります。周囲の期待に応えようとして、気づけば抱え込みすぎることも。',
      '「グループ課題やプロジェクトで、いつの間にか段取りや役割分担を決めて前に進めていた」「グダグダしている流れを見て、つい自分が仕切ってまとめた」経験があるはず。頼られることが多いぶん、「自分ばっかり動いてるかも？」と少し疲れたこともあるのではないでしょうか。',
    ],
  },
  'P-F-H-U': {
    no: 6,
    code: 'P - F - H - U',
    title: '参謀',
    feature: '「昔からこうなっているから」という理由では動かず、理屈と効率の良さを確かめてから動きます。新しいやり方やツール、仕組みを試して改善する動きが得意です。',
    tagline: '「もっと効率いいやり方あるよね」と独自の工夫や仕組みを仲間に提案する人。',
    imagePath: '/images/types/参謀.jpg',
    paragraphs: [
      '「昔からこうなっているから」という理由では動かず、理屈と効率の良さを確かめてから動きます。新しいやり方やツール、仕組みを試して改善する動きが得意です。',
      '広すぎる付き合いよりも、テンポや思考が合う少数の仲間と深く組むのが得意です。独自の工夫や作戦を共有し、一緒に仕組みを磨ける相手と強い信頼を作ります。',
      'ロジカルに見えて、気心の知れた仲間と作戦を練ったり、新しい仕組みを一緒に作ったりするときに一番エンジンがかかります。面倒な手作業をショートカットする工夫が大好きです。',
      '「みんなが力技や非効率なやり方で頑張っている横で、『こうすればもっと楽で早く終わるよ』と工夫を提案して喜ばれた」経験があるはず。逆に、理屈に合わないルールや無駄な作業を強いられたときは、心の中でかなりストレスを感じていたのではないでしょうか。',
    ],
  },
  'P-F-I-M': {
    no: 7,
    code: 'P - F - I - M',
    title: 'マイペース仕事人',
    feature: '無駄な工程や遠回りを嫌い、自分で納得できる最短ルートを素早く選びます。チャンスや必要な場面では迷わず動き、サクッと結果を出す合理派です。',
    tagline: '群れずに自分のペースでサクッと最適解を出して、スマートにやり切る人。',
    imagePath: '/images/types/マイペース仕事人.jpg',
    paragraphs: [
      '無駄な工程や遠回りを嫌い、自分で納得できる最短ルートを素早く選びます。チャンスや必要な場面では迷わず動き、サクッと結果を出す合理派です。',
      '必要以上に干渉せず、されずのスマートな距離感を好みます。王道のマナーや常識は押さえつつも、群れるより一人で完結できる気楽さを大切にします。',
      'マイペースで自由に見えるものの、自分の基準やタイパ・効率のラインに対してはかなりストイックな一面を持っています。無駄な会議や長引く話には心の中で時計を見ています。',
      '「みんなでダラダラ話し合うより、一人でサッと進めた方が早く終わった」「余計な人間関係に巻き込まれず、自分のペースで成果を出した方が調子がいい」と感じた経験があるはず。無駄な集まりや長引く雑談に、内心「早く本題に入らないかな」と思ったこともあるのではないでしょうか。',
    ],
  },
  'P-F-I-U': {
    no: 8,
    code: 'P - F - I - U',
    title: '策士',
    feature: '表面的なムードや通説に惑わされず、構造や因果関係から答えを導き出します。「それ、実はこうすれば一瞬では？」という独自の合理解を見つけて動きます。',
    tagline: '常識の盲点を突くような鋭い理屈や近道を見つけて、サッと結果を出す人。',
    imagePath: '/images/types/策士.jpg',
    paragraphs: [
      '表面的なムードや通説に惑わされず、構造や因果関係から答えを導き出します。「それ、実はこうすれば一瞬では？」という独自の合理解を見つけて動きます。',
      '群れや同調とは一線を画し、自分の思考スピードや視点を尊重できる距離感を保ちます。必要な場面では的確に動きますが、無理に足並みを揃えることはしません。',
      'クールで分析的に見えても、誰にも気づかれていない「面白い近道」や「仕組みの穴」を見つけた瞬間の知的好奇心はとても旺盛です。他人と被らない選択に快感を覚えます。',
      '「みんなが正面から頑張って苦戦している中、別の角度から抜け道や攻略法を見つけてスマートにクリアした」経験があるはず。自分なりの合理的なやり方を説明しても、周りにすぐ理解されず「まあいいか」と一人で進めたこともあるのではないでしょうか。',
    ],
  },
  'S-C-H-M': {
    no: 9,
    code: 'S - C - H - M',
    title: '癒やし系',
    feature: 'リスクや波風を立てる選択は避け、相手も自分も安心して納得できる方を選びます。慎重に確かめながら、みんなが傷つかない着地点を探る堅実＆共感型です。',
    tagline: '優しい気遣いと安心感があって、そばにいるとホッとできる存在の人。',
    imagePath: '/images/types/癒やし系.jpg',
    paragraphs: [
      'リスクや波風を立てる選択は避け、相手も自分も安心して納得できる方を選びます。慎重に確かめながら、みんなが傷つかない着地点を探る堅実＆共感型です。',
      '世間の王道的な安心感とシェア感覚を持ち、相手の気持ちや表情の変化に気づきやすい人。寄り添う言葉や気遣いが自然にでき、周りをホッとさせる存在です。',
      '優しい笑顔の裏で、場の空気や相手の機嫌を無意識にケアしすぎてしまうことがあります。強引な人やトゲのある言葉に疲弊しやすいので、自分の心を守る時間も大切です。',
      '「友人や周りの人から愚痴や相談を打ち明けられ、『話してスッキリした』『いてくれるだけで安心する』と言われた」経験があるはず。その反面、気を使いすぎて家に帰ってからどっと疲れたり、自分の本音を後回しにして我慢したりしたこともあるのではないでしょうか。',
    ],
  },
  'S-C-H-U': {
    no: 10,
    code: 'S - C - H - U',
    title: '親友気質',
    feature: '派手な流行や勢いよりも、自分が本当に心を動かされるか、安心できるかを大切にします。リスクを避けつつ、じっくり納得してから動く誠実さがあります。',
    tagline: '流行には乗らないけど、身近な相手や仲間の気持ちを深く受け止めて寄り添う人。',
    imagePath: '/images/types/親友気質.jpg',
    paragraphs: [
      '派手な流行や勢いよりも、自分が本当に心を動かされるか、安心できるかを大切にします。リスクを避けつつ、じっくり納得してから動く誠実さがあります。',
      '流行や大人数のノリには乗らず、身近な相手や仲間の気持ちを深く受け止めて寄り添うスタイル。狭く深く心を通わせられる関係に強い安心感と喜びを感じます。',
      '静かに見えるようでいて、心の中では「大切な人たちと心地よくつながっていたい」という温かい想いを強く持っています。SNSのトレンドより、目の前の人の本音が大事。',
      '「大勢でワイワイするよりも、気心の知れた少数の友人と深く語り合ったり、相手の小さな変化に気づいて支えたりした」経験があるはず。表面的な付き合いに疲れ、「本当に心を許せる人が数人いれば十分」と感じたこともあるのではないでしょうか。',
    ],
  },
  'S-C-I-M': {
    no: 11,
    code: 'S - C - I - M',
    title: '職人肌',
    feature: '一発逆転や無理な背伸びよりも、安全で無理のないやり方を好みます。自分の感覚に合う納得感と安心感を確かめながら、コツコツ丁寧に積み重ねます。',
    tagline: '自分の心地よいペースとやり方を大切にして、コツコツ丁寧に積み上げる人。',
    imagePath: '/images/types/職人肌.jpg',
    paragraphs: [
      '一発逆転や無理な背伸びよりも、安全で無理のないやり方を好みます。自分の感覚に合う納得感と安心感を確かめながら、コツコツ丁寧に積み重ねます。',
      '世間の常識や穏やかなマナーを重んじつつ、相手の領域を荒らさず自分も踏み込まれすぎない心地よい距離感を保ちます。誠実で落ち着いた佇まいが信頼を生みます。',
      '控えめに見えても、気に入ったものや心地よいルーティンに対するこだわりは強く、自分の世界を丁寧に大切にしています。急かされたり雑に扱われたりすると一気に心が離れます。',
      '「派手さはないけれど、自分のペースでコツコツ続けたことで周囲から信頼された」「自分のやり方や心地よいルーティンを乱されると、一気にペースが崩れた」経験があるはず。無理に急かされたり雑に扱われたりしたとき、静かに心を閉ざしたこともあるのではないでしょうか。',
    ],
  },
  'S-C-I-U': {
    no: 12,
    code: 'S - C - I - U',
    title: '一匹狼',
    feature: '周りの評価や流行に振り回されず、自分の感覚に合うかどうかを静かに見極めます。無理をしない選択ができる、自分なりの繊細な基準を持っています。',
    tagline: '世間や集団のノリから一歩引いて、自分の静かな世界や心地よさを大切にする人。',
    imagePath: '/images/types/一匹狼.jpg',
    paragraphs: [
      '周りの評価や流行に振り回されず、自分の感覚に合うかどうかを静かに見極めます。無理をしない選択ができる、自分なりの繊細な基準を持っています。',
      '世間や集団のノリから一歩引き、一人の時間や静かな空間で心を整えるタイプ。人の感情を深く受け止めやすいぶん、自分の心を守るための境界線を大切にします。',
      '物静かに見えて、人の本音や空気の微細なニュアンスを驚くほど深く感じ取っている繊細な感性の持ち主です。実は人一倍「違和感」に気づきやすいタイプ。',
      '「みんなが盛り上がっている場でも、どこかで一歩引いて冷静に見ていたり、一人の時間に戻ってホッとしたりした」経験があるはず。人の感情や場の空気の違和感に気づきすぎてしまい、人混みや気を使う場にどっと疲れたこともあるのではないでしょうか。',
    ],
  },
  'S-F-H-M': {
    no: 13,
    code: 'S - F - H - M',
    title: 'しっかり者',
    feature: '「もし失敗したらどうなるか？」「抜け漏れはないか？」を事前にしっかり確認してから動きます。ルールや筋道を通すことで、全体の安心と公平性を守ります。',
    tagline: 'ルールや抜け漏れ、みんなの安心をちゃんと見て、トラブルを未然に防ぐ人。',
    imagePath: '/images/types/しっかり者.jpg',
    paragraphs: [
      '「もし失敗したらどうなるか？」「抜け漏れはないか？」を事前にしっかり確認してから動きます。ルールや筋道を通すことで、全体の安心と公平性を守ります。',
      '世間の常識や公平性を大切にし、みんなが安心して動ける土台やルールを共有しようとするスタイル。頼れるまとめ役・安定の要として周囲から頼られやすいです。',
      'しっかり者に見られがちですが、責任感が強いぶん「自分がミスしないように」「みんなが困らないように」と気を張りすぎやすい面もあります。たまには抜けても大丈夫。',
      '「提出物の期限やルール、抜け漏れに真っ先に気づいて周りをフォローした」「『しっかりしてるよね』『頼りになる』と任される役回りが多かった」経験があるはず。周りのルーズさや抜け漏れを見てハラハラしたり、気を張りすぎて疲れたりしたこともあるのではないでしょうか。',
    ],
  },
  'S-F-H-U': {
    no: 14,
    code: 'S - F - H - U',
    title: '冷静な目利き',
    feature: '「なんとなく」「みんなが良いと言っているから」で流されることを嫌い、根拠や筋が通っているかを冷静にチェックします。リスクや欠点を見抜く目線がシビアです。',
    tagline: 'フワッとした空気に流されず、シビアで的確な基準で物事を見極める人。',
    imagePath: '/images/types/冷静な目利き.jpg',
    paragraphs: [
      '「なんとなく」「みんなが良いと言っているから」で流されることを嫌い、根拠や筋が通っているかを冷静にチェックします。リスクや欠点を見抜く目線がシビアです。',
      '馴れ合いすぎず、かといって冷たくなりすぎない絶妙な距離感を保ちます。基準や筋道を共有できる相手とは落ち着いてやり取りでき、場全体の暴走を抑える役割も果たします。',
      '一見クールで厳しそうに見えても、場や関係が壊れないように裏側でバランスを取っている冷静な観察者です。甘い言葉やうわべだけの盛り上がりにはすぐ気づきます。',
      '「周りが『最高！』『絶対大丈夫！』と盛り上がっているとき、冷静にリスクや引っかかるポイントに気づいていた」「うわべだけの言葉や根拠のない話を見抜いてしまった」経験があるはず。空気を読んで黙っていたけれど、内心「そこ危ないのに…」と思っていた場面もあるのではないでしょうか。',
    ],
  },
  'S-F-I-M': {
    no: 15,
    code: 'S - F - I - M',
    title: 'リアリスト',
    feature: '「損したくない」「無駄な労力はかけたくない」という感覚が冴えており、リスクとコストを冷静に計算して、現実的で失敗の少ない選択をスマートに選びます。',
    tagline: '損得や無駄、リスクを冷静に計算して、一番無理のない現実解を選ぶ人。',
    imagePath: '/images/types/リアリスト.jpg',
    paragraphs: [
      '「損したくない」「無駄な労力はかけたくない」という感覚が冴えており、リスクとコストを冷静に計算して、現実的で失敗の少ない選択をスマートに選びます。',
      '世間のスタンダードな常識を押さえつつ、感情に振り回されにくい適度な距離感を保ちます。余計な駆け引きやベタベタした依存を好まないサッパリした関係が心地よいです。',
      '現実的でドライに見えても、本当に価値があるものや信頼できる相手にはしっかり時間と納得感を使う堅実さがあります。コスパ・タイパの嗅覚が抜群です。',
      '「買い物や契約、選択の場面で、損得やコスパ・失敗リスクを冷静に比較して一番無駄のない答えを選んできた」経験があるはず。感情論や根拠のない楽観論で押し切られそうになったとき、「いや、現実的にはそれキツくない？」と冷静に引いたこともあるのではないでしょうか。',
    ],
  },
  'S-F-I-U': {
    no: 16,
    code: 'S - F - I - U',
    title: '孤高の分析家',
    feature: '「みんなが言っているから」を鵜呑みにせず、自分の頭で検証し、リスクをコントロールできる状態を作ってから動きます。独自の論理と慎重さを兼ね備えたタイプです。',
    tagline: '周りの常識や前提すら疑い、自分だけの論理とルールで冷静に判断する人。',
    imagePath: '/images/types/孤高の分析家.jpg',
    paragraphs: [
      '「みんなが言っているから」を鵜呑みにせず、自分の頭で検証し、リスクをコントロールできる状態を作ってから動きます。独自の論理と慎重さを兼ね備えたタイプです。',
      '群れや同調とは距離を置き、自分の思考とペースを最優先します。必要なときだけ的確に意見を述べる独立心の強いスタイルで、無理に周囲へ迎合しません。',
      '近寄りがたいほどストイックに見えても、自分なりのルールを守り抜くことで心の安定と自由を手に入れている人です。他人の感情に振り回されない強さがあります。',
      '「世間の常識や『当たり前』とされているやり方に対して、『本当にそれって合理的なの？』と疑って自分で検証した」経験があるはず。周りに合わせないぶん誤解されることもあったかもしれませんが、自分のルールと論理を守り抜いたことで納得感を得てきたのではないでしょうか。',
    ],
  },
};

export default function AnalyticsPage() {
  const mainRef = useRef<HTMLElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [totalVoted, setTotalVoted] = useState(0);
  const [totalMajority, setTotalMajority] = useState(0);
  const [axisScores, setAxisScores] = useState({ axis1: 0, axis2: 0, axis3: 0 });
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;

    const onTouchMove = (e: TouchEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest("[data-scrollable='true']")) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [loading]);

  const fetchAnalyticsData = async () => {
    setLoading(true);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push('/auth');
      return;
    }

    const userId = session.user.id;

    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('total_axis_scores')
      .eq('id', userId)
      .single();

    if (profileError) {
      console.error('profiles fetch error:', profileError);
    }

    if (profileData?.total_axis_scores) {
      setAxisScores({
        axis1: profileData.total_axis_scores.axis1 ?? 0,
        axis2: profileData.total_axis_scores.axis2 ?? 0,
        axis3: profileData.total_axis_scores.axis3 ?? 0,
      });
    }

    // 1. user_votes から自分の投票履歴を取得
    const { data: votesData, error: votesError } = await supabase
      .from('user_votes')
      .select('question_id, selected_option')
      .eq('user_id', userId);

    if (votesError) {
      console.error('user_votes fetch error:', votesError);
    }

    let grandTotal = 0;
    let grandMajority = 0;

    if (votesData && votesData.length > 0) {
      const questionIds = Array.from(
        new Set(votesData.map((v) => v.question_id).filter(Boolean))
      );

      // 2. 対応する questions の賛成/反対カウントを取得
      const { data: questionsData, error: questionsError } = await supabase
        .from('questions')
        .select('id, agree_count, disagree_count')
        .in('id', questionIds);

      if (questionsError) {
        console.error('questions fetch error:', questionsError);
      }

      const questionMap = new Map<
        string,
        { id: string; agree_count: number | null; disagree_count: number | null }
      >();
      questionsData?.forEach((q) => {
        questionMap.set(q.id, q);
      });

      votesData.forEach((vote) => {
        if (!vote.question_id || !vote.selected_option) return;
        const q = questionMap.get(vote.question_id);
        if (!q) return;

        grandTotal += 1;

        const isAgreeMajority = (q.agree_count || 0) >= (q.disagree_count || 0);
        const userChoseAgree = vote.selected_option === 'A';

        if ((isAgreeMajority && userChoseAgree) || (!isAgreeMajority && !userChoseAgree)) {
          grandMajority += 1;
        }
      });
    }

    setTotalVoted(grandTotal);
    setTotalMajority(grandMajority);
    setLoading(false);
  };

  if (loading) {
    return (
      <main className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex items-center justify-center font-sans">
        <p className="text-sm font-bold text-indigo-400 animate-pulse">コモニッチ性格診断を計算中...</p>
      </main>
    );
  }

  const overallRate = totalVoted > 0 ? Math.round((totalMajority / totalVoted) * 100) : 50;

  const getOverallDiagnosis = (rate: number, total: number) => {
    if (total === 0) {
      return {
        title: '🐣 診断準備中！',
        desc: 'まだお題に回答していません。閲覧タブでお題に答えると、あなたの一般人度合いと性格が見えてきます！',
      };
    }
    if (rate === 100) {
      return {
        title: '👑 究極の一般人',
        desc: '世間の「当たり前」と完全にシンクロ中！大多数の人が抱く感覚をそのまま体現する、稀に見る王道センサーの持ち主です。',
      };
    }
    if (rate === 0) {
      return {
        title: '👽 逆張りの異端児',
        desc: '世間の多数派と全戦全敗レベルの逆張りセンサー！みんなが右なら迷わず左、みんなが当然と思うところに疑問を投げかける、ある意味最強のオンリーワンです。',
      };
    }
    if (rate >= 70) {
      return {
        title: '✨ 共感力抜群の王道タイプ',
        desc: '世間の空気や多数派の感覚を自然にキャッチできるタイプ。初対面でも話が合いやすく、安心感を与えます。',
      };
    }
    if (rate >= 45) {
      return {
        title: '⚖️ 空気も自分軸も持つハイブリッド',
        desc: 'みんなと合わせられるところは合わせつつ、譲れないポイントではピタッと自分の意見を貫く柔軟なバランス感覚を持っています。',
      };
    }
    return {
      title: '🎨 独自の感性を貫くマイノリティ',
      desc: '「みんなと同じ」よりも「自分がどう感じるか」を最優先する感性の持ち主。ふとした一言で周囲をハッとさせる魅力があります。',
    };
  };

  const get16TypePersonality = (): Type16Definition => {
    const d1 = axisScores.axis1 >= 0 ? 'P' : 'S';
    const d2 = axisScores.axis2 >= 0 ? 'C' : 'F';
    const d3 = axisScores.axis3 >= 0 ? 'H' : 'I';
    const d4 = totalVoted === 0 ? 'M' : overallRate >= 50 ? 'M' : 'U';

    const key = `${d1}-${d2}-${d3}-${d4}`;
    return DIAGNOSIS_16_TYPES[key] || DIAGNOSIS_16_TYPES['P-C-H-M'];
  };

  const diagnosis = getOverallDiagnosis(overallRate, totalVoted);
  const personality = get16TypePersonality();

  return (
    <main
      ref={mainRef}
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-slate-950 text-white flex flex-col items-center font-sans select-none"
    >
      {/* 背景装飾 */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* 内部スクロール領域 */}
      <div
        data-scrollable="true"
        className="w-full h-full overflow-y-auto overscroll-contain flex flex-col items-center p-4 pt-8 pb-28 relative z-10"
      >
        <div className="w-full max-w-sm space-y-4">
          {/* ヘッダー */}
          <div className="text-center space-y-1 mb-2">
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">COMMONICHE PERSONALITY</span>
            <h1 className="text-xl font-black text-white">コモニッチ性格診断</h1>
          </div>

          {/* あなたの一般人度合いメインカード */}
          <div className="bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 shadow-2xl border border-slate-800/80 text-center space-y-4 relative overflow-hidden">
            <div>
              <p className="text-[11px] font-bold text-slate-400 tracking-wider mb-1">あなたの一般人度合い</p>
              <div className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-500 tracking-tight my-1">
                {totalVoted > 0 ? `${overallRate}%` : '-%'}
              </div>
            </div>

            <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800/80 text-left space-y-1.5">
              <h2 className="text-xs font-black text-white flex items-center gap-1.5">
                <span>診断結果:</span> {diagnosis.title}
              </h2>
              <p className="text-[11px] text-slate-300 leading-relaxed font-medium">
                {diagnosis.desc}
              </p>
            </div>
          </div>

          {/* 🧠 コモニッチ性格診断カード */}
          <div className="bg-gradient-to-b from-indigo-950/50 via-slate-900/90 to-slate-900 backdrop-blur-xl rounded-3xl p-6 shadow-2xl border border-indigo-500/30 space-y-3.5">
            <div className="flex flex-col items-center text-center space-y-1.5">
              <p className="text-[11px] font-bold text-indigo-300 tracking-wide">
                世間でのあなたの立ち位置は
              </p>
              <h2 className="text-lg font-black text-amber-300 tracking-wide">
                {personality.title}
              </h2>
              <div className="w-36 h-36 rounded-2xl overflow-hidden bg-slate-100 border-2 border-indigo-400/40 shadow-lg my-1 flex items-center justify-center">
                <img
                  src={personality.imagePath}
                  alt={personality.title}
                  className="w-full h-full object-contain"
                />
              </div>
              <p className="text-[11px] font-bold text-indigo-200 leading-snug">
                {personality.tagline}
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed font-medium text-left pt-0.5">
                {personality.feature}
              </p>
            </div>

            {/* 詳細診断を別画面（シート）で開くボタン */}
            <button
              onClick={() => setIsDetailOpen(true)}
              className="w-full py-2.5 bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-400/40 text-indigo-200 rounded-xl text-xs font-black flex items-center justify-between px-3.5 transition active:scale-[0.99]"
            >
              <span className="flex items-center gap-1.5">
                <span>もっと細かい人間特性を見る</span>
              </span>
              <ChevronRight className="w-4 h-4 text-indigo-300" />
            </button>

            <p className="text-[10px] text-slate-500 text-center leading-relaxed">
              💡 お題に回答するとリアルタイムで診断結果が更新されます！
            </p>
          </div>
        </div>
      </div>

      {/* 詳細モーダル */}
      <AnimatePresence>
        {isDetailOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDetailOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40"
            />

            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-x-0 top-10 bottom-16 max-w-md mx-auto bg-slate-900 border border-slate-800 rounded-3xl z-50 flex flex-col overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/95 backdrop-blur-md shrink-0">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-black text-white">{personality.title}</h3>
                </div>
                <button
                  onClick={() => setIsDetailOpen(false)}
                  className="p-1 rounded-full bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div
                data-scrollable="true"
                className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 pb-10"
              >
                <div className="rounded-2xl p-4 bg-gradient-to-br from-indigo-950/60 to-slate-950 border border-indigo-500/30 flex flex-col items-center text-center space-y-1.5">
                  <p className="text-[11px] font-bold text-indigo-300">
                    世間でのあなたの立ち位置は
                  </p>
                  <h4 className="text-base font-black text-amber-300">{personality.title}</h4>
                  <div className="w-28 h-28 rounded-2xl overflow-hidden bg-slate-100 border border-indigo-400/40 shadow-md flex items-center justify-center">
                    <img
                      src={personality.imagePath}
                      alt={personality.title}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{personality.tagline}</p>
                </div>

                <div className="rounded-2xl p-4 bg-slate-950/70 border border-slate-800 space-y-4">
                  {personality.paragraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="text-xs text-slate-200 leading-relaxed font-medium"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}