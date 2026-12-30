/**
 * Arcaea 数据生成器预设表（依据 Arcaea 中文维基技术文档与 ArcGen 3.3.0 校对）
 */

export interface SelectOption<T extends string | number = string> {
    value: T;
    label: string;
}

export const DIFFICULTIES: { ratingClass: number; name: string; short: string; required: boolean }[] = [
    { ratingClass: 0, name: 'Past', short: 'PST', required: true },
    { ratingClass: 1, name: 'Present', short: 'PRS', required: true },
    { ratingClass: 2, name: 'Future', short: 'FTR', required: true },
    { ratingClass: 3, name: 'Beyond / Inscribed', short: 'BYD', required: false },
    { ratingClass: 4, name: 'Eternal', short: 'ETR', required: false },
];

export const UNLOCK_GRADES: SelectOption<number>[] = [
    { value: 0, label: '0 不限（通关即可）' },
    { value: 1, label: '1 C 及以上' },
    { value: 2, label: '2 B 及以上' },
    { value: 3, label: '3 A 及以上' },
    { value: 4, label: '4 AA 及以上' },
    { value: 5, label: '5 EX 及以上' },
    { value: 6, label: '6 EX+' },
];

export const UNLOCK_GRADE_NAMES: Record<number, string> = {
    0: '通关',
    1: 'C',
    2: 'B',
    3: 'A',
    4: 'AA',
    5: 'EX',
    6: 'EX+',
};

/** 依据 7310c.so 反编译与 Arcaea 中文维基校对：仅 lamp = 2 (Full Recall) 在游戏内有效 */
export const UNLOCK_LAMPS: SelectOption<number>[] = [
    { value: 2, label: '2 Full Recall' },
];

export const UNLOCK_LAMP_NAMES: Record<number, string> = {
    2: 'Full Recall',
};

export const UNLOCK_CONDITION_TYPES: SelectOption<number>[] = [
    { value: 0, label: 'type 0 残片' },
    { value: 1, label: 'type 1 谱面通关评级' },
    { value: 2, label: 'type 2 游玩谱面' },
    { value: 3, label: 'type 3 多次达到谱面评级' },
    { value: 4, label: 'type 4 完成任意条件' },
    { value: 5, label: 'type 5 个人游玩潜力值' },
    { value: 6, label: 'type 6 特定等级谱面通关数量' },
    { value: 7, label: 'type 7 解锁指定谱面' },
    { value: 8, label: 'type 8 特定通关类型通关谱面' },
    { value: 9, label: 'type 9 特定评级通关难度' },
    { value: 10, label: 'type 10 阅读对应故事' },
    { value: 80, label: 'type 80 隐式游玩谱面' },
    { value: 101, label: 'type 101 特殊进度' },
    { value: 102, label: 'type 102 特殊挑战' },
    { value: 103, label: 'type 103 选择搭档' },
    { value: 104, label: 'type 104 Final Verdict 剧情' },
    { value: 105, label: 'type 105 搭档技能形态' },
    { value: 106, label: 'type 106 可游玩绑定谱面' },
    { value: 107, label: 'type 107 Magnolia 解谜' },
    { value: 108, label: 'type 108 Arghena 阅读故事' },
    { value: 109, label: 'type 109 Arghena 解谜' },
    { value: 110, label: 'type 110 Arghena 连续挑战' },
    { value: 111, label: 'type 111 ALTER EGO 阅读故事' },
    { value: 112, label: 'type 112 ALTER EGO 解谜挑战' },
    { value: 113, label: 'type 113 主线曲目通关数量' },
    { value: 114, label: 'type 114 Divine Oblivion 节点通关' },
    { value: 115, label: 'type 115 Divine Oblivion 前置故事' },
];

export const MAP_CHAPTERS_NORMAL: SelectOption<number>[] = [
    { value: 0, label: '0 Event（活动章）' },
    { value: 1, label: '1 Lost World' },
    { value: 2, label: '2 Outer Reaches' },
    { value: 3, label: '3 Spire of Convergence' },
    { value: 4, label: '4 Dormant Echoes' },
    { value: 5, label: '5 Boundless Divide' },
    { value: 6, label: '6 Forgotten Construct' },
    { value: 7, label: '7 Horizon of Anamnesis' },
    { value: 8, label: '8 Evanescent Domain' },
    { value: 9, label: '9 Spire of the Gods' },
    { value: 10, label: '10 Endless Gallery' },
];

export const MAP_CHAPTERS_BEYOND: SelectOption<number>[] = [
    { value: 1001, label: '1001 Beyond Chapter' },
];

export const MAP_CHAPTERS_BREACHED: SelectOption<number>[] = [
    { value: 2001, label: '2001 Breached Lost World' },
    { value: 2002, label: '2002 Breached Outer Reaches' },
    { value: 2003, label: '2003 Breached Spire of Convergence' },
];

