// #23 江岸老街故事讲解智能体 · 史料库与问答引擎（零依赖，纯函数）
// 红线：不编造史实、不拿历史人物开玩笑 —— 每条史实必带出处（文献 / 公告 / 政府公开资料）；查不到固定回「暂无确切资料」；空出处的条目不进检索、不展示。
// 资料口径：据公开出版的地方志、文物保护公告与政府公开资料整理；不确定的内容直接写「暂无确切资料」，不猜不补。

export const TODAY = '2026-12-18';
export const REFUSE_ZH = '暂无确切资料';
export const REFUSE_EN = 'No confirmed material (暂无确切资料).';
export const REFUSE_TEXT_ZH = '暂无确切资料：本库 10 栋老建筑的条目里没有能对上的记载，不敢替你编。换个问法，或者从下面这些条目问起。';
export const REFUSE_TEXT_EN = 'No confirmed material: the archive has no entry that matches this question, so I will not make one up. Try rephrasing, or start from one of the entries below.';
export const LANG_NAME = { zh: '中文', en: 'English' };

// 出处：kind 分 文献 / 公告 / 政府公开资料 三类；不带任何网址
const S = {
  wenshi: { title: '《武汉文史资料》相关辑刊', publisher: '武汉市政协文史资料委员会', kind: '文献', note: '篇目与页码以纸本为准' },
  wenshizhi: { title: '《武汉市志·文物志》', publisher: '武汉地方志编纂委员会', kind: '文献', note: '以志书条目原文为准' },
  jianganzhi: { title: '《江岸区志》', publisher: '江岸区地方志编纂委员会', kind: '文献', note: '以志书条目原文为准' },
  wenbao: { title: '武汉市人民政府公布的文物保护单位名录', publisher: '武汉市人民政府', kind: '公告', note: '批次与年份以政府公告原文为准' },
  guojiawenbao: { title: '国务院公布的全国重点文物保护单位名录', publisher: '国务院', kind: '公告', note: '批次与年份以公告原文为准' },
  wuhanGov: { title: '武汉市人民政府门户网站公开的场馆与老街资料', publisher: '武汉市人民政府', kind: '政府公开资料', note: '以发布页原文为准' },
  jiangganGov: { title: '江岸区人民政府门户网站公开的老街与场馆资料', publisher: '江岸区人民政府', kind: '政府公开资料', note: '以发布页原文为准' },
  museum: { title: '场馆现场公示牌与官方公开介绍', publisher: '各场馆', kind: '政府公开资料', note: '开放时间以现场当日公告为准' },
};

