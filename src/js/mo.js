/*
 * Manor Inheritance（庄园继承）— 运行时辅助函数
 * 仅在函数内部访问游戏全局变量（V / setup / Time），脚本加载阶段不触碰游戏状态。
 */
// ModLoader 会拼接多个模组的脚本，上一段可能没有结尾分号。
;(function () {
	"use strict";

	const MO = {};

	/* 可产生脏乱度的 8 个房间（与原版 $avery_mansion.jobs 使用的键名一致） */
	MO.rooms = ["pool", "kitchen", "lounge", "display", "bedroom", "bathroom", "dining", "garden"];

	MO.busRoom = {
		avery_pool: "pool",
		avery_kitchen: "kitchen",
		avery_lounge: "lounge",
		avery_display: "display",
		avery_bedroom: "bedroom",
		avery_bathroom: "bathroom",
		avery_dining: "dining",
		avery_garden: "garden",
		avery_study: "study",
		avery_garage: "garage",
	};

	/* 绝对天数 / 周数（Time.date.timeStamp 为秒） */
	MO.today = function () {
		return Math.floor(Time.date.timeStamp / 86400);
	};
	MO.week = function () {
		return Math.floor(MO.today() / 7);
	};

	MO.isOwner = function () {
		return V.mo_state === "own";
	};
	MO.manorGone = function () {
		return V.mo_state === "bailey" || V.mo_state === "lost";
	};
	MO.debtPaid = function () {
		return V.mo_state === "bailey";
	};
	MO.canLoseDeed = function () {
		return V.mo_state === "own" && !V.mo_deed_lost;
	};

	/* 以资抵债：未承担罗宾债务时租金系统完全关闭；承担了罗宾债务时照常计时，但 rentmod 不再翻倍 */
	MO.rentPaused = function () {
		return V.mo_state === "bailey" && Number(V.robinpaid) !== 1;
	};

	/* 卧室脏乱度对每小时疲劳恢复的影响：0 → +30，1/2 → 0，3 → -20，4 → -50 */
	MO.dirtOf = function (room) {
		if (!V.avery_mansion) return 0;
		return Math.min(4, Math.max(0, Math.trunc(Number(V.avery_mansion[room]) || 0)));
	};
	MO.setDirt = function (room, value) {
		if (!V.avery_mansion) return;
		V.avery_mansion[room] = Math.min(4, Math.max(0, Math.trunc(Number(value) || 0)));
	};
	MO.sleepBonus = function () {
		if (!(V.mo_state === "own" && V.location === "avery_mansion" && V.avery_mansion)) return 0;
		return [30, 0, 0, -20, -50][MO.dirtOf("bedroom")];
	};
	/* 厨房脏乱度 > 2 时，每道菜额外 10 分钟 */
	MO.inManorKitchen = function () {
		return MO.isOwner() && V.location === "avery_mansion" && V.bus === "avery_kitchen" && !!V.avery_mansion;
	};
	MO.cookPenalty = function () {
		return MO.inManorKitchen() && MO.dirtOf("kitchen") > 2 ? 10 : 0;
	};

	MO.ensure = function () {
		if (!V.mo || typeof V.mo !== "object") V.mo = { day: MO.today(), clean_until: 0, hired_week: -1, seen: {} };
		const mo = V.mo;
		if (typeof mo.day !== "number") mo.day = MO.today();
		if (typeof mo.clean_until !== "number") mo.clean_until = 0;
		if (typeof mo.hired_week !== "number") mo.hired_week = -1;
		if (typeof mo.hired_day !== "number") mo.hired_day = -1;
		if (!mo.seen || typeof mo.seen !== "object") mo.seen = {};
		return mo;
	};

	/* 原版的每日 +1 写在 dailyNPCEffects 里，但整段被 `if (C.npc.Avery.state !== "dismissed")` 包住；
	 * 主人模式下艾弗里已被标记为 dismissed，所以这里按同样的规则自行结算：
	 * 每天 0 点每个房间 +1，上限 4；雇佣清扫的封锁期内维持全干净。
	 */
	MO.tick = function () {
		if (V.mo_state !== "own") return;
		MO.ensureMansion();
		const mo = MO.ensure();
		const today = MO.today();
		if (typeof mo.day !== "number" || mo.day < 0) mo.day = today;
		const days = today - mo.day;
		const locked = mo.clean_until && today <= mo.clean_until;
		if (locked) {
			for (const r of MO.rooms) V.avery_mansion[r] = 0;
			mo.day = today;
			return;
		}
		if (days > 0) {
			for (const r of MO.rooms) {
				V.avery_mansion[r] = Math.min(4, MO.dirtOf(r) + days);
			}
			mo.day = today;
		}
	};

	/* 原版 Mansion Housework 的打扫用时：Math.floor(10 - 技能/200) 分钟 / 点脏乱度 */
	MO.cleanFactor = function (room) {
		const outdoor = room === "garden" || room === "pool";
		const skill = Number(outdoor ? V.tending : V.housekeeping) || 0;
		return Math.max(1, Math.floor(10 - skill / 200));
	};
	MO.cleanTime = function (room) {
		return Math.max(1, MO.dirtOf(room)) * MO.cleanFactor(room);
	};

	/* 清空全部脏乱度，并在接下来 7 天内不再增长 */
	MO.cleanAll = function () {
		MO.ensureMansion();
		MO.tick();
		for (const r of MO.rooms) V.avery_mansion[r] = 0;
		MO.ensure().clean_until = MO.today() + 6;
	};

	const cleanerCost = 100000; // £1,000，以便士计
	MO.canHireCleaner = function () {
		if (!MO.isOwner() || !V.avery_mansion) return false;
		if (![7, 1].includes(Time.weekDay)) return false; // 周六、周日
		if (Time.hour < 6 || Time.hour > 22) return false;
		const mo = MO.ensure();
		if (mo.hired_day >= 0 && MO.today() - mo.hired_day < 7) return false;
		return Number(V.money) >= cleanerCost;
	};
	MO.hireCleaner = function () {
		if (!MO.canHireCleaner()) return false;
		V.money -= cleanerCost;
		MO.cleanAll();
		const mo = MO.ensure();
		mo.hired_day = MO.today();
		mo.hired_week = MO.week();
		return true;
	};

	/* 判断某房间今天是否首次进入（用于进入房间时的压力变化，每个房间每天只结算一次） */
	MO.firstEnterToday = function (room) {
		const mo = MO.ensure();
		return mo.seen[room] !== MO.today();
	};
	MO.markEntered = function (room) {
		MO.tick();
		MO.ensure().seen[room] = MO.today();
	};

	/* 只补齐缺失字段，不覆盖已有进度 */
	function fillDefaults(dst, def) {
		Object.keys(def).forEach(function (k) {
			const dv = def[k];
			if (dst[k] === undefined) {
				dst[k] = dv;
				return;
			}
			const cur = dst[k];
			if (dv && typeof dv === "object" && !Array.isArray(dv) && cur && typeof cur === "object" && !Array.isArray(cur)) {
				fillDefaults(cur, dv);
			}
		});
	}

	/* 原版 avery_mansion_init 的完整结构（缺字段会让日志、房间描述、日程等 widget 抛 undefined 错误） */
	MO.mansionDefaults = function () {
		return {
			version: 5,
			pool: 0, kitchen: 0, lounge: 0, display: 0, bedroom: 0, bathroom: 0,
			dining: 0, garden: 0, study: 0, garage: 0,
			jobs: [], schedule: "away", state: "normal", days: 0, days_absent: 0, walk_cycle: 0,
			display_antiques: 0, food: "none", food_last: "none", date_ready: false, date_seen: true,
			paintings: {},
			rage: {
				work: false, apologetic: false, dinner_missed: 0, dinner_done: 0,
				dinner_wrong: false, assess: 0, timer: 0, ingredients: [], party_missed: 0,
			},
			fox: {
				progress: 0, known: false, task: false, task_complete: "", task_detail: "",
				met: false, unlocked: false, end: false, nobody: false,
			},
			attend: {},
			party_state: "finished", guest: "Bailey", landry: 0,
			vault_progress: 0, vault_known: false,
			kitchen_stock: {
				normal: ["salt", "vegetable_oil", "bottle_of_milk", "flour", "chicken_egg", "beef", "pork", "truffle", "cream", "tomato", "red_wine", "white_wine", "rice", "chilli_pepper", "banana"],
				requested: [],
			},
			kitchen_made: 0, recipe: [],
			bedroom_state: "", study_unlocked: 1,
			injury: false, injury_stage: 0, injury_timer: 0, outfit_warning: false,
			assault_pair: 0, antiques_stolen: false, away_timer: 0, timer: 0, sleep_interrupt: 0,
			morning_change_count: 0, party_guests_seen: [], party_missed_guest: "",
			study_secret: 0, key_checked: false, folder: 0, folder_gone: false,
			bow: "", kneel: "", gear: "", chase: {},
			heist_suspicion: 0, fake_stones: false, jordan_intro: 0, mickey: 0, landry_told: 0,
			baileyStealLie: false, bailey_message: "", fallen_bailey_message: "",
		};
	};

	/* 塔楼 / 古董进度：原版 widget 会直接读 $avery_tower.stage 等，缺对象同样会抛错 */
	MO.ensureWorld = function () {
		if (!V.avery_tower || typeof V.avery_tower !== "object") {
			V.avery_tower = { progress: 0, effects: [], stage: 0, intro: 0 };
		}
		if (!Array.isArray(V.avery_tower.effects)) V.avery_tower.effects = [];
		if (V.avery_tower.effects.indexOf("theft") < 0) V.avery_tower.effects.push("theft");
		if (!V.avery_antiques || typeof V.avery_antiques !== "object") {
			V.avery_antiques = {
				progress: 0, bolts: 10, bolt_progress: 0,
				exposed: [], stolen: [], noticed: [], confront: [],
			};
		}
	};

	/* 庄园花圃：初始肥力为“肥沃”（quality 3），旧存档就地提升 */
	MO.ensurePlots = function () {
		const plots = V.plots && V.plots.manor_garden;
		if (!Array.isArray(plots)) return;
		plots.forEach(function (p) {
			if (!p || typeof p !== "object") return;
			if (typeof p.baseQuality !== "number" || p.baseQuality < 3) p.baseQuality = 3;
			if (Number(p.quality) < 3) p.quality = 3;
		});
	};

	MO.ensureMansion = function () {
		if (!V.avery_mansion || typeof V.avery_mansion !== "object") V.avery_mansion = {};
		fillDefaults(V.avery_mansion, MO.mansionDefaults());
		if (!Array.isArray(V.avery_mansion.jobs)) V.avery_mansion.jobs = [];
		if (!Array.isArray(V.avery_mansion.recipe)) V.avery_mansion.recipe = [];
		MO.ensureWorld();
		return V.avery_mansion;
	};

	/* 艾弗里已死 / 庄园已易主：把她标记为 dismissed，日记里的“艾弗里的要求”与在场事件随之关闭 */
	MO.retireAvery = function () {
		try {
			if (window.C && window.C.npc && window.C.npc.Avery) window.C.npc.Avery.state = "dismissed";
		} catch (e) { /* ignore */ }
	};

	MO.pacifyMansion = function () {
		MO.ensureMansion();
		if (V.avery_mansion) V.avery_mansion.schedule = "away";
		MO.retireAvery();
	};

	/* 旧存档（v1.0.2 只建了半截庄园对象）在任意段落开始前自动补全 */
	MO.normalize = function () {
		if (!V.avery_mansion && !V.mo_state) return;
		MO.ensureMansion();
		if (MO.isOwner() || MO.manorGone()) MO.retireAvery();
		MO.ensurePlots();
		if (MO.isOwner()) MO.tick();
		/* 旧存档修复：以资抵债 / 失去庄园后必须有 22 号储物柜入口 */
		if ((V.mo_state === "bailey" || V.mo_state === "lost") && !V.wardrobe_residential_alleys) {
			V.wardrobe_residential_alleys = 1;
		}
		/* 自动匹配关闭时清掉新增画作副本，避免旧存档残留 */
		if (!MO.paintingAutoMatch()) MO.clearExtraPaintingCopies();
		/* 回忆标记只在庄园线生效：离开庄园去了博物馆就清掉，避免中断后残留 */
		const S = window.SugarCube;
		if (S && S.State && S.State.passage === "Museum" && V.mo_painting_memory) {
			V.mo_painting_memory = false;
		}
	};

	MO.initOwned = function () {
		MO.ensure();
		MO.ensureMansion();
		MO.retireAvery();
		V.avery_mansion.jobs = MO.rooms.slice();
		V.avery_mansion.bedroom_state = "";
		V.avery_mansion.study_unlocked = 1;
		V.avery_mansion.schedule = "away";
		for (const r of MO.rooms) V.avery_mansion[r] = Math.min(4, MO.dirtOf(r));
	};

	/* ---------- 餐厅进食 ---------- */

	/* 增益数值 = 售价 ÷ 5，四舍五入到 5 的倍数，最低 5，不封顶 */
	MO.foodValue = function (id) {
		const f = setup.foodstuff[id];
		const price = Number(f && f.shop && f.shop.sell_price) || 0;
		if (!(price > 0)) return 0;
		return Math.max(5, Math.round(price / 25) * 5);
	};

	/* 可食用类别：水果 / 瓶装牛奶 / 红白葡萄酒 / 菜肴；其余“食材”不可直接食用 */
	MO.foodKind = function (id) {
		const f = setup.foodstuff[id];
		if (!f) return null;
		if (!(MO.foodValue(id) > 0)) return null;
		if (id === "red_wine" || id === "white_wine") return "drink";
		if (f.category === "fruit") return "fruit";
		if (/^bottle_of_milk/.test(id)) return "fruit";
		if (f.category !== "dish") return null;
		const tags = (f.food && f.food.tags) || [];
		if (tags.includes("drink")) return "drink";
		if (tags.includes("sweet")) return "sweet";
		return "savoury";
	};

	/* 进食耗时（分钟）：酒 10，非酒饮料 2，水果 5，其余 20 */
	MO.foodTime = function (id) {
		if (MO.foodDrunk(id) > 0) return 10;
		if (/^bottle_of_milk/.test(id)) return 2;
		if (MO.foodKind(id) === "drink") return 2;
		const f = setup.foodstuff[id];
		if (f && f.category === "fruit") return 5;
		return 20;
	};

	/* 进食动词：饮料用“喝”，其余用“吃” */
	MO.foodVerb = function (id) {
		if (MO.foodDrunk(id) > 0 || MO.foodKind(id) === "drink" || /^bottle_of_milk/.test(id)) return "喝一份";
		return "吃一份";
	};

	/* 酒精带来的醉酒值：葡萄酒 +120，狼酿 / 幽灵酿 +240 */
	MO.foodDrunk = function (id) {
		if (id === "wolfbrew" || id === "ghostbrew") return 240;
		if (id === "red_wine" || id === "white_wine") return 120;
		return 0;
	};

	/* 食物中文名：中文本地化把译文放在 plural / singular */
	MO.foodName = function (id) {
		const f = setup.foodstuff[id];
		if (!f) return id;
		return f.plural || f.singular || f.name || id;
	};

	/* 玩家衣柜里标记为 swim 的套装：只返回所有部件都确实存在于某个衣柜里的套装 */
	MO.swimOutfits = function () {
		const slots = (setup.clothingLayer && setup.clothingLayer.all) || [
			"over_upper", "over_lower", "upper", "lower", "under_upper", "under_lower",
			"over_head", "head", "face", "neck", "hands", "handheld", "legs", "feet",
		];
		const wardrobes = [];
		if (V.wardrobe) wardrobes.push(["wardrobe", V.wardrobe]);
		Object.keys(V.wardrobes || {}).forEach(function (k) {
			const w = V.wardrobes[k];
			if (w && typeof w === "object") wardrobes.push([k, w]);
		});
		const out = [];
		(V.outfit || []).forEach(function (o, idx) {
			if (!o || !Array.isArray(o.type) || o.type.indexOf("swim") < 0) return;
			const need = [];
			slots.forEach(function (s) {
				const n = o[s];
				if (!n || n === "naked") return;
				need.push([s, n]);
			});
			if (!need.length) return;
			for (let i = 0; i < wardrobes.length; i++) {
				const key = wardrobes[i][0];
				const w = wardrobes[i][1];
				const ok = need.every(function (pair) {
					return (w[pair[0]] || []).some(function (it) { return it && it.name === pair[1]; });
				});
				if (ok) {
					if (!o.location || o.location === key) {
						out.push({ index: idx, name: o.cn_name_cap || o.name, wardrobe: key });
					}
					return;
				}
			}
		});
		return out;
	};

	/* 当前持有的可食用食物 id 列表 */
	MO.foodList = function () {
		const out = [];
		const inv = V.foodstuff || {};
		Object.keys(setup.foodstuff).forEach(function (id) {
			if (Number(inv[id] && inv[id].amount) >= 1 && MO.foodKind(id)) out.push(id);
		});
		return out;
	};

	/* cummilk 兼容：风味自制奶 */
	MO.isCummilk = function (id) {
		const item = V.foodstuff && V.foodstuff[id];
		return !!(item && item.cummilkamount !== undefined && item.cummilkamount >= 1);
	};

	/* 把同一格食物拆成“普通”和“含风味自制乳”两份独立条目 */
	MO.foodEntries = function () {
		const out = [];
		MO.foodList().forEach(function (id) {
			const item = V.foodstuff[id] || {};
			const total = Number(item.amount) || 0;
			const tagged = Math.min(total, Number(item.cummilkamount) || 0);
			const regular = total - tagged;
			if (regular >= 1) out.push({ id: id, cummilk: 0, amount: regular });
			if (tagged >= 1) out.push({ id: id, cummilk: 1, amount: tagged });
		});
		return out;
	};

	/* More Useful Foodstuff 兼容 */
	MO.muf = function () {
		const m = window.setup && setup.FoodEffectsExpanded;
		return (m && typeof m.eat === "function") ? m : null;
	};

	/* 进食：MUF 存在时交给它扣除数量并结算自身效果，本 mod 再叠加售价增益。
	   cummilk 为真时吃的是“含风味自制乳”的那一份，同时扣除 cummilkamount。 */
	MO.eatFood = function (id, cummilk) {
		cummilk = Number(cummilk) || 0;
		if (!MO.foodKind(id)) return { ok: false, message: "这东西没法直接吃。" };
		const item = V.foodstuff[id] || {};
		const total = Number(item.amount) || 0;
		const tagged = Math.min(total, Number(item.cummilkamount) || 0);
		if (cummilk) {
			if (tagged < 1) return { ok: false, message: "你已经没有这个了。" };
		} else if (total - tagged < 1) {
			return { ok: false, message: "你已经没有这个了。" };
		}
		const muf = MO.muf();
		let mufMessage = "";
		if (muf) {
			const r = muf.eat(id);
			if (!r || !r.ok) return r || { ok: false, message: "你现在吃不下。" };
			mufMessage = r.message || "";
		} else {
			item.amount = total - 1;
		}
		if (cummilk) item.cummilkamount = Math.max(0, (Number(item.cummilkamount) || 0) - 1);
		const val = MO.foodValue(id);
		const kind = MO.foodKind(id);
		if (kind === "sweet" || kind === "fruit") {
			V.tiredness = Math.max(0, Number(V.tiredness || 0) - val);
		} else {
			V.stress = Math.max(0, Number(V.stress || 0) - val);
		}
		const drunk = MO.foodDrunk(id);
		if (drunk) V.drunk = Math.min(10000, Number(V.drunk || 0) + drunk);
		if (cummilk) V.arousal = Math.min(Number(V.arousalmax) || 10000, Number(V.arousal || 0) + 300);
		return { ok: true, message: mufMessage };
	};

	/* 进食 buff 说明文字 */
	MO.foodBuffText = function (id, cummilk) {
		cummilk = Number(cummilk) || 0;
		const kind = MO.foodKind(id);
		const val = MO.foodValue(id);
		const parts = [];
		if (kind === "sweet" || kind === "fruit") parts.push("疲劳 -" + val);
		else parts.push("压力 -" + val);
		if (MO.foodDrunk(id)) parts.push("醉酒 +" + MO.foodDrunk(id));
		if (cummilk) parts.push("兴奋 +300");
		return parts.join("，");
	};

	/* ---------- 运行时包装：widget 段落不会进入 Story，TweeReplacer 无法修改，只能包装宏 ---------- */

	MO.traitGroup = function () {
		return {
			title: "庄园",
			traits: [
				{
					name: "庄园主人",
					colour: "gold",
					has: V.mo_state === "own",
					text: "你继承了艾弗里的庄园。庄园的维护、开销和脏乱都归你管。",
				},
				{
					name: "以资抵债",
					colour: "blue",
					has: V.mo_state === "bailey",
					text: "艾弗里的地契抵掉了你欠贝利的债。你不再需要为她付钱——罗宾的债除外。",
				},
			],
		};
	};

	MO.pushTraitGroup = function (list) {
		if (!Array.isArray(list)) return;
		if (!list.some(function (g) { return g && g.title === "庄园"; })) list.unshift(MO.traitGroup());
	};

	/* ---------- 展厅画作副本 ---------- */

	MO.paintingCopy = function (key) {
		return !!(V.avery_mansion && V.avery_mansion.paintings && V.avery_mansion.paintings[key]);
	};

	/* 画作名与副本定价（单位：便士）。未知画作会回退到 journalName 与 £200，
	   其他 mod 可通过 setup.moPaintingNames / setup.moPaintingPrices 或
	   $mo_painting_names / $mo_painting_prices 补充。 */
	MO.paintingNames = {
		paintingward: "红月守望者",
		paintingsnake: "蛇女画像",
	};

	MO.paintingPrices = {
		paintingward: 20000,
		paintingsnake: 10000,
	};

	MO.paintingFallbackPrice = 20000;

	/* 仅这两个画作属于本体画作；其余 key 视为本体/mod 新增画作 */
	MO.paintingKnown = function (key) {
		return key === "paintingward" || key === "paintingsnake";
	};

	/* 实验性：自动匹配新增画作，默认关闭，保存在本机 localStorage */
	MO.paintingAutoMatch = function () {
		try {
			return window.localStorage.getItem("mo_painting_automatch") === "1";
		} catch (e) {
			return false;
		}
	};

	/* 关闭自动匹配时清除所有新增画作副本（不退款） */
	MO.clearExtraPaintingCopies = function () {
		const p = V.avery_mansion && V.avery_mansion.paintings;
		if (!p) return;
		Object.keys(p).forEach(function (k) {
			if (!MO.paintingKnown(k)) delete p[k];
		});
	};

	MO.setPaintingAutoMatch = function (on) {
		try {
			window.localStorage.setItem("mo_painting_automatch", on ? "1" : "0");
		} catch (e) { /* ignore */ }
		if (!on) MO.clearExtraPaintingCopies();
	};

	/* 简单的确定/取消弹窗：优先使用游戏自带的 SweetAlert2，否则退回原生 confirm */
	MO.confirm = function (text, callback) {
		const done = function (ok) {
			try { callback(!!ok); } catch (e) { /* ignore */ }
		};
		try {
			const sw = window.Swal || window.swal;
			if (sw && typeof sw.fire === "function") {
				sw.fire({
					title: "实验性功能",
					text: text,
					icon: "warning",
					showCancelButton: true,
					confirmButtonText: "确定",
					cancelButtonText: "取消",
				}).then(function (r) { done(!!(r && r.isConfirmed)); }).catch(function () { done(false); });
				return;
			}
		} catch (e) { /* ignore */ }
		done(window.confirm(text));
	};

	/* 卧室是否已安装维戈浮雕 */
	MO.vigoRelief = function () {
		return !!(V.avery_mansion && V.avery_mansion.vigo_relief);
	};

	/* 玩家是否已知道神殿天使的名字“维戈”：见到主教（$per_npc.bishop）或得知主教身份（$temple_confessor_intro） */
	MO.knowsVigo = function () {
		return !!(V.temple_confessor_intro || (V.per_npc && V.per_npc.bishop));
	};

	/* 当前是否处于自愿的高档位机器遭遇中（用于避免误伤其他场景的誓言判定） */
	MO.machineVowGuard = function () {
		return !!(V.mo_machine_vow_guard && !V.mo_machine_hostile && V.enemytype === "machine" && V.machine);
	};

	MO.paintingName = function (key) {
		const custom = (typeof setup !== "undefined" && setup.moPaintingNames) || V.mo_painting_names;
		if (custom && custom[key]) return String(custom[key]);
		return MO.paintingNames[key] || "";
	};

	MO.paintingPrice = function (key) {
		const custom = (typeof setup !== "undefined" && setup.moPaintingPrices) || V.mo_painting_prices;
		const customValue = custom ? Number(custom[key]) : NaN;
		if (customValue > 0) return Math.round(customValue);
		return MO.paintingPrices[key] || MO.paintingFallbackPrice;
	};

	/* 便士 -> “£1,200” */
	MO.moneyText = function (pence) {
		const n = Number(pence) || 0;
		const pounds = Math.round(Math.abs(n) / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
		return (n < 0 ? "-£" : "£") + pounds;
	};

	/* 与 DoL-cummilk 兼容：给瓶装母乳/精液打上“风味自制奶”计数。
	   该 mod 会在厨房消耗食材时读取 foodstuff[...].cummilkamount，
	   并把标记传给做出来的料理；未安装时直接跳过。 */
	MO.cummilkTag = function (item, count) {
		if (typeof window.findPathCummilk !== "function") return;
		const fs = V.foodstuff;
		if (!fs || !fs[item]) return;
		const n = Number(count) || 1;
		fs[item].cummilkamount = (Number(fs[item].cummilkamount) || 0) + n;
	};

	/* 画作对应的“故事名”与陈列室专用回忆入口 */
	MO.paintingStoryNames = {
		paintingward: "渗血庇护",
		paintingsnake: "绝望轮回",
	};

	MO.paintingStoryName = function (key) {
		const custom = (typeof setup !== "undefined" && setup.moPaintingStoryNames) || V.mo_painting_story_names;
		if (custom && custom[key]) return String(custom[key]);
		return MO.paintingStoryNames[key] || "";
	};

	/* 只有这两个画作有专属的“陈列室回忆”入口；其它画作回退到原版的 Museum <name> Story */
	MO.paintingStoryPass = function (key) {
		if (key === "paintingward") return "Manor Ward Story";
		if (key === "paintingsnake") return "Museum Hopeless Cycle Story";
		return "";
	};

	/* 庄园花园脏乱对劳作的疲劳惩罚系数 */
	MO.gardenTiredFactor = function () {
		const d = MO.dirtOf("garden");
		if (d >= 4) return 2;
		if (d >= 3) return 1.5;
		return 1;
	};

	/* 当前是否在庄园花园里劳作 */
	MO.inManorGarden = function () {
		return !!(MO.isOwner() && V.location === "avery_mansion" && V.bus === "avery_garden");
	};

	/* 当前是否处于“在陈列室回忆画作”的剧情里 */
	MO.paintingRecall = function () {
		return !!(V.mo_painting_memory && V.mo_state === "own");
	};

	/* 是否完整听过这幅画背后的故事（决定能否购买副本） */
	MO.paintingHeard = function (key) {
		if (key === "paintingward") {
			if (V.mo_heard_paintingward) return true;
			const saved = V.feats && V.feats.currentSave;
			return !!(saved && saved["Warmest Winter"]);
		}
		if (key === "paintingsnake") {
			return !!(Array.isArray(V.hcEndings) && V.hcEndings.length >= 1);
		}
		return true;
	};

	/* 回忆故事结束后，把原本返回博物馆的链接改回陈列室（先经过“回神”段落） */
	MO.fixPaintingReturn = function () {
		if (!MO.paintingRecall()) return;
		const S = window.SugarCube;
		if (!S || !S.State) return;
		const p = S.State.passage;
		if (!/^(Museum |Bleeding Ward|Hopeless Cycle)/.test(p)) return;
		const root = document.getElementById("passages");
		if (!root || !root.querySelectorAll) return;
		const links = root.querySelectorAll("a.link-internal[data-passage='Museum']");
		for (let i = 0; i < links.length; i++) {
			const frag = S.Wikifier.wikifyEval("<<link [[继续|Manor Painting Wake]]>><</link>>");
			if (frag) links[i].parentNode.replaceChild(frag, links[i]);
		}
	};

	MO.endPaintingMemory = function () {
		const S = window.SugarCube;
		const p = S && S.State ? S.State.passage : "";
		V.mo_painting_memory = false;
		if (p === "Bleeding Ward End Early") V.daily.winterStoryTime = false;
		try {
			S.Wikifier.wikifyEval("<<unset $hcChallenge>><<endevent>>");
		} catch (e) { /* ignore */ }
	};

	/* 是否已安装 DoL-tv：靠它的核心段落与节目表函数判断 */
	MO.tvMod = function () {
		try {
			const S = window.SugarCube;
			return !!(S && S.Story && S.Story.has("Watch TV") && typeof window.getProgramsAtTime === "function");
		} catch (e) {
			return false;
		}
	};

	/* ---------- 庄园车库鱼缸 ---------- */

	MO.tankTierOf = function (item) {
		return { "庄园平价鱼缸套装": 1, "庄园高级鱼缸套装": 2, "庄园奢华鱼缸套装": 3 }[item] || 0;
	};

	MO.initGarageTank = function () {
		if (!V.container) return null;
		if (!V.container.garage) {
			V.container.garage = {
				upgrades: { capacity: 0, foodStorage: 0, luxury: 0 },
				name: "鱼缸",
				count: 0,
				maxCount: 0,
				daysSinceFed: 0,
				maxDaysWithoutFood: 0,
				creatures: {},
				deadCreatures: 0,
				visited: false,
				leaveLink: "Mansion Garage",
				tier: 0,
			};
		}
		if (!Array.isArray(V.container.list)) V.container.list = ["home", "lake"];
		if (!V.container.list.includes("garage")) V.container.list.push("garage");
		return V.container.garage;
	};

	MO.applyGarageTank = function (tier) {
		const t = MO.initGarageTank();
		if (!t) return false;
		t.tier = tier;
		t.name = ["鱼缸", "平价鱼缸套装", "高级鱼缸套装", "奢华鱼缸套装"][tier];
		t.upgrades = t.upgrades || {};
		t.upgrades.capacity = Math.min(3, tier);
		t.upgrades.foodStorage = 0;
		t.upgrades.luxury = Math.max(0, tier - 1);
		t.maxCount = [0, 3, 4, 5][tier];
		t.maxDaysWithoutFood = [0, 7, 14, 30][tier];
		if (tier >= 2) t.decorations = tier === 2 ? "Standard Decorations" : "Exotic Decorations";
		else delete t.decorations;
		return true;
	};

	/* DoL-tv 的 Watch TV 只会返回孤儿院卧室；从庄园进来时换成返回休息室 */
	MO.fixTvReturn = function () {
		if (!MO.tvMod()) return;
		if (V.location !== "avery_mansion") return;
		const S = window.SugarCube;
		if (!S || !S.State || S.State.passage !== "Watch TV") return;
		const root = document.getElementById("passages");
		if (!root || !root.querySelector) return;
		const link = root.querySelector("a.link-internal[data-passage='Bedroom']");
		if (!link) return;
		const frag = S.Wikifier.wikifyEval("<<link [[返回休息室|Mansion Lounge]]>><</link>>");
		if (!frag) return;
		link.parentNode.replaceChild(frag, link);
	};

	MO.ready = false;

	MO.install = function () {
		if (MO.ready) return true;
		const S = window.SugarCube;
		if (!S || !S.Macro || !S.State) return false;
		const need = ["avery_mansion", "avery_mansion_contents", "avery_mansion_links", "avery_mansion_interrupt", "avery_mansion_location_tracker", "avery_housework_check", "rentmod", "traitLists"];
		if (!need.every(function (n) { return S.Macro.get(n); })) return false;

		function wrap(name, before) {
			const mac = S.Macro.get(name);
			if (!mac || mac.__moWrapped) return;
			const orig = mac.handler;
			mac.__moWrapped = true;
			mac.handler = function () {
				if (before && before.call(this) === true) return;
				return orig.apply(this, arguments);
			};
		}

		/* 庄园花园：按脏乱度放大耕种/施肥/浇水的疲劳 */
		(function () {
			const mac = S.Macro.get("tiredness");
			if (!mac || mac.__moGardenWrapped) return;
			const orig = mac.handler;
			mac.__moGardenWrapped = true;
			mac.handler = function () {
				try {
					if (MO.inManorGarden() && this.args && this.args.length) {
						const f = MO.gardenTiredFactor();
						if (f !== 1) {
							const n = Number(this.args[0]);
							if (isFinite(n)) this.args[0] = n * f;
						}
					}
				} catch (e) { /* ignore */ }
				return orig.apply(this, arguments);
			};
		})();

		/* 从金库进入触手森林时，醒来后回到金库而不是水烟馆 */
		(function () {
			const mac = S.Macro.get("tentacle_forest_end_scene");
			if (!mac || mac.__moVaultWrapped) return;
			const orig = mac.handler;
			mac.__moVaultWrapped = true;
			mac.handler = function () {
				if (V.tentacleEntrance === "vault") {
					const frag = S.Wikifier.wikifyEval('雾气散去，你重新踩在金库冰冷的金属地面上。<br><br><<link [[继续|Manor Dungeon Vault Wake]]>><</link>>');
					if (frag && this.output) this.output.appendChild(frag);
					return;
				}
				return orig.apply(this, arguments);
			};
		})();

		wrap("avery_mansion", function () {
			if (MO.isOwner() && V.avery_mansion) {
				V.avery_mansion.schedule = "away";
				if (V.avery_mansion.bedroom_state === "locked") V.avery_mansion.bedroom_state = "";
			}
		});

		/* 主人模式：把房间描述里的“艾弗里的”换成“自己的” */
		(function () {
			const mac = S.Macro.get("avery_mansion_contents");
			if (!mac || mac.__moWrapped) return;
			const orig = mac.handler;
			mac.__moWrapped = true;
			mac.handler = function () {
				if (MO.isOwner() && V.avery_mansion) V.avery_mansion.schedule = "away";
				const r = orig.apply(this, arguments);
				if (MO.isOwner() && this.output) {
					const phrases = [
						["你正在艾弗里的车库里。", "你正在庄园的车库里。"],
						["艾弗里的跑车不见了。", "车库里空荡荡的。"],
						["艾弗里平时开的车不见了。", "车库里空荡荡的。"],
					];
					const walker = document.createTreeWalker(this.output, NodeFilter.SHOW_TEXT);
					let node;
					while ((node = walker.nextNode())) {
						let s = node.nodeValue;
						if (!s) continue;
						let changed = false;
						for (const [from, to] of phrases) {
							if (s.indexOf(from) >= 0) {
								s = s.split(from).join(to);
								changed = true;
							}
						}
						if (s.indexOf("艾弗里的") >= 0) {
							s = s.split("艾弗里的").join("庄园的");
							changed = true;
						}
						if (changed) node.nodeValue = s;
					}
				}
				return r;
			};
		})();

		/* 主人模式：先输出房间菜单，再隐藏原版 housework 区块（临时清空 jobs） */
		(function () {
			const mac = S.Macro.get("avery_mansion_links");
			if (!mac || mac.__moWrapped) return;
			const orig = mac.handler;
			mac.__moWrapped = true;
			mac.handler = function () {
				if (!MO.isOwner()) return orig.apply(this, arguments);
				if (MO.busRoom[V.bus] && this.output) new S.Wikifier(this.output, "<<mo_room>>");
				const jobs = V.avery_mansion && V.avery_mansion.jobs;
				if (V.avery_mansion) V.avery_mansion.jobs = [];
				try {
					return orig.apply(this, arguments);
				} finally {
					if (V.avery_mansion) V.avery_mansion.jobs = jobs;
				}
			};
		})();

		/* 自愿的高档位机器遭遇不会打破神殿贞洁誓言；失控的非自愿遭遇不受影响 */
		wrap("takeTempleVirginity", function () {
			if (MO.machineVowGuard()) return true;
		});
		(function () {
			const mac = S.Macro.get("takeVirginity");
			if (!mac || mac.__moVowWrapped) return;
			const orig = mac.handler;
			mac.__moVowWrapped = true;
			mac.handler = function () {
				const v = V.player && V.player.virginity;
				if (!MO.machineVowGuard() || !v || v.temple !== true) return orig.apply(this, arguments);
				const prev = v.temple;
				v.temple = "mo_machine_guard";
				try {
					return orig.apply(this, arguments);
				} finally {
					v.temple = prev;
				}
			};
		})();

		wrap("avery_housework_check", function () {
			if (!MO.isOwner()) return false;
			new S.Wikifier(this.output, "<<set _avery_housework_count to true>>");
			return true;
		});

		wrap("avery_mansion_location_tracker", function () {
			return MO.isOwner();
		});

		/* 主人 / 已易主：不再触发任何艾弗里在场事件（约会、派对、塔楼、棕狐狸等） */
		wrap("avery_mansion_interrupt", function () {
			return MO.isOwner() || MO.manorGone();
		});

		// 菜谱详情会嵌套调用份数按钮，时间只加一次。原版界面和实际制作共用同一计时规则。
		const timedRecipes = new Set();
		for (const name of ["kitchenDisplayRecipeDetail", "kitchenDisplayRecipeMake", "make_recipe"]) {
			const mac = S.Macro.get(name);
			if (!mac || mac.__moWrapped) continue;
			const orig = mac.handler;
			mac.__moWrapped = true;
			mac.handler = function () {
				if (!MO.inManorKitchen()) return orig.apply(this, arguments);
				const cooking = name === "make_recipe";
				const id = name === "kitchenDisplayRecipeMake" ? V.lastRecipeViewed : this.args[0];
				const recipe = setup.foodstuff[id]?.recipe;
				const minutes = recipe?.cook_minutes;
				const adjust = recipe && !timedRecipes.has(recipe) && MO.cookPenalty();
				const mansion = V.avery_mansion;
				const jobs = mansion.jobs;
				try {
					if (cooking) mansion.jobs = [];
					if (adjust) {
						timedRecipes.add(recipe);
						recipe.cook_minutes = Number(minutes) + adjust;
					}
					return orig.apply(this, arguments);
				} finally {
					if (cooking) mansion.jobs = jobs;
					if (adjust) {
						timedRecipes.delete(recipe);
						recipe.cook_minutes = minutes;
					}
				}
			};
		}

		wrap("rentmod", function () {
			if (!MO.debtPaid()) return false;
			V.rentmoney = Math.floor(Number(V.rentmoney) * Number(V.settings?.rentCostModifier ?? 1));
			return true;
		});

		wrap("traitLists", function () {
			if (!this.output) return false;
			new S.Wikifier(this.output, "<<run MO.pushTraitGroup(_traitLists)>>");
		});

		/* 宠物店：庄园鱼缸套装（原 widget 只处理孤儿院鱼缸） */
		(function () {
			const mac = S.Macro.get("PetShopBoughtItem");
			if (!mac || mac.__moWrapped) return;
			const orig = mac.handler;
			mac.__moWrapped = true;
			mac.handler = function () {
				const tier = MO.tankTierOf(V.boughtItem);
				if (!tier || !this.output) return orig.apply(this, arguments);
				const cost = [0, 120000, 800000, 3000000][tier];
				new S.Wikifier(this.output, '<<money -' + cost + ' "petShop">>');
				MO.applyGarageTank(tier);
				delete V.boughtItem;
				const text = [
					"",
					"店员记下地址。装着过滤器和石子的平价鱼缸很快就会被送进庄园车库并靠墙安放。",
					"店员记下地址。带有标准装饰的高级鱼缸很快就会被送进庄园车库并靠墙安放。",
					"店员记下地址。有着异国风情造景的奢华鱼缸很快就会被送进庄园车库并靠墙安放。",
				][tier];
				new S.Wikifier(this.output, "<span class=\"green\">" + text + "</span>");
			};
		})();

		/* 以资抵债且未承担罗宾债务时，租金已冻结：日记不再显示催缴条目 */
		(function () {
			const mac = S.Macro.get("journal");
			if (!mac || mac.__moWrapped) return;
			const orig = mac.handler;
			mac.__moWrapped = true;
			mac.handler = function () {
				const r = orig.apply(this, arguments);
				if (MO.rentPaused() && this.output && this.output.querySelectorAll) {
					Array.prototype.forEach.call(this.output.querySelectorAll("li"), function (li) {
						const txt = (li.textContent || "").trim();
						if (/^贝利/.test(txt) && txt.indexOf("欠下的") >= 0) li.remove();
					});
				}
				return r;
			};
		})();

		/* 侧边栏“选项”弹窗里追加一个“模组”页签 */
		(function () {
			const mac = S.Macro.get("titleOptions");
			if (!mac || mac.__moTabbed) return;
			const orig = mac.handler;
			mac.__moTabbed = true;
			mac.handler = function () {
				const r = orig.apply(this, arguments);
				try {
					if (this.output && this.output.querySelector) {
						const tabs = this.output.querySelector("#overlayTabs");
						if (tabs && !tabs.querySelector(".mo-options-tab")) {
							const holder = document.createElement("span");
							holder.className = "mo-options-tab";
							const frag = S.Wikifier.wikifyEval('<<button "模组">><<toggleTab>><<replace #customOverlayContent>><<mo_options>><</replace>><</button>>');
							if (frag) {
								holder.appendChild(frag);
								tabs.appendChild(holder);
							}
						}
					}
				} catch (e) { /* ignore */ }
				return r;
			};
		})();

		try {
			window.jQuery(document).on(":passageinit.manorin", function () {
				MO.normalize();
			});
			window.jQuery(document).on(":passagedisplay.manortv", function () {
				MO.fixTvReturn();
			});
			window.jQuery(document).on(":passagedisplay.manorpaint", function () {
				MO.fixPaintingReturn();
			});
		} catch (e) { /* ignore */ }

		MO.ready = true;
		return true;
	};

	(function waitForGame() {
		if (MO.install()) return;
		let n = 0;
		const timer = setInterval(function () {
			if (MO.install() || ++n > 600) clearInterval(timer);
		}, 50);
	})();

	window.MO = MO;
})();
