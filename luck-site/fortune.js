// =====================================================================
// 每周运势：八字 + 星座（太阳 / 月亮 / 上升）+ 易经卦象
// 纯前端计算，出生资料只保存在本机 localStorage，不上传。
// 天文算法：Meeus《Astronomical Algorithms》简化公式
//   太阳黄经误差约 0.01°，月亮约 0.1°，上升点约 0.1°（不计岁差章动细项）
// =====================================================================
(function () {
'use strict';

const D2R = Math.PI / 180;
const norm = x => ((x % 360) + 360) % 360;
const sinD = x => Math.sin(x * D2R), cosD = x => Math.cos(x * D2R);
const pad2 = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 天文 ----------
const jdFromMs = ms => ms / 86400000 + 2440587.5;
const jdnOf = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400000 + 2440588); // 当日正午的儒略日数

function sunLon(jd) {
  const T = (jd - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinD(M)
    + (0.019993 - 0.000101 * T) * sinD(2 * M) + 0.000289 * sinD(3 * M);
  const om = 125.04 - 1934.136 * T;
  return norm(L0 + C - 0.00569 - 0.00478 * sinD(om));
}

// 月亮黄经（Meeus 第 47 章主要项）
const MOON_TERMS = [
  [0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],
  [0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],
  [0,1,-1,0,-40923],[1,0,0,0,-34720],[0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],
  [0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],
  [2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],[2,0,2,0,3994],
  [4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],[2,0,-1,2,-2602],[2,-1,-2,0,2390],
  [1,0,1,0,-2348],[2,-2,0,0,2236],[0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],
  [2,0,1,-2,-1773],[2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892],
  [2,1,1,0,-810],[4,-1,-2,0,759],[0,2,-1,0,-713],[2,2,-1,0,-700],[2,1,-2,0,691],
  [2,-1,0,-2,596],[4,0,1,0,549],[0,0,4,0,537],[4,-1,0,0,520],[1,0,-2,0,-487]
];
function moonLon(jd) {
  const T = (jd - 2451545) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
  const F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.29 * T;
  let s = 0;
  for (const [d, m, mp, f, c] of MOON_TERMS) {
    const e = m === 0 ? 1 : (Math.abs(m) === 1 ? E : E * E);
    s += c * e * sinD(d * D + m * M + mp * Mp + f * F);
  }
  s += 3958 * sinD(A1) + 1962 * sinD(Lp - F) + 318 * sinD(A2);
  const om = 125.04452 - 1934.136261 * T;
  return norm(Lp + s / 1e6 - 0.00478 * sinD(om)); // 含黄经章动主项
}

function ascendant(jd, lat, lon) {
  const T = (jd - 2451545) / 36525;
  const gmst = 280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - T * T * T / 38710000;
  const th = norm(gmst + lon);
  const eps = 23.439291 - 0.0130042 * T;
  const y = cosD(th), x = -(sinD(th) * cosD(eps) + Math.tan(lat * D2R) * sinD(eps));
  return norm(Math.atan2(y, x) / D2R);
}

// 均时差（分钟），用于真太阳时
function eqTimeMin(jd) {
  const T = (jd - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T, M = 357.52911 + 35999.05029 * T;
  const e = 0.016708634 - 0.000042037 * T, eps = 23.439291 - 0.0130042 * T;
  const y = Math.tan(eps / 2 * D2R) ** 2;
  const E = y * sinD(2 * L0) - 2 * e * sinD(M) + 4 * e * y * sinD(M) * cosD(2 * L0)
    - 0.5 * y * y * sinD(4 * L0) - 1.25 * e * e * sinD(2 * M);
  return 4 * E / D2R;
}

// ---------- 时区（用浏览器内置的 IANA 时区库，自动处理历史时区，如 1982 年前马来西亚半岛 UTC+7:30） ----------
function tzOffsetMin(zone, utcMs) {
  const t = Math.floor(utcMs / 1000) * 1000;
  const p = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric',
    day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(t));
  const g = k => +p.find(x => x.type === k).value;
  return (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - t) / 60000;
}
function localToUtcMs(y, mo, d, h, mi, zone, fixedOffsetMin) {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  if (fixedOffsetMin != null) return wall - fixedOffsetMin * 60000;
  let utc = wall - tzOffsetMin(zone, wall) * 60000;
  utc = wall - tzOffsetMin(zone, utc) * 60000;
  return utc;
}

// ---------- 地点 ----------
const CITIES = [
  ['马来西亚', [
    ['吉隆坡 Kuala Lumpur', 3.139, 101.687, 'Asia/Kuala_Lumpur'], ['八打灵再也 / 雪兰莪 Petaling Jaya', 3.107, 101.607, 'Asia/Kuala_Lumpur'],
    ['巴生 Klang', 3.045, 101.446, 'Asia/Kuala_Lumpur'], ['槟城 George Town', 5.414, 100.329, 'Asia/Kuala_Lumpur'],
    ['新山 Johor Bahru', 1.493, 103.741, 'Asia/Kuala_Lumpur'], ['怡保 Ipoh', 4.598, 101.090, 'Asia/Kuala_Lumpur'],
    ['马六甲 Melaka', 2.190, 102.250, 'Asia/Kuala_Lumpur'], ['芙蓉 Seremban', 2.726, 101.942, 'Asia/Kuala_Lumpur'],
    ['关丹 Kuantan', 3.808, 103.326, 'Asia/Kuala_Lumpur'], ['亚罗士打 Alor Setar', 6.125, 100.368, 'Asia/Kuala_Lumpur'],
    ['太平 Taiping', 4.851, 100.741, 'Asia/Kuala_Lumpur'], ['麻坡 Muar', 2.044, 102.568, 'Asia/Kuala_Lumpur'],
    ['峇株巴辖 Batu Pahat', 1.849, 102.933, 'Asia/Kuala_Lumpur'], ['哥打巴鲁 Kota Bharu', 6.125, 102.238, 'Asia/Kuala_Lumpur'],
    ['瓜拉登嘉楼 Kuala Terengganu', 5.330, 103.137, 'Asia/Kuala_Lumpur'], ['古晋 Kuching', 1.553, 110.359, 'Asia/Kuching'],
    ['诗巫 Sibu', 2.300, 111.817, 'Asia/Kuching'], ['美里 Miri', 4.400, 113.991, 'Asia/Kuching'],
    ['亚庇 Kota Kinabalu', 5.980, 116.074, 'Asia/Kuching'], ['山打根 Sandakan', 5.840, 118.118, 'Asia/Kuching'],
    ['斗湖 Tawau', 4.245, 117.891, 'Asia/Kuching']]],
  ['新加坡 / 印尼 / 泰国', [
    ['新加坡 Singapore', 1.352, 103.820, 'Asia/Singapore'], ['雅加达 Jakarta', -6.208, 106.846, 'Asia/Jakarta'],
    ['棉兰 Medan', 3.595, 98.672, 'Asia/Jakarta'], ['曼谷 Bangkok', 13.756, 100.502, 'Asia/Bangkok']]],
  ['中国 / 港台', [
    ['北京', 39.904, 116.407, 'Asia/Shanghai'], ['上海', 31.230, 121.474, 'Asia/Shanghai'], ['广州', 23.129, 113.264, 'Asia/Shanghai'],
    ['深圳', 22.543, 114.058, 'Asia/Shanghai'], ['厦门', 24.480, 118.089, 'Asia/Shanghai'], ['福州', 26.075, 119.296, 'Asia/Shanghai'],
    ['汕头', 23.354, 116.682, 'Asia/Shanghai'], ['海口', 20.044, 110.199, 'Asia/Shanghai'], ['成都', 30.573, 104.066, 'Asia/Shanghai'],
    ['重庆', 29.563, 106.551, 'Asia/Shanghai'], ['香港', 22.320, 114.169, 'Asia/Hong_Kong'], ['澳门', 22.199, 113.544, 'Asia/Macau'],
    ['台北', 25.033, 121.565, 'Asia/Taipei']]],
  ['其他', [
    ['悉尼 Sydney', -33.869, 151.209, 'Australia/Sydney'], ['墨尔本 Melbourne', -37.814, 144.963, 'Australia/Melbourne'],
    ['伦敦 London', 51.507, -0.128, 'Europe/London'], ['纽约 New York', 40.713, -74.006, 'America/New_York'],
    ['洛杉矶 Los Angeles', 34.052, -118.244, 'America/Los_Angeles'], ['东京 Tokyo', 35.676, 139.650, 'Asia/Tokyo']]]
];
const CITY_LIST = CITIES.flatMap(g => g[1]);

// ---------- 干支 ----------
const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const ZODIAC_ANIMAL = '鼠牛虎兔龙蛇马羊猴鸡狗猪';
const EL = ['木', '火', '土', '金', '水'];
const EL_CLASS = ['#2e9e5b', '#d94b3d', '#b7791f', '#9aa3af', '#2f6fed'];
const stemEl = s => Math.floor(s / 2);
const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const HIDDEN = [[9], [5, 9, 7], [0, 2, 4], [1], [4, 1, 9], [2, 6, 4], [3, 5], [5, 3, 1], [6, 8, 4], [7], [4, 7, 3], [8, 0]];
const HIDDEN_W = [1, 0.5, 0.3];
const GOD_NAMES = [['比肩', '劫财'], ['食神', '伤官'], ['偏财', '正财'], ['七杀', '正官'], ['偏印', '正印']];
function tenGod(dm, s) {
  const rel = (stemEl(s) - stemEl(dm) + 5) % 5;
  return GOD_NAMES[rel][(dm % 2) === (s % 2) ? 0 : 1];
}
const gz = (s, b) => STEMS[s] + BRANCHES[b];

// 年柱 / 月柱：按太阳黄经（立春 315° 起寅月，每 30° 一个节）
function yearMonthPillars(utcMs) {
  const jd = jdFromMs(utcMs), lam = sunLon(jd);
  const mIdx = Math.floor(norm(lam - 315) / 30); // 0=寅 … 11=丑
  const d = new Date(utcMs + 8 * 3600000); // 用东八区日期判断年份即可（只看是否在立春前）
  let y = d.getUTCFullYear();
  if (d.getUTCMonth() <= 1 && mIdx >= 10) y -= 1;
  const ys = ((y - 4) % 10 + 10) % 10, yb = ((y - 4) % 12 + 12) % 12;
  const ms = (ys * 2 + 2 + mIdx) % 10, mb = (mIdx + 2) % 12;
  return { year: [ys, yb], month: [ms, mb], solarYear: y, sunLon: lam };
}
function dayPillarOfJdn(jdn) { const i = ((jdn + 49) % 60 + 60) % 60; return [i % 10, i % 12]; }

// 节气名（按 15° 一个）
const TERMS = ['春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰'];

// ---------- 星座 ----------
const SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
const SIGN_GLYPH = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const SIGN_ELEM = ['火', '土', '风', '水'];
const SIGN_TRAIT = [
  '勇敢直接、行动力强、有点急性子', '稳重踏实、重视安全感、懂得享受', '机灵好奇、善于沟通、兴趣多变',
  '重感情、顾家、敏感细腻', '自信大方、爱表现、有领导力', '细心务实、追求完美、善于分析',
  '优雅讲和谐、重视人际关系、有时犹豫', '深情专注、洞察力强、爱憎分明', '乐观爱自由、喜欢冒险、说话坦率',
  '务实负责、目标明确、偏严肃', '独立有创意、理性、重视朋友', '浪漫温柔、富同理心、想象力丰富'];
const HOUSE_TOPIC = ['', '自我形象与新开始', '金钱与自我价值', '沟通、学习与短途出行', '家庭与居所', '恋爱、创作与娱乐',
  '日常工作与健康', '伴侣与合作关系', '共同财务与深层情感', '远行、进修与信念', '事业与名声',
  '朋友、团体与愿望', '休息、独处与内在整理'];
const HOUSE_TIP = ['', '适合改造形象、开启新计划，把注意力放回自己身上。', '留意收入与开支，适合整理财务、谈价钱。',
  '信息多、联络多，适合学习、写作、谈事情。', '家人和住处需要关心，适合整理家务、陪伴家人。',
  '心情偏轻松，适合约会、娱乐、发挥创意。', '工作琐事多，规律作息、照顾好身体最重要。',
  '人际与伴侣关系是重点，适合谈合作，也留意摩擦。', '涉及共同财产、贷款或深层情绪，宜坦诚面对。',
  '适合进修、规划旅行或思考人生方向。', '事业表现受注目，适合争取机会、向上沟通。',
  '朋友与团体带来机会，适合社交、参加活动。', '能量偏低，适合休息充电、独处反思，不宜硬拼。'];
const ASPECT = d => [ ['合相', 1], ['', 0], ['六分', 1], ['四分', -1], ['三分', 1.5], ['', 0],
  ['对冲', -0.5], ['', 0], ['三分', 1.5], ['四分', -1], ['六分', 1], ['', 0] ][d];

// ---------- 易经 ----------
// 先天八卦数：1乾 2兑 3离 4震 5巽 6坎 7艮 8坤；爻由下往上，1=阳
const TRI = {
  1: { n: '乾', img: '天', l: [1, 1, 1] }, 2: { n: '兑', img: '泽', l: [1, 1, 0] }, 3: { n: '离', img: '火', l: [1, 0, 1] },
  4: { n: '震', img: '雷', l: [1, 0, 0] }, 5: { n: '巽', img: '风', l: [0, 1, 1] }, 6: { n: '坎', img: '水', l: [0, 1, 0] },
  7: { n: '艮', img: '山', l: [0, 0, 1] }, 8: { n: '坤', img: '地', l: [0, 0, 0] }};
// [序号, 卦名, 上卦, 下卦, 倾向(-2~+2), 白话提示]
const HEX = [
  [1,'乾','乾','乾',2,'刚健进取，适合主动出击，但别过于强势。'],[2,'坤','坤','坤',1,'以柔顺包容为宜，配合他人、稳扎稳打。'],
  [3,'屯','坎','震',-1,'万事起头难，事情刚起步多阻滞，耐心铺垫。'],[4,'蒙','艮','坎',0,'有看不清的地方，宜虚心请教、学习充电。'],
  [5,'需','坎','乾',0,'时机未到，边等待边准备，不要急进。'],[6,'讼','乾','坎',-2,'容易有口舌争执，退一步海阔天空，避免冲突。'],
  [7,'师','坤','坎',0,'需要组织与纪律，团队合作、按计划执行。'],[8,'比','坎','坤',1,'亲近人群、寻求合作，朋友与贵人助力。'],
  [9,'小畜','巽','乾',0,'小有积累但力量未足，先蓄力、做好小事。'],[10,'履','乾','兑',0,'如履薄冰，谨慎守礼，按规矩办事可保平安。'],
  [11,'泰','坤','乾',2,'天地交泰、上下通畅，诸事顺遂的好时机。'],[12,'否','乾','坤',-2,'沟通不畅、阻隔较多，宜守不宜攻，静待转机。'],
  [13,'同人','乾','离',1,'志同道合，适合团队合作、广结善缘。'],[14,'大有','离','乾',2,'收获丰盛，付出得到回报，保持谦虚更长久。'],
  [15,'谦','坤','艮',1,'谦虚低调反而得人心，退一步收获更多。'],[16,'豫','震','坤',1,'心情愉快、气氛和乐，适合规划与享受，防懈怠。'],
  [17,'随','兑','震',1,'顺势而为、随机应变，跟对人做对事。'],[18,'蛊','艮','巽',-1,'旧问题浮现，需要整顿修补，正是改革的时机。'],
  [19,'临','坤','兑',1,'好运渐近，主动关心他人、亲自参与。'],[20,'观','巽','坤',0,'宜观察思考、看清全局，再决定方向。'],
  [21,'噬嗑','离','震',-1,'有阻碍卡着，需要果断处理、明辨是非。'],[22,'贲','艮','离',0,'重视形象包装，但内在实力更重要。'],
  [23,'剥','艮','坤',-2,'有消耗流失之象，守住根本，不宜大动作。'],[24,'复','坤','震',1,'低谷后回升，适合重新开始。'],
  [25,'无妄','乾','震',0,'顺其自然、真诚行事，别存侥幸心理。'],[26,'大畜','艮','乾',1,'积蓄实力与学识，厚积薄发。'],
  [27,'颐','艮','震',0,'注意饮食与言语，好好养身养心。'],[28,'大过','兑','巽',-1,'压力与负担偏重，量力而为，适当减负。'],
  [29,'坎','坎','坎',-2,'重重险阻，保持信心，一步一步渡过。'],[30,'离','离','离',1,'光明显耀，适合展现才华，也要依附对的人。'],
  [31,'咸','兑','艮',1,'心意相通，人际与感情有心动、交流顺畅。'],[32,'恒','震','巽',1,'持之以恒，坚持原来的方向最有利。'],
  [33,'遁','乾','艮',-1,'时势不利，暂时退一步、保存实力。'],[34,'大壮','震','乾',1,'气势强，可以积极行动，但忌冲动鲁莽。'],
  [35,'晋','离','坤',2,'步步高升，表现容易被赏识，积极进取。'],[36,'明夷','坤','离',-2,'光芒被遮，宜低调做事、保护自己。'],
  [37,'家人','巽','离',1,'重心在家庭与身边的人，各尽其职则和睦。'],[38,'睽','离','兑',-1,'意见不合、各有想法，求同存异，小事可成。'],
  [39,'蹇','坎','艮',-2,'前路难行，宜停下检讨、寻求帮助。'],[40,'解','震','坎',1,'困难化解、压力释放，及时放下过去。'],
  [41,'损','艮','兑',0,'有舍才有得，减少不必要的开支与欲望。'],[42,'益','巽','震',2,'有所增益，适合投资自己、帮助他人。'],
  [43,'夬','兑','乾',0,'需要果断决定、清除障碍，但要讲方法。'],[44,'姤','乾','巽',-1,'不期而遇，防诱惑与小人，谨慎对待新关系。'],
  [45,'萃','兑','坤',1,'人气聚集，适合聚会、团队活动、整合资源。'],[46,'升','坤','巽',2,'稳步上升，循序渐进必有所成。'],
  [47,'困','兑','坎',-2,'处境受困、资源不足，保持信念，少说多做。'],[48,'井','坎','巽',0,'修养内在、服务他人，稳定付出会有回报。'],
  [49,'革','兑','离',0,'变革之时，旧的不去新的不来，适合改变。'],[50,'鼎','离','巽',1,'推陈出新、建立新秩序，合作有成。'],
  [51,'震','震','震',-1,'突发事情惊扰，冷静应对反而能成长。'],[52,'艮','艮','艮',0,'适可而止，静下来反思，不宜妄动。'],
  [53,'渐','巽','艮',1,'循序渐进，慢慢来反而快，感情稳定发展。'],[54,'归妹','震','兑',-1,'操之过急、名分不清，谨慎处理感情与合约。'],
  [55,'丰','震','离',1,'盛大丰盈，把握高峰，也要防盛极而衰。'],[56,'旅','离','艮',-1,'漂泊不定、身在客位，谨言慎行、低调为宜。'],
  [57,'巽','巽','巽',0,'柔和渗透，用温和的方式沟通推进。'],[58,'兑','兑','兑',1,'喜悦和乐，交流顺利，适合社交。'],
  [59,'涣','巽','坎',0,'人心容易散，需要凝聚团结、化解隔阂。'],[60,'节','坎','兑',0,'懂得节制，花钱与时间都要有分寸。'],
  [61,'中孚','巽','兑',1,'以诚待人，真心能换来信任。'],[62,'小过','震','艮',0,'小事可为、大事不宜，细心谨慎。'],
  [63,'既济','坎','离',1,'事情已有成果，守成防变，别掉以轻心。'],[64,'未济','离','坎',0,'事情还没完成，仍需努力，曙光在前。']
];
const TRI_BY_NAME = Object.fromEntries(Object.entries(TRI).map(([k, v]) => [v.n, +k]));
const HEX_BY_LINES = {};
for (const h of HEX) {
  const lines = TRI[TRI_BY_NAME[h[3]]].l.concat(TRI[TRI_BY_NAME[h[2]]].l).join('');
  if (HEX_BY_LINES[lines]) console.error('卦表重复', h);
  HEX_BY_LINES[lines] = h;
}
function hexFull(h) {
  const up = TRI[TRI_BY_NAME[h[2]]], lo = TRI[TRI_BY_NAME[h[3]]];
  return h[2] === h[3] ? `${h[1]}为${up.img}` : `${up.img}${lo.img}${h[1]}`;
}

// ---------- 文本 ----------
const GOD_TEXT = {
  比肩: '自我意识强，适合独立作业；朋友同事能互相帮忙，但也留意竞争。',
  劫财: '容易有破财或被分利的情况，花钱、借钱、合伙都要谨慎。',
  食神: '心情较放松、灵感多，适合享受生活、创作与表达。',
  伤官: '想法多、表达欲强，注意说话分寸，避免顶撞上司或长辈。',
  偏财: '有意外收入或机会，适合拓展人脉，但别投机过头。',
  正财: '利于稳定收入与务实理财，付出能换来实际回报。',
  七杀: '压力与挑战较大，迎难而上能突破，也要注意身体。',
  正官: '重规矩与责任，有被认可或提拔的机会，宜守信用。',
  偏印: '适合研究、进修和独处思考，防想太多、钻牛角尖。',
  正印: '有贵人或长辈照顾，适合学习、考证、休养。'
};
const EL_LUCK = [
  { color: '绿色、青色', dir: '东方', num: '3、8', act: '多接触植物、早起散步、读书学习' },
  { color: '红色、紫色、橙色', dir: '南方', num: '2、7', act: '多晒太阳、做运动、参加热闹的活动' },
  { color: '黄色、咖啡色、米色', dir: '中央 / 本地', num: '5、0', act: '规律作息、整理家居、脚踏实地处理杂事' },
  { color: '白色、金色、银色', dir: '西方', num: '4、9', act: '断舍离、做计划、把规矩定清楚' },
  { color: '黑色、蓝色', dir: '北方', num: '1、6', act: '多喝水、游泳或亲近水边、安静思考' }];
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

// ---------- 命盘 ----------
function computeChart(p) {
  const [y, mo, d] = p.date.split('-').map(Number);
  const known = !!p.time && !p.noTime;
  const [h, mi] = known ? p.time.split(':').map(Number) : [12, 0];
  let lat, lon, zone = null, fixed = null;
  if (p.city === 'custom') { lat = +p.lat; lon = +p.lon; fixed = Math.round(+p.utcOff * 60); }
  else { const c = CITY_LIST.find(c => c[0] === p.city) || CITY_LIST[0]; lat = c[1]; lon = c[2]; zone = c[3]; }
  const utc = localToUtcMs(y, mo, d, h, mi, zone, fixed);
  const offMin = fixed != null ? fixed : tzOffsetMin(zone, utc);
  const jd = jdFromMs(utc);

  // 排八字用的「本地时间」：真太阳时 或 钟表时间
  let localMs = utc + offMin * 60000, solarDiff = 0;
  if (known && p.solar) {
    const solarMs = utc + (lon * 4 + eqTimeMin(jd)) * 60000;
    solarDiff = Math.round((solarMs - localMs) / 60000);
    localMs = solarMs;
  }
  const L = new Date(localMs);
  let ly = L.getUTCFullYear(), lm = L.getUTCMonth() + 1, ld = L.getUTCDate(), lh = L.getUTCHours();
  let jdn = jdnOf(ly, lm, ld);
  if (known && lh >= 23) jdn += 1; // 23:00 起算次日（子初换日）
  const ym = yearMonthPillars(utc);
  const day = dayPillarOfJdn(jdn);
  let hour = null;
  if (known) { const hb = Math.floor((lh + 1) / 2) % 12; hour = [(day[0] * 2 + hb) % 10, hb]; }

  let pillars = { year: ym.year, month: ym.month, day, hour };
  // 手动修改的八字
  const parse = s => { s = (s || '').trim(); if (s.length !== 2) return null;
    const a = STEMS.indexOf(s[0]), b = BRANCHES.indexOf(s[1]); return a >= 0 && b >= 0 && a % 2 === b % 2 ? [a, b] : null; };
  let manual = false;
  if (p.manual) for (const k of ['year', 'month', 'day', 'hour']) {
    const v = parse(p.manual[k]); if (v) { pillars[k] = v; manual = true; }
  }

  const sun = sunLon(jd), moon = moonLon(jd);
  const asc = known ? ascendant(jd, lat, lon) : null;
  // 不知道时辰时，月亮一天移动约 13°，可能跨星座
  let moonUncertain = false;
  if (!known) {
    const a = Math.floor(moonLon(jd - 0.5) / 30), b = Math.floor(moonLon(jd + 0.5) / 30);
    moonUncertain = a !== b;
  }

  // 五行力量（简化）：天干 1，地支藏干 1/0.5/0.3，月令 ×2
  const dm = pillars.day[0];
  const score = [0, 0, 0, 0, 0];
  const pos = [['year', pillars.year], ['month', pillars.month], ['day', pillars.day], ['hour', pillars.hour]];
  for (const [k, pl] of pos) {
    if (!pl) continue;
    if (k !== 'day') score[stemEl(pl[0])] += 1;
    HIDDEN[pl[1]].forEach((s, i) => { score[stemEl(s)] += HIDDEN_W[i] * (k === 'month' ? 2 : 1); });
  }
  const me = stemEl(dm), total = score.reduce((a, b) => a + b, 0);
  const support = score[me] + score[(me + 4) % 5];
  const strong = support / total >= 0.5;
  const fav = strong ? [(me + 1) % 5, (me + 2) % 5, (me + 3) % 5] : [(me + 4) % 5, me];
  const unfav = strong ? [(me + 4) % 5, me] : [(me + 3) % 5, (me + 2) % 5, (me + 1) % 5];
  const elCount = [0, 0, 0, 0, 0];
  for (const [, pl] of pos) if (pl) { elCount[stemEl(pl[0])]++; elCount[BRANCH_EL[pl[1]]]++; }

  return { p, known, lat, lon, zone, offMin, utc, jd, solarDiff, localMs, pillars, manual, dm, score, total, strong, fav, unfav,
    elCount, sun, moon, asc, moonUncertain, sunSign: Math.floor(sun / 30), moonSign: Math.floor(moon / 30),
    ascSign: asc == null ? null : Math.floor(asc / 30), animal: ZODIAC_ANIMAL[pillars.year[1]] };
}

// ---------- 每周运势 ----------
function mondayOf(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return [t.getUTCFullYear(), Math.ceil(((t - y0) / 86400000 + 1) / 7)];
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function computeWeek(ch, monday) {
  const dmEl = stemEl(ch.dm), natalDayB = ch.pillars.day[1], natalYearB = ch.pillars.year[1];
  const refSign = ch.ascSign != null ? ch.ascSign : ch.sunSign; // 宫位：有上升用上升，否则用太阳星座
  const days = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12);
    const jdn = jdnOf(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    const [s, b] = dayPillarOfJdn(jdn);
    const jd = jdFromMs(dt.getTime());
    const moonS = Math.floor(moonLon(jd) / 30);
    let sc = 0; const notes = [];
    const se = stemEl(s);
    if (ch.fav.includes(se)) { sc += 1.5; } else if (ch.unfav.includes(se)) { sc -= 1; }
    if ((b + natalDayB) % 12 === 1) { sc += 2; notes.push('与日支六合，人缘好、易得帮助'); }
    else if (b !== natalDayB && b % 4 === natalDayB % 4) { sc += 1; notes.push('与日支三合，做事较顺'); }
    if (Math.abs(b - natalDayB) === 6) { sc -= 2; notes.push('与日支相冲，易有变动，凡事多留余地'); }
    if (Math.abs(b - natalYearB) === 6) { sc -= 1; notes.push('冲年支（生肖），出行与家事多留意'); }
    const asp = ASPECT((moonS - ch.sunSign + 12) % 12);
    sc += asp[1];
    if (ch.moonSign != null) { const a2 = ASPECT((moonS - ch.moonSign + 12) % 12); sc += a2[1] * 0.5; }
    const house = (moonS - refSign + 12) % 12 + 1;
    const theme = { 2: '财', 8: '财', 5: '爱', 7: '爱', 10: '业', 6: '健', 12: '健' }[house];
    days.push({ dt, s, b, moonS, house, theme, sc, notes, god: tenGod(ch.dm, s) });
  }
  const mid = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3, 12);
  const ym = yearMonthPillars(mid.getTime());
  const sunNow = sunLon(jdFromMs(mid.getTime()));
  const sunSignNow = Math.floor(sunNow / 30);
  const sunHouse = (sunSignNow - refSign + 12) % 12 + 1;
  const yearGod = tenGod(ch.dm, ym.year[0]), monthGod = tenGod(ch.dm, ym.month[0]);
  const termIdx = Math.floor(norm(sunNow) / 15);

  // 梅花易数（时间起卦）：以本周与出生资料取数
  const [wy, wn] = isoWeek(monday);
  const birthD = new Date(ch.p.date + 'T00:00:00');
  const a = (ym.year[1] + 1) + (birthD.getMonth() + 1) + birthD.getDate() + wn + wy;
  const b = a + (ch.pillars.hour ? ch.pillars.hour[1] + 1 : 0) + ch.pillars.day[1] + 1;
  const up = a % 8 || 8, lo = b % 8 || 8, mv = (a + b) % 6 || 6;
  const lines = TRI[lo].l.concat(TRI[up].l);
  const hex = HEX_BY_LINES[lines.join('')];
  const lines2 = lines.slice(); lines2[mv - 1] = 1 - lines2[mv - 1];
  const hex2 = HEX_BY_LINES[lines2.join('')];

  const avg = days.reduce((x, d) => x + d.sc, 0) / 7;
  const godAdj = { 正官: .4, 正印: .4, 食神: .4, 正财: .4, 偏财: .3, 比肩: 0, 偏印: -.1, 伤官: -.2, 七杀: -.3, 劫财: -.4 };
  const monthFav = ch.fav.includes(stemEl(ym.month[0])) ? .4 : ch.unfav.includes(stemEl(ym.month[0])) ? -.3 : 0;
  const overall = clamp(3 + avg * 0.35 + hex[4] * 0.3 + hex2[4] * 0.15 + godAdj[monthGod] + monthFav, 1, 5);
  const area = { 事业: overall, 财运: overall, 感情: overall, 健康: overall };
  const g2a = { 正官: ['事业', .6], 七杀: ['事业', .3], 正印: ['事业', .3], 偏印: ['健康', -.3], 正财: ['财运', .6], 偏财: ['财运', .5],
    劫财: ['财运', -.7], 比肩: ['财运', -.2], 食神: ['感情', .5], 伤官: ['感情', -.3] };
  const ga = g2a[monthGod]; if (ga) area[ga[0]] += ga[1];
  if (monthGod === '七杀' || monthGod === '伤官') area.健康 -= .4;
  const h2a = { 10: '事业', 6: '健康', 2: '财运', 8: '财运', 5: '感情', 7: '感情', 1: '健康' };
  if (h2a[sunHouse]) area[h2a[sunHouse]] += sunHouse === 6 || sunHouse === 12 ? -.3 : .4;
  if (sunHouse === 12) area.健康 -= .3;
  for (const d of days) { const k = { 财: '财运', 爱: '感情', 业: '事业', 健: '健康' }[d.theme]; if (k) area[k] += d.sc > 0 ? .1 : -.05; }
  for (const k in area) area[k] = clamp(Math.round(area[k] * 2) / 2, 1, 5);
  const sorted = days.slice().sort((x, y) => y.sc - x.sc);
  return { days, ym, yearGod, monthGod, sunSignNow, sunHouse, termIdx, hex, hex2, mv, up, lo, lines, overall: Math.round(overall * 2) / 2,
    area, best: sorted.slice(0, 2).filter(d => d.sc > 0), worst: sorted.slice(-2).filter(d => d.sc < 0).reverse() };
}

// ---------- 渲染 ----------
const stars = n => '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : '') + '☆'.repeat(5 - Math.ceil(n));
const level = n => n >= 4.5 ? '大吉' : n >= 3.75 ? '吉' : n >= 3 ? '小吉' : n >= 2.25 ? '平' : '宜守';
const fmtD = d => `${d.getMonth() + 1}/${d.getDate()}`;
const elSpan = e => `<span style="color:${EL_CLASS[e]};font-weight:700">${EL[e]}</span>`;
const degStr = x => `${Math.floor(x % 30)}°${pad2(Math.floor((x % 1) * 60))}′`;

function hexSvg(lines, mv) {
  let s = '<div class="hexfig">';
  for (let i = 5; i >= 0; i--) {
    const on = i === mv - 1 ? ' mv' : '';
    s += lines[i] ? `<div class="hl${on}"><span style="flex:1"></span></div>`
      : `<div class="hl${on}"><span></span><i></i><span></span></div>`;
  }
  return s + '</div>';
}

function renderChart(ch) {
  const P = ch.pillars;
  const cols = [['年柱', P.year], ['月柱', P.month], ['日柱', P.day], ['时柱', P.hour]];
  const th = cols.map(c => `<th>${c[0]}</th>`).join('');
  const god = cols.map(([n, pl]) => `<td>${pl ? (n === '日柱' ? '日主' : tenGod(ch.dm, pl[0])) : '—'}</td>`).join('');
  const stem = cols.map(([, pl]) => `<td class="gz">${pl ? `<span style="color:${EL_CLASS[stemEl(pl[0])]}">${STEMS[pl[0]]}</span>` : '?'}</td>`).join('');
  const br = cols.map(([, pl]) => `<td class="gz">${pl ? `<span style="color:${EL_CLASS[BRANCH_EL[pl[1]]]}">${BRANCHES[pl[1]]}</span>` : '?'}</td>`).join('');
  const hid = cols.map(([, pl]) => `<td style="font-size:12px">${pl ? HIDDEN[pl[1]].map(s => STEMS[s] + '·' + tenGod(ch.dm, s)).join('<br>') : ''}</td>`).join('');
  const tot = ch.score.reduce((a, b) => a + b, 0);
  const bar = ch.score.map((v, i) => v ? `<span style="width:${v / tot * 100}%;background:${EL_CLASS[i]}">${EL[i]} ${Math.round(v / tot * 100)}%</span>` : '').join('');
  const off = ch.offMin, offS = `UTC${off >= 0 ? '+' : '−'}${Math.floor(Math.abs(off) / 60)}${Math.abs(off) % 60 ? ':' + pad2(Math.abs(off) % 60) : ''}`;
  const L = new Date(ch.localMs);
  const timeNote = !ch.known ? '未提供出生时间：时柱与上升星座无法推算，月亮星座按当天中午估算。'
    : ch.p.solar ? `出生地当时时区 ${offS}；按出生地经度换算真太阳时为 ${pad2(L.getUTCHours())}:${pad2(L.getUTCMinutes())}（与钟表时间相差 ${ch.solarDiff > 0 ? '+' : ''}${ch.solarDiff} 分钟），时柱按真太阳时排。`
    : `出生地当时时区 ${offS}；时柱按钟表时间排（未用真太阳时）。`;
  const me = stemEl(ch.dm);
  const astro = [
    ['☀️ 太阳', ch.sunSign, ch.sun, '核心性格与人生方向'],
    ['🌙 月亮', ch.moonSign, ch.moon, '内在情绪与安全感需求'],
    ['⬆️ 上升', ch.ascSign, ch.asc, '给人的第一印象与处事方式']];
  const astroRows = astro.map(([n, s, deg, what]) => s == null
    ? `<div class="astro-row"><b>${n}</b><span class="hint" style="margin:0">需要出生时间才能推算</span></div>`
    : `<div class="astro-row"><b>${n}</b><span class="sign">${SIGN_GLYPH[s]} ${SIGNS[s]}座 <small>${degStr(deg)}</small></span>
       <span class="what">${what}：${SIGN_TRAIT[s]}。</span></div>`).join('');
  return `
    <div class="section-label" style="margin-top:0">八字（四柱）${ch.manual ? ' · <b>已用手动修改的八字</b>' : ''}</div>
    <div class="table-wrap"><table class="bz-table"><tr><th></th>${th}</tr>
      <tr><th>十神</th>${god}</tr><tr><th>天干</th>${stem}</tr><tr><th>地支</th>${br}</tr><tr><th>藏干</th>${hid}</tr></table></div>
    <div class="hint">${esc(timeNote)} 生肖：${ch.animal}（以立春为界）。</div>
    <div class="section-label">五行力量（简化计算，月令加倍）</div>
    <div class="energy">${bar}</div>
    <p style="margin:10px 0 0">日主 <b>${STEMS[ch.dm]}${EL[me]}</b>，${ch.strong ? '偏<b>身强</b>' : '偏<b>身弱</b>'}；
      喜用五行：${ch.fav.map(elSpan).join('、')}，宜少：${ch.unfav.map(elSpan).join('、')}。</p>
    <div class="hint">喜用神按「扶抑法」简化推算，专业命理还会看调候、格局与大运，结果仅供参考。</div>
    <div class="section-label">星座（太阳 / 月亮 / 上升）</div>
    ${astroRows}
    ${ch.moonUncertain ? '<div class="hint">⚠️ 出生当天月亮跨了星座，没有出生时间时月亮星座可能不准。</div>' : ''}
    ${ch.ascSign != null && (ch.asc % 30 < 1 || ch.asc % 30 > 29) ? '<div class="hint">⚠️ 上升点刚好在两个星座交界，出生时间差几分钟就可能变成相邻星座。</div>' : ''}`;
}

function renderWeek(ch, w, monday) {
  const end = new Date(monday); end.setDate(end.getDate() + 6);
  const hx = w.hex, hx2 = w.hex2;
  const rows = w.days.map(d => {
    const lv = d.sc >= 2 ? ['吉', 'good'] : d.sc >= 0 ? ['平', 'neu'] : ['留意', 'bad'];
    const today = new Date(); const isToday = d.dt.toDateString() === today.toDateString();
    const themeTxt = { 财: '💰 财务', 爱: '💗 感情', 业: '💼 事业', 健: '🩺 身心' }[d.theme] || '';
    return `<tr${isToday ? ' class="today"' : ''}><td>${fmtD(d.dt)} 周${WEEKDAYS[d.dt.getDay()]}</td>
      <td>${gz(d.s, d.b)}<br><small>${d.god}</small></td>
      <td>${SIGN_GLYPH[d.moonS]} ${SIGNS[d.moonS]}<br><small>第${d.house}宫 ${themeTxt}</small></td>
      <td><span class="tag ${lv[1]}">${lv[0]}</span></td>
      <td style="text-align:left;font-size:13px">${d.notes.join('；') || (d.sc >= 2 ? '整体顺，适合推进重要的事' : d.sc >= 0 ? '平稳，按部就班' : '能量较弱，少做重大决定')}</td></tr>`;
  }).join('');
  const fav = ch.fav[0], luck = EL_LUCK[fav];
  const dayList = arr => arr.map(d => `${fmtD(d.dt)}（周${WEEKDAYS[d.dt.getDay()]}）`).join('、');
  const refName = ch.ascSign != null ? '上升' : '太阳';
  return `
    <div class="slip">
      <div class="slip-head">
        <span class="slip-level">${level(w.overall)}</span>
        <span class="fstars">${stars(w.overall)}</span>
        <span class="slip-no">${monday.getFullYear()}年 ${fmtD(monday)} – ${fmtD(end)} · ${TERMS[w.termIdx]}前后</span>
      </div>
      <div class="area-grid">${Object.entries(w.area).map(([k, v]) => `<div><b>${k}</b><span>${stars(v)}</span></div>`).join('')}</div>
      <div class="jie">
        <h3>☯ 本周卦象（梅花易数 · 时间起卦）</h3>
        <div class="hex-wrap">
          ${hexSvg(w.lines, w.mv)}
          <div><p><b style="font-size:18px">第 ${hx[0]} 卦 · ${hexFull(hx)}</b></p>
            <p>${hx[5]}</p>
            <p class="hint" style="margin:4px 0">动爻：第 ${w.mv} 爻 → 变卦 <b>${hexFull(hx2)}</b>（周末走向）：${hx2[5]}</p></div>
        </div>
        <h3>🀄 八字流运</h3>
        <p>流年 <b>${gz(...w.ym.year)}</b>（${w.yearGod}）· 流月 <b>${gz(...w.ym.month)}</b>（${w.monthGod}）</p>
        <p><span class="tag neu">${w.monthGod}</span>${GOD_TEXT[w.monthGod]}</p>
        <p>本月天干属${elSpan(stemEl(w.ym.month[0]))}，${ch.fav.includes(stemEl(w.ym.month[0])) ? '是你的喜用五行，整体助力较多。'
          : ch.unfav.includes(stemEl(w.ym.month[0])) ? '不是你的喜用五行，做事多一分耐心。' : '对你影响中性。'}</p>
        <h3>✨ 星象</h3>
        <p>太阳本周在 <b>${SIGNS[w.sunSignNow]}座</b>，落在你（以${refName}${SIGNS[ch.ascSign != null ? ch.ascSign : ch.sunSign]}起算）的<b>第 ${w.sunHouse} 宫：${HOUSE_TOPIC[w.sunHouse]}</b>。${HOUSE_TIP[w.sunHouse]}</p>
        <p>月亮约两天半换一个星座，每天的情绪重点见下表。</p>
        <h3>📅 每日一览</h3>
        <div class="table-wrap"><table class="week-table"><tr><th>日期</th><th>日柱</th><th>月亮</th><th>评级</th><th>提示</th></tr>${rows}</table></div>
        <h3>🍀 本周建议</h3>
        ${w.best.length ? `<p><span class="tag good">好日子</span>${dayList(w.best)}，适合安排重要的事。</p>` : ''}
        ${w.worst.length ? `<p><span class="tag bad">留意</span>${dayList(w.worst)}，少做重大决定，多留余地。</p>` : ''}
        <p><span class="tag neu">开运</span>喜用五行 ${elSpan(fav)}：幸运色 ${luck.color}；方位 ${luck.dir}；数字 ${luck.num}；建议 ${luck.act}。</p>
      </div>
      <div class="disclaimer">综合八字、星座、易经推算 · 仅供娱乐参考，不能替代专业意见</div>
    </div>`;
}

// ---------- 界面 ----------
const root = document.getElementById('fortuneView');
if (!root) return;
const css = document.createElement('style');
css.textContent = `
  #fortuneView [hidden] { display:none !important; }
  .f-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(200px,1fr)); gap:10px 12px; }
  .f-grid label { display:flex; flex-direction:column; gap:4px; font-size:13px; color:var(--muted); }
  .f-grid input, .f-grid select, #fProfiles { font-size:16px; padding:10px 12px; border:1px solid var(--border); border-radius:8px;
    background:var(--bg); color:var(--text); font-family:inherit; min-width:0; }
  .f-checks { display:flex; flex-wrap:wrap; gap:6px 18px; margin-top:10px; font-size:14px; }
  .f-checks label { display:flex; align-items:center; gap:6px; }
  .bz-table td.gz { font-size:26px; font-weight:800; }
  .bz-table th { white-space:nowrap; }
  .astro-row { display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 12px; padding:8px 0; border-bottom:1px dashed var(--border); }
  .astro-row:last-of-type { border-bottom:none; }
  .astro-row b { min-width:64px; } .astro-row .sign { font-size:18px; font-weight:700; min-width:130px; }
  .astro-row .sign small { font-size:12px; color:var(--muted); font-weight:400; } .astro-row .what { flex:1 1 260px; color:var(--muted); font-size:14px; }
  .fstars { font-size:20px; letter-spacing:2px; color:var(--gold); }
  .area-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(150px,1fr)); gap:6px; margin-bottom:4px; }
  .area-grid div { display:flex; justify-content:space-between; gap:8px; background:rgba(127,127,127,.1); border-radius:6px; padding:6px 10px; }
  .area-grid span { color:var(--gold); letter-spacing:1px; }
  .hex-wrap { display:flex; gap:16px; align-items:center; flex-wrap:wrap; }
  .hex-wrap > div:last-child { flex:1 1 240px; }
  .hexfig { display:flex; flex-direction:column; gap:6px; width:86px; padding:6px; }
  .hexfig .hl { display:flex; gap:12px; height:10px; } .hexfig .hl span { flex:1; background:currentColor; border-radius:2px; }
  .hexfig .hl i { width:0; } .hexfig .hl.mv span { background:var(--bad); }
  .week-table td, .week-table th { padding:6px; font-size:14px; } .week-table small { opacity:.75; font-size:12px; }
  .week-table tr.today td { background:rgba(127,127,127,.14); font-weight:700; }
  .week-nav { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px; }
`;
document.head.appendChild(css);

const cityOpts = CITIES.map(([g, list]) => `<optgroup label="${g}">${list.map(c => `<option>${c[0]}</option>`).join('')}</optgroup>`).join('')
  + '<option value="custom">其他地点（手动输入经纬度）</option>';
root.innerHTML = `
  <p class="subtitle">输入出生资料，结合八字、星座（太阳 / 月亮 / 上升）与易经卦象，看每一周的运势</p>
  <div class="card">
    <div class="input-row" style="margin-bottom:12px;align-items:center" id="fProfileRow" hidden>
      <select id="fProfiles" style="flex:1"></select>
      <button class="secondary small" id="fDel">删除</button>
    </div>
    <div class="f-grid">
      <label>称呼<input id="fName" placeholder="例如：自己 / 妈妈" maxlength="20"></label>
      <label>出生日期（公历）<input id="fDate" type="date" min="1900-01-01" max="2100-12-31"></label>
      <label>出生时间（钟表时间）<input id="fTime" type="time"></label>
      <label>出生地<select id="fCity">${cityOpts}</select></label>
    </div>
    <div class="f-grid" id="fCustom" hidden style="margin-top:10px">
      <label>纬度（北为正）<input id="fLat" type="number" step="0.001" placeholder="3.139"></label>
      <label>经度（东为正）<input id="fLon" type="number" step="0.001" placeholder="101.687"></label>
      <label>当时时区 UTC+<input id="fOff" type="number" step="0.25" placeholder="8"></label>
    </div>
    <div class="f-checks">
      <label><input type="checkbox" id="fNoTime"> 不知道出生时间</label>
      <label><input type="checkbox" id="fSolar" checked> 时柱用真太阳时（按出生地经度校正）</label>
    </div>
    <details style="margin-top:10px"><summary style="font-size:14px">已经知道自己的八字？可以手动填写（会覆盖自动推算）</summary>
      <div class="f-grid" style="margin-top:8px">
        <label>年柱<input id="fMY" placeholder="例如 甲子" maxlength="2"></label>
        <label>月柱<input id="fMM" placeholder="例如 丙寅" maxlength="2"></label>
        <label>日柱<input id="fMD" placeholder="例如 戊午" maxlength="2"></label>
        <label>时柱<input id="fMH" placeholder="例如 壬子" maxlength="2"></label>
      </div>
      <div class="hint">留空的柱会用自动推算的结果；手动八字只影响八字部分，星座仍按出生日期时间计算。</div>
    </details>
    <div class="dream-actions">
      <button id="fGo">看本周运势</button>
      <button id="fSave" class="secondary">💾 保存资料</button>
    </div>
    <div class="hint" id="fMsg">资料只保存在这台设备的浏览器里，不会上传。</div>
  </div>
  <div class="card" id="fChartCard" hidden><h2>你的命盘</h2><div id="fChart"></div></div>
  <div class="card" id="fWeekCard" hidden>
    <h2>每周运势</h2>
    <div class="week-nav"><button class="secondary small" id="fPrev">‹ 上一周</button>
      <button class="secondary small" id="fThis">本周</button><button class="secondary small" id="fNext">下一周 ›</button></div>
    <div id="fWeek"></div>
  </div>`;

const $f = id => document.getElementById(id);
const KEY = 'luckFortuneProfiles';
let weekOffset = 0, lastChart = null;
const loadProfiles = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
const saveProfiles = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} };