export const MAP_CORES: SelectOption<string>[] = [
    { value: 'core_generic', label: 'core_generic Ether Drop' },
    { value: 'core_hollow', label: 'core_hollow Hollow Core' },
    { value: 'core_desolate', label: 'core_desolate Desolate Core' },
    { value: 'core_chunithm', label: 'core_chunithm CHUNITHM Core' },
    { value: 'core_crimson', label: 'core_crimson Crimson Core' },
    { value: 'core_ambivalent', label: 'core_ambivalent Ambivalent Core' },
    { value: 'core_scarlet', label: 'core_scarlet Scarlet Core' },
    { value: 'core_groove', label: 'core_groove Groove Core' },
    { value: 'core_binary', label: 'core_binary Binary Core' },
    { value: 'core_colorful', label: 'core_colorful Colorful Core' },
    { value: 'core_umbral', label: 'core_umbral Umbral Core' },
    { value: 'core_wacca', label: 'core_wacca WACCA Core' },
    { value: 'core_sunset', label: 'core_sunset Sunset Core' },
    { value: 'core_tanoc', label: 'core_tanoc TANO*C Core' },
    { value: 'core_serene', label: 'core_serene Serene Core' },
    { value: 'core_maimai', label: 'core_maimai maimai Core' },
    { value: 'core_alluring', label: 'core_alluring Alluring Core' },
    { value: 'core_maya_invisible', label: 'core_maya_invisible Maya' },
    { value: 'core_course_skip_purchase', label: 'core_course_skip_purchase Warped Shard' },
];

export const MAP_ITEM_TYPES: SelectOption<string>[] = [
    { value: 'fragment', label: 'fragment 残片' },
    { value: 'memory', label: 'memory 源点' },
    { value: 'core', label: 'core 核心' },
    { value: 'character', label: 'character 搭档' },
    { value: 'world_song', label: 'world_song 世界模式曲目' },
    { value: 'world_unlock', label: 'world_unlock 世界模式解锁' },
    { value: 'chart_unlock', label: 'chart_unlock 谱面解锁' },
];

export const MAP_STEP_TYPES: SelectOption<string>[] = [
    { value: 'plusstamina', label: 'plusstamina 体力回复格' },
    { value: 'speedlimit', label: 'speedlimit 限速格' },
    { value: 'randomsong', label: 'randomsong 随机曲目格' },
    { value: 'wall_nell', label: 'wall_nell Nell 墙' },
    { value: 'wall_impossible', label: 'wall_impossible 不可逾越之墙' },
    { value: 'special_lament_rain', label: 'special_lament_rain Lament Rain 特殊格' },
];

export const MAP_RESTRICT_TYPES: SelectOption<string>[] = [
    { value: '', label: '无限制' },
    { value: 'song_id', label: 'song_id 限制曲目' },
    { value: 'pack_id', label: 'pack_id 限制曲包' },
];

export const MAP_REQUIRE_TYPES: SelectOption<string>[] = [
    { value: 'pack', label: 'pack 拥有曲包' },
    { value: 'single', label: 'single 拥有单曲' },
    { value: 'chapter_maps', label: 'chapter_maps 完成章节地图' },
    { value: 'character', label: 'character 拥有搭档' },
    { value: 'chart_unlock', label: 'chart_unlock 解锁指定谱面' },
];

export interface BreachedLawOption {
    key: string;
    title: string;
    desc: string;
}

export const BREACHED_LAWS: BreachedLawOption[] = [
    { key: '', title: '无（不输出）', desc: '不设置法则' },
    { key: 'over100_step50', title: 'PROG = OVER + STEP/2', desc: 'Now, your steps matter again: half of them.' },
    { key: 'frag50', title: 'PROG ×= FRAG', desc: 'Your want of fragments: make that matter as well.' },
    { key: 'lowlevel', title: 'PROG x= max(1.0, 2.0 - 0.1 x LEVEL)', desc: 'Simple: let the weaker and younger be swifter.' },
    { key: 'antiheroism', title: 'PROG = OVER - ||OVER-FRAG|-|OVER-STEP||', desc: 'Be absolute: what you have relied on until now will be ruined.' },
    { key: 'non_balance_damage400', title: 'Recollection loss 4x if not using BALANCE Partner', desc: 'When lost: woe to the unequal.' },
    { key: 'non_support_damage400', title: 'Recollection loss 4x if not using SUPPORT Partner', desc: 'When lost: woe to the unhelpful.' },
    { key: 'damage_over40', title: 'Recollection loss greatly increased based on OVER', desc: 'When lost: woe to the strong.' },
    { key: 'bonus_contest2020_light', title: 'For Light, one Contest△', desc: 'Remember a weaker girl, and stay to certain time.' },
    { key: 'bonus_contest2020_conflict', title: 'For Conflict, one Contest△', desc: 'Remember a better girl, and stay to certain time.' },
    { key: 'bonus_single_etrbyd', title: 'Archive△ || Eternal, Beyond△', desc: 'Remember what you have gained through memories, or choose a 4th option.' },
    { key: 'bonus_bg_prelude_conflict', title: 'One background△', desc: 'Remember what is, plainly, before your eyes. Stay to it' },
    { key: 'fixed_bpm_low', title: '▽BPM△', desc: 'Remember an old adage. Do not rush.' },
    { key: 'fixed_bpm_high', title: '△BPM△', desc: 'Forget an old adage. Hurry along.' },
    { key: 'bonus_damage_rating', title: '△Difficulty△', desc: 'Be tougher and progress. Remember your old fate.' },
];