// 10 栋老建筑 · 每栋若干条史实；text 为「暂无确切资料…」的条目表示本库未收到可靠记载
export const BUILDINGS = [
  {
    id: 'bagong', name: '巴公房子', nameEn: 'Bagong House', alias: ['巴公', '巴诺夫', '巴公洋房', 'ba gong'],
    area: '鄱阳街、洞庭街与黎黄陂路交会处一带', areaEn: 'where Poyang, Dongting and Lihuangpi roads meet',
    era: '约 1910 年', eraEn: 'c. 1910', kind: '红砖转角楼', kindEn: 'red-brick corner block',
    summary: '汉口原俄租界片区里有名的红砖转角楼，三层，转角作圆弧处理，拱券窗连续排列。',
    summaryEn: 'A well-known three-storey red-brick corner block in the former Russian concession, with a rounded corner and rows of arched windows.',
    facts: [
      { id: 'b1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '哪条路', '什么地方', 'where', 'located', 'address'], kwEn: ['where', 'located', 'address', 'which road'],
        text: '巴公房子在鄱阳街、洞庭街与黎黄陂路交会处一带，属汉口原俄租界片区，是一栋三层红砖转角楼。',
        textEn: 'Bagong House stands where Poyang Road, Dongting Road and Lihuangpi Road meet, in the former Russian concession area of Hankou. It is a three-storey red-brick corner block.',
        source: S.wenshizhi },
      { id: 'b2', topic: '年代', kw: ['哪一年', '哪年', '什么时候', '建于', '建成', '年代', '1910', '谁建', '谁修', '名字', '为什么叫', '由来'], kwEn: ['when', 'what year', 'built', 'year', '1910', 'who built', 'name'],
        text: '巴公房子约建于 1910 年前后（通行记载为 1910 年），由在汉口经营茶叶的俄商巴诺夫家族出资修建，所以俗称「巴公房子」。确切开工年份与竣工日期以原文为准。',
        textEn: 'Bagong House dates from about 1910 (commonly given as 1910) and was built with money from the Panov family of Russian tea merchants in Hankou, hence the name. Exact start and completion dates follow the original source.',
        source: S.wenshi },
      { id: 'b3', topic: '建筑特点', kw: ['特点', '风格', '几层', '三层', '什么样子', '拱窗', '拱券', '砖', '结构', '建筑'], kwEn: ['style', 'feature', 'floors', 'storey', 'brick', 'arch', 'architecture'],
        text: '三层红砖清水墙，转角作圆弧形处理，立面以连续拱券窗、层间腰线和砖砌檐口为主，属于近代西式砖木（砖混）建筑。',
        textEn: 'Three storeys of exposed red brick, a rounded corner, continuous arched windows, string courses between floors and a brick cornice: a modern Western-style brick-and-timber (brick-and-concrete) building.',
        source: S.wenshizhi },
      { id: 'b4', topic: '保护级别', kw: ['保护', '文保', '文物', '几级', '级别', '受保护'], kwEn: ['heritage', 'protection', 'listed', 'monument'],
        text: '巴公房子列入武汉市文物保护单位名录（批次与年份以政府公告原文为准）。',
        textEn: 'Bagong House is on the Wuhan municipal list of protected cultural relics (batch and year follow the government notice).',
        source: S.wenbao },
      { id: 'b5', topic: '今日', kw: ['现在', '今天', '开放', '参观', '用途', '做什么用', '可以进'], kwEn: ['now', 'today', 'open', 'visit', 'use'],
        text: '巴公房子近年经修缮后，作为老街片区的文化展示与商业空间使用；具体开放时间与业态以现场公告为准。',
        textEn: 'After recent restoration, Bagong House is used for cultural display and commercial space in the old-street district; opening hours and tenants follow on-site notices.',
        source: S.jiangganGov },
      { id: 'b6', topic: '设计者', kw: ['设计', '设计师', '谁设计', '设计者', '承建', '营造'], kwEn: ['architect', 'designer', 'builder', 'designed', 'who designed'],
        text: '巴公房子的具体设计者与承建方：暂无确切资料。',
        textEn: 'The architect and builder of Bagong House: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'jianghanguan', name: '江汉关大楼', nameEn: 'Jianghan Customs House', alias: ['江汉关', '武汉关', '海关大楼', 'customs'],
    area: '汉口沿江大道中段、江汉路口附近', areaEn: 'Yanjiang Avenue near the Jianghan Road crossing',
    era: '1924 年落成', eraEn: 'completed 1924', kind: '钟楼式海关建筑', kindEn: 'customs house with clock tower',
    summary: '沿江而立的钟楼式海关建筑，1924 年落成，四面钟面长期整点报时，是老汉口的地标。',
    summaryEn: 'A customs house with a clock tower on the waterfront, completed in 1924; its four-faced clock long marked the hours and it is a landmark of old Hankou.',
    facts: [
      { id: 'j1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '什么地方', '江汉路'], kwEn: ['where', 'located', 'address'],
        text: '江汉关大楼在汉口沿江大道中段、江汉路口附近，临长江，是汉口沿江地标之一。',
        textEn: 'Jianghan Customs House stands on the middle stretch of Yanjiang Avenue near its junction with Jianghan Road, facing the Yangtze, one of the landmarks of the Hankou waterfront.',
        source: S.wenshizhi },
      { id: 'j2', topic: '年代', kw: ['哪一年', '哪年', '什么时候', '落成', '建成', '年代', '1924'], kwEn: ['when', 'built', 'completed', 'year', '1924'],
        text: '江汉关大楼于 1924 年落成（通行记载），是近代汉口海关办公与报时的重要建筑。',
        textEn: 'Jianghan Customs House was completed in 1924 (commonly cited date), serving as an office for the Hankou customs and a timekeeper for the city.',
        source: S.wenshi },
      { id: 'j3', topic: '钟楼', kw: ['钟楼', '钟面', '报时', '大钟', '钟'], kwEn: ['clock', 'tower', 'bell', 'chime'],
        text: '大楼顶部设钟楼，四面有钟面，长期承担整点报时功能，是老汉口人熟悉的地标。',
        textEn: 'A clock tower tops the building, with a face on each of four sides; it long struck the hours and is a familiar landmark for old Hankou residents.',
        source: S.wenshizhi },
      { id: 'j4', topic: '名称', kw: ['改名', '为什么叫', '名称', '武汉关', '名字'], kwEn: ['name', 'renamed', 'wuhan customs'],
        text: '1950 年代后海关机构名称变更，大楼一度称「武汉关」；「江汉关」的旧称在民间与文物名称中沿用至今。',
        textEn: 'After the 1950s the customs office was renamed and the building was for a time called "Wuhan Customs"; the older name "Jianghan Customs" survives in popular use and in its heritage designation.',
        source: S.wenshi },
      { id: 'j5', topic: '博物馆', kw: ['博物馆', '开放', '参观', '现在', '2015', '做什么用'], kwEn: ['museum', 'open', 'visit', 'now', '2015'],
        text: '2015 年起江汉关大楼作为江汉关博物馆对外开放（公开报道），常设展陈讲述近代海关与武汉城市史；开放安排以馆方公告为准。',
        textEn: 'Since 2015 the building has opened to the public as the Jianghan Customs Museum, with permanent displays on the modern customs service and the history of Wuhan; opening arrangements follow the museum\'s notices.',
        source: S.wuhanGov },
      { id: 'j6', topic: '设计者', kw: ['设计', '设计师', '谁设计', '营造厂', '承建'], kwEn: ['architect', 'designer', 'builder', 'designed', 'who designed'],
        text: '江汉关大楼的设计师与承建营造厂：暂无确切资料（本库未收到可靠记载，不猜）。',
        textEn: 'The architect and building contractor of Jianghan Customs House: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'baqi', name: '八七会议会址', nameEn: 'Site of the August 7th Meeting', alias: ['八七会议', '八七', '会址', 'august 7'],
    area: '汉口鄱阳街 139 号', areaEn: '139 Poyang Road, Hankou',
    era: '1927 年 8 月 7 日', eraEn: '7 August 1927', kind: '西式楼房 · 纪念馆', kindEn: 'Western-style building, now a memorial',
    summary: '1927 年 8 月 7 日中共中央在此召开紧急会议，史称「八七会议」，会址今为纪念馆。',
    summaryEn: 'On 7 August 1927 the CPC Central Committee held an emergency meeting here, known as the August 7th Meeting; the site is now a memorial.',
    facts: [
      { id: 'q1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '鄱阳街', '139', '什么地方'], kwEn: ['where', 'located', 'address'],
        text: '八七会议会址在汉口鄱阳街 139 号，是一栋三层西式楼房。',
        textEn: 'The site of the August 7th Meeting is at 139 Poyang Road, Hankou, in a three-storey Western-style building.',
        source: S.wenshizhi },
      { id: 'q2', topic: '年代与事件', kw: ['哪一年', '哪年', '什么时候', '哪一天', '8月7日', '1927', '召开', '会议', '什么事'], kwEn: ['when', 'what happened', '1927', 'meeting', 'date'],
        text: '1927 年 8 月 7 日，中共中央在此召开紧急会议，史称「八七会议」。这是第一次国共合作失败后的一次重要会议。',
        textEn: 'On 7 August 1927 the CPC Central Committee held an emergency meeting here, known as the August 7th Meeting, an important meeting after the collapse of the first united front.',
        source: S.wenshi },
      { id: 'q3', topic: '当时地点', kw: ['哪一带', '俄租界', '三教街', '公寓', '原址', '当时'], kwEn: ['concession', 'original site', 'neighbourhood'],
        text: '会址所在片区属当时汉口原俄租界一带（通行记载为三教街一处西式公寓内）；具体门牌沿革以纪念馆展陈为准。',
        textEn: 'The meeting took place in what was then the former Russian concession area of Hankou, in a Western-style apartment building; details of the old street name follow the memorial\'s displays.',
        source: S.jianganzhi },
      { id: 'q4', topic: '今天', kw: ['现在', '纪念馆', '开放', '参观', '做什么用'], kwEn: ['now', 'open', 'visit', 'museum', 'memorial'],
        text: '八七会议会址现为纪念馆，对公众开放，供参观与学习；开放安排以馆方公告为准。',
        textEn: 'The site is now a memorial hall open to the public; visiting arrangements follow the museum\'s notices.',
        source: S.museum },
      { id: 'q5', topic: '保护级别', kw: ['保护', '文保', '文物', '几级', '全国重点', '级别'], kwEn: ['heritage', 'protection', 'listed', 'monument'],
        text: '八七会议会址被列入全国重点文物保护单位名录（批次以公告原文为准）。',
        textEn: 'The site of the August 7th Meeting is on the national list of major protected cultural relics (batch per the original notice).',
        source: S.guojiawenbao },
      { id: 'q6', topic: '细节', kw: ['多少人', '谁参加', '代表', '内容', '说了什么', '决议', '房间', '住哪', '哪个房间', '住在哪'], kwEn: ['who attended', 'delegates', 'resolution', 'content'],
        text: '八七会议出席会议的具体人数与人员名单：本库未收确切记载，暂无确切资料（请查纪念馆展陈或原文）。',
        textEn: 'The exact number of participants and their names: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'whgz', name: '武汉国民政府旧址（南洋大楼）', nameEn: 'Former Site of the Wuhan Nationalist Government (Nanyang Building)', alias: ['武汉国民政府', '南洋大楼', '南洋兄弟', 'nanyang'],
    area: '汉口中山大道一带', areaEn: 'along Zhongshan Avenue, Hankou',
    era: '1927 年在此办公', eraEn: 'occupied in 1927', kind: '近代高层商业建筑', kindEn: 'modern high-rise commercial building',
    summary: '南洋兄弟烟草公司投资兴建的南洋大楼；1927 年武汉国民政府曾在此办公，今设纪念馆。',
    summaryEn: 'The Nanyang Building, built with funds from the Nanyang Brothers Tobacco Company; the Wuhan Nationalist Government worked here in 1927 and it now houses a memorial.',
    facts: [
      { id: 'w1', topic: '位置与名称', kw: ['在哪', '哪里', '地址', '位置', '中山大道', '什么地方', '哪个旧址', '旧址是什么'], kwEn: ['where', 'located', 'address', 'former site', 'which former', 'which site', 'nanyang building'],
        text: '武汉国民政府旧址在汉口中山大道一带，建筑原名南洋大楼，由南洋兄弟烟草公司投资兴建。',
        textEn: 'The former site of the Wuhan Nationalist Government is along Zhongshan Avenue in Hankou; the building, originally the Nanyang Building, was funded by the Nanyang Brothers Tobacco Company.',
        source: S.wenshizhi },
      { id: 'w2', topic: '历史事件', kw: ['哪一年', '哪年', '什么时候', '1927', '办公', '国民政府', '历史'], kwEn: ['when', '1927', 'government', 'history'],
        text: '1927 年，武汉国民政府曾在此办公（通行记载），是第一次国共合作时期的重要历史见证。',
        textEn: 'In 1927 the Wuhan Nationalist Government worked in this building (commonly cited), making it an important witness to the first united front period.',
        source: S.wenshi },
      { id: 'w3', topic: '建筑特点', kw: ['特点', '建筑', '风格', '高层', '塔楼', '什么样子'], kwEn: ['style', 'architecture', 'feature', 'tower'],
        text: '南洋大楼是近代高层商业建筑，立面装饰与中部塔楼样式在当时的汉口较为少见。',
        textEn: 'The Nanyang Building was a modern high-rise commercial building; its facade decoration and central tower were unusual in Hankou at the time.',
        source: S.jianganzhi },
      { id: 'w4', topic: '今天', kw: ['现在', '纪念馆', '开放', '参观', '做什么用'], kwEn: ['now', 'open', 'visit', 'memorial'],
        text: '旧址现设纪念馆并对公众开放，参观安排以馆方公告为准。',
        textEn: 'The site now houses a memorial open to the public; visiting arrangements follow its notices.',
        source: S.museum },
      { id: 'w5', topic: '建成年份', kw: ['哪一年建成', '建成年份', '建成年代', '始建', '哪年建'], kwEn: ['year built', 'completed', 'built in'],
        text: '南洋大楼建成的确切年份：暂无确切资料（常见说法不一，本库不采信未核之说）。',
        textEn: 'The exact year the Nanyang Building was completed: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'song', name: '宋庆龄汉口旧居', nameEn: 'Soong Ching-ling\'s Former Residence in Hankou', alias: ['宋庆龄', '旧居', 'soong'],
    area: '汉口沿江大道 162 号', areaEn: '162 Yanjiang Avenue, Hankou',
    era: '1926 年底至 1927 年', eraEn: 'late 1926 to 1927', kind: '近代西式楼房', kindEn: 'modern Western-style building',
    summary: '沿江大道上的近代西式楼房，1926 年底至 1927 年宋庆龄在武汉期间曾在此居住。',
    summaryEn: 'A modern Western-style building on Yanjiang Avenue where Soong Ching-ling lived during her time in Wuhan from late 1926 into 1927.',
    facts: [
      { id: 's1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '沿江大道', '162', '什么地方'], kwEn: ['where', 'located', 'address', 'which road', 'road', 'street'],
        text: '宋庆龄汉口旧居在汉口沿江大道 162 号，是一栋近代西式楼房。',
        textEn: 'Soong Ching-ling\'s former residence is at 162 Yanjiang Avenue, Hankou, a modern Western-style building.',
        source: S.wenshizhi },
      { id: 's2', topic: '居住时间', kw: ['什么时候', '哪一年', '哪年', '1926', '1927', '居住', '住', '住了多久'], kwEn: ['when', '1926', '1927', 'lived', 'live', 'stay'],
        text: '1926 年底至 1927 年，宋庆龄在武汉期间曾在此居住（通行记载）。',
        textEn: 'From late 1926 into 1927, during her stay in Wuhan, Soong Ching-ling lived here (commonly cited).',
        source: S.wenshi },
      { id: 's3', topic: '建筑沿革', kw: ['原为', '银行', '沿革', '以前', '什么建筑', '谁建的'], kwEn: ['originally', 'bank', 'history', 'built by'],
        text: '这栋楼早年的确切用途与建成年份：暂无确切资料（流传的说法本库未核实，不写入答案）。',
        textEn: 'The building\'s earlier use and the year it was built: no confirmed material in this archive.',
        source: null },
      { id: 's4', topic: '今天', kw: ['现在', '开放', '参观', '纪念', '做什么用'], kwEn: ['now', 'open', 'visit', 'memorial'],
        text: '旧居现作为纪念场所对外开放，开放时间与预约方式以现场公告为准。',
        textEn: 'The residence is now open as a memorial site; hours and booking follow on-site notices.',
        source: S.museum },
    ],
  },
  {
    id: 'cpc', name: '武汉中共中央机关旧址', nameEn: 'Former Site of the CPC Central Committee in Wuhan', alias: ['中共中央', '中央机关', '机关旧址', 'cpc central'],
    area: '汉口胜利街一带', areaEn: 'along Shengli Street, Hankou',
    era: '1927 年', eraEn: '1927', kind: '近代里弄建筑 · 纪念馆', kindEn: 'modern lane houses, now a memorial',
    summary: '汉口胜利街一带的近代建筑，1927 年中共中央机关曾在武汉办公，旧址今设纪念馆。',
    summaryEn: 'Modern buildings along Shengli Street where the CPC Central Committee worked in Wuhan in 1927; now a memorial.',
    facts: [
      { id: 'c1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '胜利街', '什么地方'], kwEn: ['where', 'located', 'address'],
        text: '武汉中共中央机关旧址在汉口胜利街一带，是近代里弄片区的建筑。',
        textEn: 'The former site of the CPC Central Committee is along Shengli Street in Hankou, in a lane-house block of the modern period.',
        source: S.wenshizhi },
      { id: 'c2', topic: '历史', kw: ['哪一年', '哪年', '什么时候', '1927', '办公', '历史', '什么事'], kwEn: ['when', '1927', 'history', 'worked', 'year'],
        text: '1927 年大革命时期，中共中央机关曾在武汉办公，这处旧址是那段历史的重要见证。',
        textEn: 'In 1927, during the Great Revolution, the CPC Central Committee worked in Wuhan; this site is an important witness to that period.',
        source: S.wenshi },
      { id: 'c3', topic: '今天', kw: ['现在', '纪念馆', '开放', '参观', '做什么用'], kwEn: ['now', 'open', 'visit', 'memorial'],
        text: '旧址现设纪念馆，对公众开放，具体安排以馆方公告为准。',
        textEn: 'The site now houses a memorial open to the public; arrangements follow its notices.',
        source: S.museum },
      { id: 'c4', topic: '门牌与年份', kw: ['门牌', '门牌号', '几号', '始建', '建成年份', '哪一年建'], kwEn: ['number', 'year built', 'built'],
        text: '旧址的确切门牌号与建筑始建年份：暂无确切资料（以文物部门公告为准）。',
        textEn: 'The exact street number and year of construction: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'xin4', name: '汉口新四军军部旧址', nameEn: 'Former Site of the New Fourth Army Headquarters in Hankou', alias: ['新四军', '军部', 'new fourth'],
    area: '汉口胜利街一带', areaEn: 'along Shengli Street, Hankou',
    era: '1937–1938 年', eraEn: '1937-1938', kind: '近代建筑 · 纪念场馆', kindEn: 'modern building, now a memorial',
    summary: '胜利街一带的近代建筑，1937 至 1938 年间新四军军部曾在汉口设立，旧址今为纪念场馆。',
    summaryEn: 'A modern building along Shengli Street where the New Fourth Army headquarters was set up in Hankou in 1937-1938; now a memorial.',
    facts: [
      { id: 'x1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '胜利街', '什么地方'], kwEn: ['where', 'located', 'address'],
        text: '汉口新四军军部旧址在汉口胜利街一带，与近代租界片区的老建筑相邻。',
        textEn: 'The former New Fourth Army headquarters site is along Shengli Street in Hankou, among old buildings of the former concession district.',
        source: S.wenshizhi },
      { id: 'x2', topic: '时间', kw: ['哪一年', '哪年', '什么时候', '1937', '1938', '设立', '成立'], kwEn: ['when', '1937', '1938', 'set up', 'founded'],
        text: '1937 年至 1938 年间，新四军军部曾在汉口设立（通行记载）。',
        textEn: 'Between 1937 and 1938 the New Fourth Army headquarters was set up in Hankou (commonly cited).',
        source: S.wenshi },
      { id: 'x3', topic: '今天', kw: ['现在', '开放', '参观', '纪念', '做什么用'], kwEn: ['now', 'open', 'visit', 'memorial'],
        text: '旧址现为纪念场馆，对外开放安排以馆方公告为准。',
        textEn: 'The site is now a memorial; visiting arrangements follow its notices.',
        source: S.museum },
      { id: 'x4', topic: '门牌', kw: ['门牌', '门牌号', '几号', '建成年份', '哪一年建'], kwEn: ['number', 'year built'],
        text: '军部旧址的确切门牌号与建筑年代：暂无确切资料。',
        textEn: 'The exact street number and construction date: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'jinghan', name: '京汉铁路总工会旧址', nameEn: 'Former Site of the Beijing-Hankou Railway Workers\' Union', alias: ['京汉铁路', '总工会', '二七', '大罢工', 'jinghan'],
    area: '汉口解放大道沿线一带', areaEn: 'along Jiefang Avenue, Hankou',
    era: '1923 年', eraEn: '1923', kind: '近代建筑 · 纪念场馆', kindEn: 'modern building, now a memorial',
    summary: '解放大道沿线的近代建筑；1923 年京汉铁路工人大罢工期间，京汉铁路总工会是重要的组织者。',
    summaryEn: 'A modern building along Jiefang Avenue; the Beijing-Hankou Railway Workers\' Union was a key organiser during the 1923 railway strike.',
    facts: [
      { id: 'k1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '解放大道', '什么地方'], kwEn: ['where', 'located', 'address'],
        text: '京汉铁路总工会旧址在汉口解放大道沿线一带。',
        textEn: 'The former site of the Beijing-Hankou Railway Workers\' Union is along Jiefang Avenue in Hankou.',
        source: S.wenshizhi },
      { id: 'k2', topic: '历史事件', kw: ['哪一年', '哪年', '什么时候', '1923', '罢工', '大罢工', '二七', '什么事', '历史'], kwEn: ['when', '1923', 'strike', 'history'],
        text: '1923 年京汉铁路工人大罢工（又称二七大罢工）期间，京汉铁路总工会是重要的组织者；这处旧址与那段历史直接相关。',
        textEn: 'During the 1923 Beijing-Hankou railway workers\' strike (the February 7th strike), the union was a key organiser; this site is directly tied to that history.',
        source: S.wenshi },
      { id: 'k3', topic: '今天', kw: ['现在', '开放', '参观', '纪念', '做什么用'], kwEn: ['now', 'open', 'visit', 'memorial'],
        text: '旧址现为纪念场馆，对外开放安排以馆方公告为准。',
        textEn: 'The site is now a memorial; visiting arrangements follow its notices.',
        source: S.museum },
      { id: 'k4', topic: '建成年份', kw: ['建成年份', '始建', '哪一年建', '建筑年代', '门牌'], kwEn: ['year built', 'number'],
        text: '旧址建筑的确切建成年份与门牌号：暂无确切资料。',
        textEn: 'The exact year of construction and street number: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'jincheng', name: '金城银行大楼（今武汉美术馆）', nameEn: 'Former Jincheng Bank Building (now Wuhan Art Museum)', alias: ['金城银行', '银行大楼', '武汉美术馆', '美术馆', 'jincheng', 'art museum'],
    area: '汉口中山大道、保华街口一带', areaEn: 'Zhongshan Avenue near Baohua Street, Hankou',
    era: '1931 年建成', eraEn: 'completed 1931', kind: '近代银行建筑', kindEn: 'modern bank building',
    summary: '中山大道上的近代银行建筑，1931 年建成，现为武汉美术馆使用。',
    summaryEn: 'A modern bank building on Zhongshan Avenue, completed in 1931 and now used by the Wuhan Art Museum.',
    facts: [
      { id: 'n1', topic: '位置与现在', kw: ['在哪', '哪里', '地址', '位置', '中山大道', '美术馆', '现在', '做什么用', '什么地方'], kwEn: ['where', 'located', 'address', 'art museum', 'now', 'used'],
        text: '金城银行大楼在汉口中山大道、保华街口一带，现为武汉美术馆使用，对外开放参观。',
        textEn: 'The former Jincheng Bank Building stands on Zhongshan Avenue near Baohua Street in Hankou and is now used by the Wuhan Art Museum, open to visitors.',
        source: S.wenshizhi },
      { id: 'n2', topic: '年代', kw: ['哪一年', '哪年', '什么时候', '1931', '建成', '年代'], kwEn: ['when', '1931', 'built', 'completed', 'year'],
        text: '金城银行大楼于 1931 年建成（通行记载），是近代汉口银行建筑的典型代表之一。',
        textEn: 'The Jincheng Bank Building was completed in 1931 (commonly cited) and is a representative modern bank building in Hankou.',
        source: S.wenshi },
      { id: 'n3', topic: '建筑特点', kw: ['特点', '风格', '建筑', '什么样子', '立面'], kwEn: ['style', 'feature', 'architecture', 'facade'],
        text: '建筑立面厚重，入口与转角处理讲究，体现近代银行建筑强调稳重与信誉的取向。',
        textEn: 'Its heavy facade and carefully handled entrance and corner reflect the gravity and trustworthiness that modern bank buildings sought to project.',
        source: S.jianganzhi },
      { id: 'n4', topic: '设计者', kw: ['设计', '设计师', '谁设计', '设计者'], kwEn: ['architect', 'designer', 'designed', 'who designed'],
        text: '金城银行大楼的设计师：暂无确切资料。',
        textEn: 'The architect of the Jincheng Bank Building: no confirmed material in this archive.',
        source: null },
    ],
  },
  {
    id: 'usconsul', name: '汉口美国领事馆旧址', nameEn: 'Former Site of the US Consulate in Hankou', alias: ['美国领事馆', '领事馆', 'us consulate', 'consulate'],
    area: '汉口沿江大道一带', areaEn: 'along Yanjiang Avenue, Hankou',
    era: '待核', eraEn: 'to be confirmed', kind: '近代西式建筑', kindEn: 'modern Western-style building',
    summary: '沿江大道一带的近代西式建筑，是近代美国在汉口设领事馆这段历史的建筑见证。',
    summaryEn: 'A modern Western-style building along Yanjiang Avenue, a surviving witness to the period when the United States kept a consulate in Hankou.',
    facts: [
      { id: 'u1', topic: '位置', kw: ['在哪', '哪里', '地址', '位置', '沿江大道', '什么地方'], kwEn: ['where', 'located', 'address'],
        text: '汉口美国领事馆旧址在汉口沿江大道一带，属近代汉口租界片区的西式建筑。',
        textEn: 'The former US Consulate site is along Yanjiang Avenue in Hankou, a Western-style building of the former concession district.',
        source: S.wenshizhi },
      { id: 'u2', topic: '历史', kw: ['历史', '美国', '领事', '什么事', '什么时候'], kwEn: ['history', 'american', 'consulate', 'when'],
        text: '近代美国曾在汉口设立领事馆（通行记载），这处旧址是那段历史的建筑见证；领事馆设立与撤销的具体年份以原文为准。',
        textEn: 'The United States kept a consulate in Hankou in the modern period (commonly cited); this building is a witness to that history, and exact years follow the original source.',
        source: S.wenshi },
      { id: 'u3', topic: '年份', kw: ['哪一年', '设立', '年份', '依据', '条约'], kwEn: ['year', 'established', 'treaty'],
        text: '美国在汉口设立领事馆的确切年份与依据：暂无确切资料。',
        textEn: 'The exact year and basis for the establishment of the US consulate in Hankou: no confirmed material in this archive.',
        source: null },
      { id: 'u4', topic: '现状', kw: ['现用途', '现状', '现在', '开放', '建筑年代', '什么单位'], kwEn: ['now', 'current use', 'open', 'built'],
        text: '这处旧址的建筑年代与现状用途：暂无确切资料（以文物部门公告为准）。',
        textEn: 'The construction date and current use of the site: no confirmed material in this archive.',
        source: null },
    ],
  },
];

// 自测 20 题（每题有唯一的期待条目，答对 = 返回的条目里含该 fact.id）
// 本库明确不收的「细节类」问法：命中即按「暂无确切资料」回应，不拿相近条目凑答案
export const OFFTOPIC = ['捐', '捐赠', '谁送', '谁出资', '造价', '花了多少钱', '多少钱', '多长', '多宽', '多高', '几人', '多少人', '门票', '电话', '预约', '电梯', '装没装', '几路车', '停车', 'donated', 'donor', 'elevator', 'lift', 'how long', 'how tall', 'how much', 'how many people', 'ticket', 'phone', 'parking'];

export const QUIZ = [
  { id: 'z01', q: '巴公房子在哪？', qEn: 'Where is Bagong House?', b: 'bagong', f: 'b1' },
  { id: 'z02', q: '巴公房子是哪一年建的？', qEn: 'When was Bagong House built?', b: 'bagong', f: 'b2' },
  { id: 'z03', q: '巴公房子是什么风格、几层？', qEn: 'What style is Bagong House and how many floors?', b: 'bagong', f: 'b3' },
  { id: 'z04', q: '江汉关大楼哪一年落成？', qEn: 'When was Jianghan Customs House completed?', b: 'jianghanguan', f: 'j2' },
  { id: 'z05', q: '江汉关大楼的钟楼有什么特点？', qEn: 'What is special about the clock tower of Jianghan Customs House?', b: 'jianghanguan', f: 'j3' },
  { id: 'z06', q: '江汉关大楼现在是什么博物馆？', qEn: 'What museum is Jianghan Customs House now?', b: 'jianghanguan', f: 'j5' },
  { id: 'z07', q: '八七会议会址的地址是哪里？', qEn: 'What is the address of the August 7th Meeting site?', b: 'baqi', f: 'q1' },
  { id: 'z08', q: '八七会议是什么时候召开的？', qEn: 'When was the August 7th Meeting held?', b: 'baqi', f: 'q2' },
  { id: 'z09', q: '南洋大楼是哪个旧址？', qEn: 'Which former site is the Nanyang Building?', b: 'whgz', f: 'w1' },
  { id: 'z10', q: '1927 年武汉国民政府在南洋大楼做什么？', qEn: 'What did the Wuhan Nationalist Government do in the Nanyang Building in 1927?', b: 'whgz', f: 'w2' },
  { id: 'z11', q: '宋庆龄汉口旧居在哪条路？', qEn: 'On which road is Soong Ching-ling\'s former residence?', b: 'song', f: 's1' },
  { id: 'z12', q: '宋庆龄什么时候在汉口旧居住过？', qEn: 'When did Soong Ching-ling live at the Hankou residence?', b: 'song', f: 's2' },
  { id: 'z13', q: '武汉中共中央机关旧址在哪里？', qEn: 'Where is the former site of the CPC Central Committee in Wuhan?', b: 'cpc', f: 'c1' },
  { id: 'z14', q: '武汉中共中央机关旧址是哪一年的历史？', qEn: 'Which year does the CPC Central Committee site in Wuhan relate to?', b: 'cpc', f: 'c2' },
  { id: 'z15', q: '汉口新四军军部旧址在哪？', qEn: 'Where is the former New Fourth Army headquarters site?', b: 'xin4', f: 'x1' },
  { id: 'z16', q: '新四军军部什么时候在汉口设立？', qEn: 'When was the New Fourth Army headquarters set up in Hankou?', b: 'xin4', f: 'x2' },
  { id: 'z17', q: '京汉铁路总工会和哪次大罢工有关？', qEn: 'Which strike is the Beijing-Hankou Railway Workers\' Union related to?', b: 'jinghan', f: 'k2' },
  { id: 'z18', q: '京汉铁路总工会旧址在哪里？', qEn: 'Where is the former site of the Beijing-Hankou Railway Workers\' Union?', b: 'jinghan', f: 'k1' },
  { id: 'z19', q: '金城银行大楼现在是什么单位在用？', qEn: 'Which institution uses the former Jincheng Bank Building now?', b: 'jincheng', f: 'n1' },
  { id: 'z20', q: '金城银行大楼哪一年建成？', qEn: 'When was the Jincheng Bank Building completed?', b: 'jincheng', f: 'n2' },
];

// 3 道「资料里没有」的题（不参与 20 题计分，单独演示老实回答）
export const OFFBOOK = [
  { id: 'o1', q: '巴公房子装没装电梯？', qEn: 'Does Bagong House have an elevator?' },
  { id: 'o2', q: '黎黄陂路有多长？', qEn: 'How long is Lihuangpi Road?' },
  { id: 'o3', q: '江汉关的钟是谁捐的？', qEn: 'Who donated the Jianghan Customs clock?' },
];

/* ============================== 引擎 ============================== */

const PUNCT = /[\s\u3000，。、；：？！“”‘’（）()《》〈〉【】\[\]{}"'·—\-_/\\,.;:?!~`@#$%^&*+=|<>]/g;
export function norm(s) { return String(s ?? '').toLowerCase().replace(PUNCT, ''); }
const hasCJK = (s) => /[\u4e00-\u9fff]/.test(String(s ?? ''));
/** 英文按整词切分：避免 'use' 命中 'house' 这类子串误配 */
function wordStr(s) { return ' ' + String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; }
function kwScore(nq, enStr, k) {
  if (hasCJK(k)) { const kk = norm(k); if (!kk || !nq.includes(kk)) return 0; return kk.length === 1 ? 0.5 : kk.length; }
  const kk = wordStr(k).trim();
  return kk && enStr.includes(' ' + kk + ' ') ? Math.max(1, kk.replace(/ /g, '').length) : 0;
}
const EN_STOP = new Set(['the', 'of', 'and', 'for', 'in', 'at', 'on', 'to', 'site', 'former', 'building', 'meeting']);
/** 英文建筑名整句对不上时，按实词覆盖率兜底（≥2 个实词且覆盖 ≥0.6） */
function enNameHit(b, enStr) {
  const ws = String(b.nameEn).toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !EN_STOP.has(w));
  if (ws.length < 2) return false;
  const got = ws.filter((w) => enStr.includes(' ' + w + ' ')).length;
  return got >= 2 && got / ws.length >= 0.6;
}

/** 出处指纹：同一份文献合并展示 */
export function sourceKey(s) { return s ? `${s.title}|${s.publisher}|${s.kind}` : ''; }

export function allFacts() {
  const out = [];
  for (const b of BUILDINGS) for (const f of b.facts) out.push({ b, f });
  return out;
}

/** 出处清单：按出处归并，列出引用了哪些条目 */
export function sourceList() {
  const map = new Map();
  for (const b of BUILDINGS) for (const f of b.facts) {
    if (!f.source) continue;
    const k = sourceKey(f.source);
    if (!map.has(k)) map.set(k, { key: k, ...f.source, refs: [] });
    map.get(k).refs.push({ b: b.id, bName: b.name, f: f.id, topic: f.topic });
  }
  return [...map.values()];
}

export function buildingsView() {
  return BUILDINGS.map((b) => ({ id: b.id, name: b.name, nameEn: b.nameEn, area: b.area, areaEn: b.areaEn, era: b.era, eraEn: b.eraEn, kind: b.kind, kindEn: b.kindEn, summary: b.summary, summaryEn: b.summaryEn, factCount: b.facts.length, sourced: b.facts.filter((f) => f.source).length, gaps: b.facts.filter((f) => !f.source).map((f) => f.topic),
    facts: b.facts.map((f) => ({ id: f.id, topic: f.topic, text: f.text, textEn: f.textEn, sourced: !!f.source, missing: !f.source, source: f.source ? { title: f.source.title, publisher: f.source.publisher, kind: f.source.kind, note: f.source.note } : null, gapNote: f.source ? '' : '暂无确切资料' })) }));
}

/** 提问 → 命中条目（只返回带出处、或明确写「暂无确切资料」的条目） */
export function ask(q, lang = 'zh') {
  const raw = String(q ?? '').trim();
  const L = lang === 'en' ? 'en' : 'zh';
  const base = { q: raw, lang: L, at: new Date().toISOString() };
  if (!raw) return { ...base, ok: true, found: false, empty: true, refused: true, refuse: L === 'zh' ? REFUSE_ZH : REFUSE_EN, text: L === 'zh' ? '先写一个问题，比如「巴公房子在哪」「江汉关哪年落成」。' : 'Type a question first, e.g. "Where is Bagong House?"', items: [], sources: [], suggested: suggest('', 3) };
  if (raw.length > 120) return { ...base, ok: false, status: 400, error: L === 'zh' ? '问题最多 120 个字。' : 'Question is limited to 120 characters.' };
  const nq = norm(raw);
  const enStr = wordStr(raw);
  const has = (arr) => (arr || []).some((k) => kwScore(nq, enStr, k) > 0);

  // 0) 问的是本库明确不收的细节（捐赠、造价、尺寸、门票…）→ 直接老实说暂无确切资料
  if (OFFTOPIC.some((k) => kwScore(nq, enStr, k) > 0)) {
    return { ...base, ok: true, found: false, refused: true, refuse: L === 'zh' ? REFUSE_ZH : REFUSE_EN, text: L === 'zh' ? REFUSE_TEXT_ZH : REFUSE_TEXT_EN, items: [], sources: [], suggested: suggest(raw, 3), reason: 'off_topic_detail' };
  }

  // 1) 命中的建筑（名字 / 别名 / 英文名）
  const hits = BUILDINGS.filter((b) => has([b.name, b.nameEn, ...(b.alias || [])]) || enNameHit(b, enStr));

  // 2) 打分：关键词命中长度求和（长词更可信）；英文按整词匹配
  const scored = [];
  const poolB = hits.length ? hits : BUILDINGS;
  for (const b of poolB) for (const f of b.facts) {
    const kws = L === 'en' ? [...(f.kwEn || []), ...f.kw] : f.kw;
    let sc = 0, hit = 0;
    for (const k of kws) { const v = kwScore(nq, enStr, k); if (v > 0) { sc += v; hit++; } }
    if (hit) scored.push({ b, f, sc, hit });
  }
  scored.sort((x, y) => y.sc - x.sc || y.hit - x.hit);

  const picked = [];
  if (scored.length) {
    const top = scored[0];
    const min = hits.length ? 1 : Math.max(2, top.sc * 0.6);
    if (top.sc >= min) {
      // 同一条目的都收；同一栋最多 3 条
      const byB = new Map();
      for (const s of scored) {
        if (s.sc < min) continue;
        if (!byB.has(s.b.id)) byB.set(s.b.id, []);
        const arr = byB.get(s.b.id);
        if (arr.length < 3 && !arr.includes(s.f)) arr.push(s.f);
      }
      for (const [bid, fs] of byB) picked.push({ b: BUILDINGS.find((x) => x.id === bid), facts: fs });
    }
  }
  // 光问建筑名（把名字去掉后没剩几个字）→ 给第一条（位置）作概述；否则视作没问到点子上，拒答
  if (!picked.length && hits.length) {
    const bare = hits.some((x) => {
      let t = nq;
      for (const nm of [x.name, x.nameEn, ...(x.alias || [])]) { const nn = norm(nm); if (nn) t = t.split(nn).join(''); }
      return t.length <= 1;
    });
    if (bare) for (const b of hits) picked.push({ b, facts: [b.facts[0]] });
  }

  if (!picked.length) {
    return { ...base, ok: true, found: false, refused: true, refuse: L === 'zh' ? REFUSE_ZH : REFUSE_EN, text: L === 'zh' ? REFUSE_TEXT_ZH : REFUSE_TEXT_EN, items: [], sources: [], suggested: suggest(raw, 3), reason: 'no_match' };
  }

  const items = picked.map(({ b, facts }) => ({
    building: b.id, name: L === 'zh' ? b.name : b.nameEn,
    facts: facts.map((f) => ({
      id: f.id, topic: f.topic,
      text: L === 'zh' ? f.text : f.textEn,
      sourced: !!f.source, missing: !f.source,
      source: f.source ? { title: f.source.title, publisher: f.source.publisher, kind: f.source.kind, note: f.source.note } : null,
      missingNote: f.source ? '' : (L === 'zh' ? '本库未收到可靠记载，不作推测。' : 'No confirmed material in this archive; nothing is inferred.'),
    })),
  }));
  // 主答：得分最高那条若有出处就用它；若最高的恰是「暂无确切资料」条目，就老实说暂无
  // —— 此时把旁边顺带命中的有出处条目摘掉，只留缺口条目，避免拿相近条目凑答案
  const lead0 = items[0].facts[0];
  if (!lead0.sourced) {
    for (const it of items) it.facts = it.facts.filter((f) => f.missing);
    for (let i = items.length - 1; i >= 0; i--) if (!items[i].facts.length) items.splice(i, 1);
  }
  const srcMap = new Map();
  for (const it of items) for (const f of it.facts) if (f.source) srcMap.set(sourceKey(f.source), { ...f.source });
  const sources = [...srcMap.values()].map((s) => ({ title: s.title, publisher: s.publisher, kind: s.kind, note: s.note }));
  const hasMissing = items.some((it) => it.facts.some((f) => f.missing));
  const lead = items[0].facts[0];
  const text = lead.sourced ? lead.text : (L === 'zh' ? '暂无确切资料：' + lead.text : 'No confirmed material: ' + lead.text);
  return { ...base, ok: true, found: true, refused: !lead.sourced, partial: !lead.sourced, hasMissing, text, items, sources, suggested: [] };
}

export function suggest(q, n) {
  const nq = norm(q);
  const rest = BUILDINGS.filter((b) => !nq || !nq.includes(norm(b.name)));
  const pick = (rest.length ? rest : BUILDINGS).slice(0, n);
  return pick.map((b) => ({ id: b.id, name: b.name, nameEn: b.nameEn, era: b.era, area: b.area }));
}

/** 校验史实库：每条必须有出处（source 为 null 的必须是「暂无确切资料」条目） */
export function auditRows(rows) {
  const errs = [];
  const ids = new Set();
  for (const b of rows || []) {
    if (!b.name || !b.summary || !b.summaryEn) errs.push(b.id + ' 缺名称或概述');
    if (!b.facts.length) errs.push(b.id + ' 没有条目');
    for (const f of b.facts) {
      if (ids.has(b.id + ':' + f.id)) errs.push('条目编号重复 ' + f.id);
      ids.add(b.id + ':' + f.id);
      if (!f.topic || !f.text || !f.textEn) errs.push(f.id + ' 字段不全');
      // 没出处的条目必须明说「暂无确切资料」
      if (!f.source && !/暂无确切资料|no confirmed material/i.test(f.text + ' ' + f.textEn)) errs.push(f.id + ' 没出处却没写「暂无确切资料」');
      // 有出处的条目必须真的带出处三字段
      if (f.source && (!f.source.title || !f.source.publisher || !f.source.kind)) errs.push(f.id + ' 出处字段不全');
      if (f.source && !['文献', '公告', '政府公开资料'].includes(f.source.kind)) errs.push(f.id + ' 出处类型不在三类里');
    }
  }
  return { ok: errs.length === 0, errs };
}
/** 校验整套史料库（10 栋全量） */
export function auditArchive() { return auditRows(BUILDINGS); }

/** 自测：20 题逐题过引擎，答对 = 命中条目里含期待 fact.id 且有出处 */
export function runQuiz() {
  const rows = QUIZ.map((z) => {
    const r = ask(z.q, 'zh');
    const got = r.found && r.items.some((it) => it.building === z.b && it.facts.some((f) => f.id === z.f));
    const en = ask(z.qEn, 'en');
    const gotEn = en.found && en.items.some((it) => it.building === z.b && it.facts.some((f) => f.id === z.f));
    return { id: z.id, q: z.q, qEn: z.qEn, want: z.b + ':' + z.f, ok: got, okEn: gotEn, got: r.found ? r.items.map((it) => it.building + ':' + it.facts.map((f) => f.id).join('+')).join(' ') : 'refused' };
  });
  const score = rows.filter((r) => r.ok).length;
  const scoreEn = rows.filter((r) => r.okEn).length;
  return { total: QUIZ.length, score, scoreEn, passed: score >= 17 && scoreEn >= 17, rows, at: new Date().toISOString() };
}

/** 拒答题演示：三题都必须 refused 且出现「暂无确切资料」 */
export function runOffbook() {
  return OFFBOOK.map((o) => {
    const r = ask(o.q, 'zh');
    const e = ask(o.qEn, 'en');
    return { id: o.id, q: o.q, refused: !!r.refused, hasPhrase: r.text.includes(REFUSE_ZH), refusedEn: !!e.refused, hasPhraseEn: /no confirmed material/i.test(e.text) };
  });
}

export function seed() {
  return { v: 1, seed: 20261223, asks: [], quizLog: [], createdAt: new Date().toISOString() };
}