function readForm() {
  return {
    name: $f('fName').value.trim(), date: $f('fDate').value, time: $f('fTime').value, city: $f('fCity').value,
    lat: $f('fLat').value, lon: $f('fLon').value, utcOff: $f('fOff').value,
    noTime: $f('fNoTime').checked, solar: $f('fSolar').checked,
    manual: { year: $f('fMY').value, month: $f('fMM').value, day: $f('fMD').value, hour: $f('fMH').value }
  };
}
function fillForm(p) {
  $f('fName').value = p.name || ''; $f('fDate').value = p.date || ''; $f('fTime').value = p.time || '';
  $f('fCity').value = p.city || CITY_LIST[0][0]; $f('fLat').value = p.lat || ''; $f('fLon').value = p.lon || ''; $f('fOff').value = p.utcOff || '';
  $f('fNoTime').checked = !!p.noTime; $f('fSolar').checked = p.solar !== false;
  const m = p.manual || {}; $f('fMY').value = m.year || ''; $f('fMM').value = m.month || ''; $f('fMD').value = m.day || ''; $f('fMH').value = m.hour || '';
  syncForm();
}
function syncForm() {
  $f('fCustom').hidden = $f('fCity').value !== 'custom';
  $f('fTime').disabled = $f('fNoTime').checked;
}
function validate(p) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) return '请填写出生日期。';
  const y = +p.date.slice(0, 4); if (y < 1900 || y > 2100) return '出生年份请在 1900–2100 之间。';
  if (!p.noTime && !p.time) return '请填写出生时间，或勾选「不知道出生时间」。';
  if (p.city === 'custom') {
    if (!(Math.abs(+p.lat) <= 66) || p.lat === '') return '请填写纬度（-66 到 66 之间）。';
    if (!(Math.abs(+p.lon) <= 180) || p.lon === '') return '请填写经度（-180 到 180 之间）。';
    if (p.utcOff === '' || !(Math.abs(+p.utcOff) <= 14)) return '请填写出生地当时的时区，例如马来西亚填 8。';
  }
  return null;
}
function renderProfiles(sel) {
  const list = loadProfiles();
  $f('fProfileRow').hidden = !list.length;
  $f('fProfiles').innerHTML = list.map((p, i) => `<option value="${i}">${esc(p.name || '未命名')} · ${esc(p.date)}</option>`).join('')
    + '<option value="new">＋ 新增一个人</option>';
  if (sel != null) $f('fProfiles').value = String(sel);
}
function run() {
  const p = readForm(), err = validate(p);
  if (err) { $f('fMsg').textContent = err; return; }
  try {
    lastChart = computeChart(p);
  } catch (e) { console.error(e); $f('fMsg').textContent = '计算出错：' + e.message; return; }
  $f('fMsg').textContent = '资料只保存在这台设备的浏览器里，不会上传。';
  $f('fChart').innerHTML = renderChart(lastChart);
  $f('fChartCard').hidden = false;
  showWeek();
}
function showWeek() {
  if (!lastChart) return;
  const mon = mondayOf(new Date()); mon.setDate(mon.getDate() + weekOffset * 7);
  $f('fWeek').innerHTML = renderWeek(lastChart, computeWeek(lastChart, mon), mon);
  $f('fWeekCard').hidden = false;
  $f('fThis').textContent = weekOffset === 0 ? '本周' : '回到本周';
}