/** 搭档 ID 对应名称表（依据 7310c.so 与 zh-Hans.mo 整理） */
export const PARTNER_NAMES: Record<number, { en: string; zh: string }> = {
    0: { en: 'Hikari', zh: '光' },
    1: { en: 'Tairitsu', zh: '对立' },
    2: { en: 'Kou', zh: '红' },
    3: { en: 'Sapphire', zh: '萨菲亚' },
    4: { en: 'Lethe', zh: '忘却' },
    5: { en: 'Hikari & Tairitsu (Reunion)', zh: '光 & 对立 (Reunion)' },
    6: { en: 'Tairitsu (Axium)', zh: '对立 (Axium)' },
    7: { en: 'Tairitsu (Grievous Lady)', zh: '对立 (Grievous Lady)' },
    8: { en: 'Stella', zh: '星' },
    9: { en: 'Hikari & Fisica', zh: '光 & 菲希卡' },
    10: { en: 'Ilith', zh: '依莉丝' },
    11: { en: 'Eto', zh: '爱托' },
    12: { en: 'Luna', zh: '露娜' },
    13: { en: 'Shirabe', zh: '调' },
    14: { en: 'Hikari (Zero)', zh: '光 (Zero)' },
    15: { en: 'Hikari (Fracture)', zh: '光 (Fracture)' },
    16: { en: 'Hikari (Summer)', zh: '光 (夏日)' },
    17: { en: 'Tairitsu (Summer)', zh: '对立 (夏日)' },
    18: { en: 'Tairitsu & Trin', zh: '对立 & 托凛' },
    19: { en: 'Ayu', zh: '彩梦' },
    20: { en: 'Eto & Luna (Winter)', zh: '爱托 & 露娜 (冬日)' },
    21: { en: 'Yume', zh: '柚梅' },
    22: { en: 'Hikari & Seine', zh: '光 & 赛依娜' },
    23: { en: 'Saya', zh: '咲弥' },
    24: { en: 'Tairitsu & Chuni Penguin (Grievous Lady)', zh: '对立 & 中二企鹅 (Grievous Lady)' },
    25: { en: 'Chuni Penguin', zh: '中二企鹅' },
    26: { en: 'Haruna', zh: '榛名' },
    27: { en: 'Nono', zh: '诺诺' },
    28: { en: 'Pandora Nemesis (MTA-XXX)', zh: '潘多拉涅墨西斯 (MTA-XXX)' },
    29: { en: 'Regulus (MDA-21)', zh: '轩辕十四 (MDA-21)' },
    30: { en: 'Kanae', zh: '群愿' },
    31: { en: 'Hikari (Fantasia)', zh: '光 (Fantasia)' },
    32: { en: 'Tairitsu (Sonata)', zh: '对立 (Sonata)' },
    33: { en: 'Sia', zh: '兮娅' },
    34: { en: 'DORO*C', zh: 'DORO*C' },
    35: { en: 'Tairitsu (Tempest)', zh: '对立 (Tempest)' },
    36: { en: 'Brillante (E/S Primera)', zh: '布丽兰特 (E/S Primera)' },
    37: { en: 'Ilith (Summer)', zh: '依莉丝 (夏日)' },
    38: { en: 'Saya (Etude)', zh: '咲弥 (Etude)' },
    39: { en: 'Alice & Tenniel', zh: '爱丽丝 & 坦尼尔' },
    40: { en: 'Luna & Mia', zh: '露娜 & 美亚' },
    41: { en: 'Areus', zh: '阿莱乌斯' },
    42: { en: 'Seele', zh: '希尔' },
    43: { en: 'Isabelle', zh: '伊莎贝尔' },
    44: { en: 'Mir', zh: '迷尔' },
    45: { en: 'Lagrange', zh: '拉格兰' },
    46: { en: 'Linka', zh: '凛可' },
    47: { en: 'Nami', zh: '奈美' },
    48: { en: 'Saya & Elizabeth', zh: '咲弥 & 伊莉莎白' },
    49: { en: 'Lily', zh: '莉莉' },
    50: { en: 'Kanae (Midsummer)', zh: '群愿 (盛夏)' },
    51: { en: 'Alice & Tenniel (Minuet)', zh: '爱丽丝 & 坦尼尔 (Minuet)' },
    52: { en: 'Tairitsu (Elegy)', zh: '对立 (Elegy)' },
    53: { en: 'Marija', zh: '玛莉嘉' },
    54: { en: 'Vita (Recall)', zh: '维塔 (Recall)' },
    55: { en: 'Hikari (Fatalis)', zh: '光 (Fatalis)' },
    56: { en: 'Saki', zh: '咲姬' },
    57: { en: 'Setsuna', zh: '刹那' },
    58: { en: 'Amane', zh: '天音' },
    59: { en: 'Kou (Winter)', zh: '红 (冬日)' },
    60: { en: 'Lagrange (Aria)', zh: '拉格兰 (Aria)' },
    61: { en: 'Lethe (Apophenia)', zh: '忘却 (Apophenia)' },
    62: { en: 'Shama (UNiVERSE)', zh: '夏玛 (大～宇～宙)' },
    63: { en: 'Milk (UNiVERSE)', zh: '咪璐库 (大～宇～宙)' },
    64: { en: 'Shikoku', zh: '紫黑' },
    65: { en: 'Mika Yurisaki', zh: '百合咲美香' },
    66: { en: 'Mithra Tercera (Peacemaker)', zh: '密特拉·泰尔塞拉 (和平缔造者)' },
    67: { en: 'Toa Kozukata', zh: '不来方永爱' },
    68: { en: 'Nami (Twilight)', zh: '奈美 (暮光)' },
    69: { en: 'Ilith & Ivy', zh: 'Ilith & Ivy' },
    70: { en: 'Hikari & Vanessa', zh: 'Hikari & Vanessa' },
    71: { en: 'Maya (Eclipse)', zh: '摩耶 (Eclipse)' },
    72: { en: 'Insight (Ascendant - 8th Seeker)', zh: '洞烛 (至高：第八探索者)' },
    73: { en: 'Luin', zh: '露恩' },
    74: { en: 'Vita (Cadenza)', zh: '维塔 (Cadenza)' },
    75: { en: 'Ai-chan', zh: 'Ai酱' },
    76: { en: 'Luna & Ilot', zh: '露娜 & 伊洛' },
    77: { en: 'Eto & Hoppe', zh: '爱托 & 荷珀' },
    78: { en: 'Forlorn (Ascendant - 6th Seeker)', zh: '哀寂 (至高：第六探索者)' },
    79: { en: 'Chinatsu', zh: '千夏' },
    80: { en: 'Tsumugi', zh: '纺' },
    81: { en: 'Nai', zh: '奈伊' },
    82: { en: 'Selene Sheryl (MIR-203)', zh: '赛润妮·雪儿 (MIR-203)' },
    83: { en: 'Salt', zh: '莎露朵' },
    84: { en: 'Acid', zh: '埃希德' },
    85: { en: 'Hikari & Selene Sheryl (Fracture & MIR-203)', zh: '光 & 赛润妮·雪儿 (Fracture & MIR-203)' },
    86: { en: 'Hikari & El Clear', zh: '光 & 克莱尔' },
    87: { en: 'Tairitsu & El Fail', zh: '对立 & 菲尔' },
    88: { en: 'Nami & Sui (Twilight)', zh: '奈美 & 希依 (暮光)' },
    89: { en: 'Nonoka (Azure)', zh: '野乃香 (Azure)' },
    90: { en: 'Vita (Wanderer)', zh: '维塔 (Wanderer)' },
    91: { en: 'Hikari & Tairitsu (Breakthrough)', zh: '光 & 对立 (Breakthrough)' },
    92: { en: 'Hikari & Tairitsu (Debut)', zh: '光 & 对立 (Debut)' },
    93: { en: 'VIIM', zh: 'VIIM' },
    94: { en: 'Helena', zh: '海琳娜' },
    95: { en: 'Yuno', zh: '梦乃' },
    96: { en: 'Shirahime (Flow)', zh: '白姬 (Flow)' },
    97: { en: 'Saya (Absolution)', zh: '咲弥 (Absolution)' },
    98: { en: 'Insight (Nullified)', zh: '洞烛 (Nullified)' },
    99: { en: 'Shirahime', zh: '白姬' },
    100: { en: "Ilith (Hallows' Eve)", zh: '依莉丝 (万圣夜)' },
    101: { en: 'NENE & silky6', zh: 'NENE & silky6' },
    102: { en: 'Amiya', zh: '阿米娅' },
    103: { en: 'Nonoka (Winter)', zh: '野乃香 (冬日)' },
};