$f('fCity').onchange = syncForm; $f('fNoTime').onchange = syncForm;
$f('fGo').onclick = () => { weekOffset = 0; run(); $f('fChartCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
$f('fPrev').onclick = () => { weekOffset--; showWeek(); };
$f('fNext').onclick = () => { weekOffset++; showWeek(); };
$f('fThis').onclick = () => { weekOffset = 0; showWeek(); };
$f('fSave').onclick = () => {
  const p = readForm(), err = validate(p);
  if (err) { $f('fMsg').textContent = err; return; }
  const list = loadProfiles();
  const cur = $f('fProfiles').value;
  let idx = list.findIndex(x => (x.name || '') === p.name);
  if (cur !== 'new' && cur !== '' && list[+cur] && idx < 0) idx = +cur;
  if (idx >= 0) list[idx] = p; else { list.push(p); idx = list.length - 1; }
  saveProfiles(list); renderProfiles(idx);
  $f('fMsg').textContent = `已保存「${p.name || '未命名'}」✓（只存在这台设备）`;
  run();
};
$f('fProfiles').onchange = () => {
  const v = $f('fProfiles').value;
  if (v === 'new') { fillForm({}); $f('fChartCard').hidden = $f('fWeekCard').hidden = true; lastChart = null; return; }
  fillForm(loadProfiles()[+v]); weekOffset = 0; run();
};
$f('fDel').onclick = () => {
  const v = $f('fProfiles').value; if (v === 'new') return;
  const list = loadProfiles(); const name = list[+v] && (list[+v].name || '未命名');
  if (!confirm(`删除「${name}」的资料？`)) return;
  list.splice(+v, 1); saveProfiles(list); renderProfiles(list.length ? 0 : 'new');
  if (list.length) { fillForm(list[0]); run(); } else { fillForm({}); $f('fChartCard').hidden = $f('fWeekCard').hidden = true; }
};

const first = loadProfiles();
renderProfiles(first.length ? 0 : null);
if (first.length) { fillForm(first[0]); run(); } else syncForm();

// 供测试用
window.__fortune = { computeChart, computeWeek, sunLon, moonLon, ascendant, tzOffsetMin, yearMonthPillars, dayPillarOfJdn, jdnOf, HEX_BY_LINES };
})();
