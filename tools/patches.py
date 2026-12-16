# -*- coding: utf-8 -*-
"""TweeReplacer patch table. Only ordinary passages can be patched this way;
widget-container passages (Widgets *, Traits) are handled by runtime wrappers in mo.js."""

RENT_LINK_OLD = "<<link [[继续|Rent Intro]]>><</link>>"
RENT_LINK_NEW = "<<if MO.canLoseDeed()>><<link [[继续|Manor Deed Lost]]>><<set $mo_deed_lost to true>><</link>><<else>><<link [[继续|Rent Intro]]>><</link>><</if>>"

RENT_ROBIN_OLD = "<<link [[继续|Rent Intro]]>><<endevent>><<set $phase to 1>><</link>>"
RENT_ROBIN_NEW = "<<if MO.canLoseDeed()>><<link [[继续|Manor Deed Lost]]>><<set $mo_deed_lost to true>><</link>><<else>><<link [[继续|Rent Intro]]>><<endevent>><<set $phase to 1>><</link>><</if>>"

PATCHES = [
    {
        "c": "多瑙河街：主人或已失去庄园时调整入口",
        "p": "Danube Street",
        "f": "\t\t<<if $avery_mansion>>\n\t\t\t<<if $avery_fate is \"fallen\" or $avery_fate is \"kicked\">>",
        "r": "\t\t<<if $avery_mansion and !MO.manorGone()>>\n\t\t\t<<if ($avery_fate is \"fallen\" or $avery_fate is \"kicked\") and !MO.isOwner()>>",
    },
    {
        "c": "孤儿院大厅：周末雇佣孤儿打扫庄园",
        "p": "Orphanage",
        "f": "\t<<gardenicon>><<link [[花园 (0:01)|Garden]]>><<pass 1>><</link>>\n\t<br><br>\n\t<<officeicon>><<link [[贝利办公室 (0:01)|Bailey's Office]]>><<pass 1>><</link>>",
        "r": "\t<<if MO.canHireCleaner()>>\n\t\t<<icon \"clothes/feather-duster.png\">><<link [[雇孤儿打扫庄园（£1000）|Manor Hire Cleaners]]>><</link>>\n\t\t<br><br>\n\t<</if>>\n\t<<gardenicon>><<link [[花园 (0:01)|Garden]]>><<pass 1>><</link>>\n\t<br><br>\n\t<<officeicon>><<link [[贝利办公室 (0:01)|Bailey's Office]]>><<pass 1>><</link>>",
    },
    {
        "c": "欠债战斗失败：失去庄园（孤儿院）",
        "p": "Rent Fight Finish",
        "f": RENT_LINK_OLD,
        "r": RENT_LINK_NEW,
    },
    {
        "c": "欠债战斗失败：失去庄园（医院）",
        "p": "Rent Hospital Fight Finish",
        "f": RENT_LINK_OLD,
        "r": RENT_LINK_NEW,
    },
    {
        "c": "欠债战斗失败：失去庄园（罗宾）",
        "p": "Rent Robin Fight Finish",
        "f": RENT_ROBIN_OLD,
        "r": RENT_ROBIN_NEW,
    },
    {
        "c": "欠债战斗失败：失去庄园（医院+罗宾）",
        "p": "Rent Hospital Robin Fight Finish",
        "f": "<<link [[继续|Rent Intro]]>><<set $phase to 1>><</link>>",
        "r": "<<if MO.canLoseDeed()>><<link [[继续|Manor Deed Lost]]>><<set $mo_deed_lost to true>><</link>><<else>><<link [[继续|Rent Intro]]>><<set $phase to 1>><</link>><</if>>",
    },
    {
        "c": "多瑙河街：主人模式下的庄园入口文字",
        "p": "Danube Street",
        "f": "\t\t\t<<else>>\n\t\t\t\t<<icon \"front-gate.png\">><<link [[艾弗里的庄园 (0:05)|Mansion Enter]]>><<pass 5>><</link>>",
        "r": "\t\t\t<<else>>\n\t\t\t\t<<if MO.isOwner()>>\n\t\t\t\t\t<<icon \"front-gate.png\">><<link [[自己的庄园 (0:05)|Mansion Enter]]>><<pass 5>><</link>>\n\t\t\t\t<<else>>\n\t\t\t\t\t<<icon \"front-gate.png\">><<link [[艾弗里的庄园 (0:05)|Mansion Enter]]>><<pass 5>><</link>>\n\t\t\t\t<</if>>",
    },
    {
        "c": "庄园入口描述",
        "p": "Mansion Enter",
        "f": "你走上山坡，朝艾弗里的庄园走去。大门随着你的接近嘎吱作响地打开，准许你进入。",
        "r": "<<if MO.isOwner()>>你走上山坡，朝自己的庄园走去。大门认出了你，无声地滑开。<<else>>你走上山坡，朝艾弗里的庄园走去。大门随着你的接近嘎吱作响地打开，准许你进入。<</if>>",
    },
    {"c": "包裹 Mansion Sleep（主人/坠落分支）", "p": "Mansion Sleep", "f": '<<set _autosavehere to true>>\n<<sleep>>', "r": '<<if MO.isOwner()>><<include "Manor Sleep">><<else>>\n<<set _autosavehere to true>>\n<<sleep>>'},
    {"c": "收尾 Mansion Sleep", "p": "Mansion Sleep", "f": '\t<<getouticon>><<link [[起床|Mansion Bedroom]]>><<bedclotheson "Mansion Bed">><</link>>\n\t<</if>>\n<</if>>', "r": '\t<<getouticon>><<link [[起床|Mansion Bedroom]]>><<bedclotheson "Mansion Bed">><</link>>\n\t<</if>>\n<</if>>\n<</if>>'},
    {"c": "包裹 Mansion Bathe（主人/坠落分支）", "p": "Mansion Bathe", "f": '<<effects>>\n<<strip>>\n<<wearProp "soap">>\n<<wash>>', "r": '<<if MO.isOwner()>><<include "Manor Bath">><<else>>\n<<effects>>\n<<strip>>\n<<wearProp "soap">>\n<<wash>>'},
    {"c": "收尾 Mansion Bathe", "p": "Mansion Bathe", "f": '<<link [[继续|Mansion Bathroom]]>><<clotheson>><</link>>\n<br>', "r": '<<link [[继续|Mansion Bathroom]]>><<clotheson>><</link>>\n<br>\n<</if>>'},
    {"c": "包裹 Bath Finish（主人/坠落分支）", "p": "Bath Finish", "f": '<<effects>><<set $location to "home">><<set $outside to 0>>', "r": '<<if MO.isOwner() and $bus is "avery_bathroom">><<include "Manor Bath Finish">><<else>>\n<<effects>><<set $location to "home">><<set $outside to 0>>'},
    {"c": "收尾 Bath Finish", "p": "Bath Finish", "f": '\t\t<<set $wear_upper = $wardrobe.upper.findIndex(x => x.name == "bathrobe")>>\n\t\t<<wardrobewear>>\n\t<</link>>\n<</if>>', "r": '\t\t<<set $wear_upper = $wardrobe.upper.findIndex(x => x.name == "bathrobe")>>\n\t\t<<wardrobewear>>\n\t<</link>>\n<</if>>\n<</if>>'},
    {"c": "包裹 Mansion Dungeon（主人/坠落分支）", "p": "Mansion Dungeon", "f": '<<set $location to "avery_mansion">><<set $bus to "avery_dungeon">><<set $avery_passage to $passage>><<set $outside to 0>><<effects>><<avery_mansion>>', "r": '<<if MO.isOwner()>><<include "Manor Dungeon">><<else>>\n<<set $location to "avery_mansion">><<set $bus to "avery_dungeon">><<set $avery_passage to $passage>><<set $outside to 0>><<effects>><<avery_mansion>>'},
    {"c": "收尾 Mansion Dungeon", "p": "Mansion Dungeon", "f": '\t\t<<avery_mansion_dungeon_links>>\n\t\t<<icon "avery-study.png">><<link [[回书房|Mansion Study]]>><</link>>\n\t\t<br>\n\t<</if>>\n<</if>>', "r": '\t\t<<avery_mansion_dungeon_links>>\n\t\t<<icon "avery-study.png">><<link [[回书房|Mansion Study]]>><</link>>\n\t\t<br>\n\t<</if>>\n<</if>>\n<</if>>'},
    {"c": "包裹 Mansion Passout Pair（主人/坠落分支）", "p": "Mansion Passout Pair", "f": '<<set $outside to 0>><<effects>>\n\n<<generate1>><<person1>><<generate2>>', "r": '<<if MO.isOwner()>><<include "Manor Passout">><<else>>\n<<set $outside to 0>><<effects>>\n\n<<generate1>><<person1>><<generate2>>'},
    {"c": "收尾 Mansion Passout Pair", "p": "Mansion Passout Pair", "f": '<<link [[保持沉默|Mansion Passout Pair Silent]]>><</link>>\n<br>', "r": '<<link [[保持沉默|Mansion Passout Pair Silent]]>><</link>>\n<br>\n<</if>>'},
    {"c": "包裹 Skyscraper Run 5（主人/坠落分支）", "p": "Skyscraper Run 5", "f": '<<effects>><<set $outside to 0>>\n<<set _robin to statusCheck("Robin")>>', "r": '<<if $avery_fate is "fallen" or $avery_fate is "kicked">><<include "Manor Run 5">><<else>>\n<<effects>><<set $outside to 0>>\n<<set _robin to statusCheck("Robin")>>'},
    {"c": "收尾 Skyscraper Run 5", "p": "Skyscraper Run 5", "f": '<<link [[保持沉默|Skyscraper Run Robin Silent]]>><</link>>\n<br>', "r": '<<link [[保持沉默|Skyscraper Run Robin Silent]]>><</link>>\n<br>\n<</if>>'},
    {"c": "包裹 Skyscraper Run Robin Ask（主人/坠落分支）", "p": "Skyscraper Run Robin Ask", "f": '<<effects>>\n\n<<if $speech_attitude is "meek">>', "r": '<<if $avery_fate is "fallen" or $avery_fate is "kicked">><<include "Manor Robin Ask">><<else>>\n<<effects>>\n\n<<if $speech_attitude is "meek">>'},
    {"c": "收尾 Skyscraper Run Robin Ask", "p": "Skyscraper Run Robin Ask", "f": '<<link [[继续|Skyscraper Run 6]]>><</link>>\n<br>', "r": '<<link [[继续|Skyscraper Run 6]]>><</link>>\n<br>\n<</if>>'},
    {"c": "包裹 Skyscraper Run Robin Silent（主人/坠落分支）", "p": "Skyscraper Run Robin Silent", "f": '<<effects>>\n<<person1>>\n<<if !$wardrobe_residential_alleys>>', "r": '<<if $avery_fate is "fallen" or $avery_fate is "kicked">><<include "Manor Robin Silent">><<else>>\n<<effects>>\n<<person1>>\n<<if !$wardrobe_residential_alleys>>'},
    {"c": "收尾 Skyscraper Run Robin Silent", "p": "Skyscraper Run Robin Silent", "f": '<<link [[继续|Skyscraper Run 6]]>><</link>>\n<br>', "r": '<<link [[继续|Skyscraper Run 6]]>><</link>>\n<br>\n<</if>>'},
    {"c": "摩天楼：坠落/踢下分支改走 Manor Run 4", "p": "Skyscraper Run 3", "f": '<<link [[继续|Skyscraper Run 4]]>><</link>>\n<br>', "r": '<<if $avery_fate is "fallen" or $avery_fate is "kicked">><<link [[继续|Manor Run 4]]>><</link>><<else>><<link [[继续|Skyscraper Run 4]]>><</link>><</if>>\n<br>'},
    {"c": "储物柜：取走贝利送来的古董", "p": "Mansion Wardrobe", "f": '<<if $wardrobe_residential_alleys gte 2>>\n\t你进入了储物间。', "r": '<<if $wardrobe_residential_alleys gte 2>>\n\t你进入了储物间。\n\t<<if $mo_antiques_pending>>\n\t\t<<mo_take_antiques>>\n\t\t柜子深处，用布包着的三件古董还靠在柜壁上。\n\t\t<br><br>\n\t<</if>>'},
    {"c": "泳池：应用待换的泳装（参考 Lake Shore 的 wearoutfit）", "p": "Mansion Pool", "f": '<<set $outside to 1>><<effects>><<avery_mansion>>', "r": '<<set $outside to 1>><<effects>><<wearoutfit>><<avery_mansion>>'},
    {"c": "储物柜引入文本：领取贝利送来的古董", "p": "Residential Mansion Wardrobe Intro", "f": '<<set $blackmoney += 500>>', "r": '<<set $blackmoney += 500>>\n<<if $mo_antiques_pending>>\n\t<<mo_take_antiques>>\n\t柜子深处的三件古董——金匕首、金护身符和金面具——也靠在柜壁上。\n\t<br><br>\n<</if>>'},
    {"c": "庄园主人：弹钢琴的状态效果", "p": "Mansion Lounge Piano", "f": '<<set $daily.pianoPlayed++>>', "r": '<<set $daily.pianoPlayed++>>\n<<if MO.isOwner() and !$statFreeze>>\n\t<<switch _pianoSkill>>\n\t\t<<case 0>><<set $stress to Math.min(Number($stressmax) || 10000, $stress + 80)>><<gstress>>\n\t\t<<case 1>><<set $stress to Math.min(Number($stressmax) || 10000, $stress + 20)>><<gstress>>\n\t\t<<case 2>><<set $stress to Math.max(0, $stress - 10)>><<lstress>>\n\t\t<<case 3>><<set $stress to Math.max(0, $stress - 50)>><<lstress>>\n\t\t<<case 4>>\n\t\t\t<<set $stress to Math.max(0, $stress - 100)>><<lstress>>\n\t\t\t<<set $trauma to Math.max(0, $trauma - 30)>><<ltrauma>>\n\t\t<<case 5>>\n\t\t\t<<set $stress to Math.max(0, $stress - 300)>><<lstress>>\n\t\t\t<<set $trauma to Math.max(0, $trauma - 100)>><<ltrauma>>\n\t\t\t<<set $control to Math.min(Number($controlmax) || 1000, (Number($control) || 0) + 60)>><<gcontrol>>\n\t<</switch>>\n\t<<if Number($handskill) lt 1000>>\n\t\t<<handskill 30>>\n\t\t<br>\n\t\t<span class="green">你对钢琴的掌握更进一步。</span><<ghandskill>>\n\t<</if>>\n<</if>>'},
    {"c": "宠物店：庄园鱼缸套装条目", "p": "Pet Shop", "f": '\t<<getouticon>><<link [[离开|Shopping Centre]]>><</link>>\n<</if>>', "r": '\t<<mo_garage_tank_shop>>\n\t<<getouticon>><<link [[离开|Shopping Centre]]>><</link>>\n<</if>>'},
    {"c": "博物馆：购买画作副本", "p": "Museum", "f": '\t<<museumtalk>>', "r": '\t<<museumtalk>><<mo_painting_shop>>'},
    {"c": "庄园回忆画作：中断场景改走 Manor Ward Pause", "p": "Bleeding Ward Checkpoint", "f": '<<bleedingWardEnd>>\n<<effects>>\n<<set $museumAntiques.paintings.paintingward to "museum">>', "r": '<<bleedingWardEnd>>\n<<effects>>\n<<set $museumAntiques.paintings.paintingward to "museum">>\n<<if MO.paintingRecall()>><<goto "Manor Ward Pause">><</if>>'},
    {"c": "庄园回忆画作：结束场景改走 Manor Ward End，并标记已听完", "p": "Bleeding Ward End", "f": '<<bleedingWardEnd>>\n<<effects>><<earnFeat "Warmest Winter">>', "r": '<<bleedingWardEnd>>\n<<effects>><<earnFeat "Warmest Winter">><<set $mo_heard_paintingward to true>>\n<<if MO.paintingRecall()>><<goto "Manor Ward End">><</if>>'},
    {"c": "庄园回忆画作：绝望轮回结束前补一句回忆提示", "p": "Hopeless Cycle End", "f": '<<set $location to "museum">>\n<<effects>><<npc Winter>><<person1>>', "r": '<<set $location to "museum">>\n<<effects>><<npc Winter>><<person1>>\n<<if MO.paintingRecall()>><span class="blue">记忆里的展厅暗了下去，温特的声音从很远的地方传来。</span><br><br><</if>>'},
    {"c": "金库：加入烟雾入口，并让庄园主人返回 mod 地牢", "p": "Mansion Dungeon Vault", "f": '<<link [[离开|Mansion Dungeon]]>><</link>>\n<br>', "r": '<<if MO.isOwner()>>\n\t<<icon "avery-vault.png">><<link [[凝视金库深处的雾|Manor Dungeon Vault Smoke]]>><</link>>\n\t<br>\n\t<<link [[离开|Manor Dungeon]]>><</link>>\n<<else>>\n\t<<link [[离开|Mansion Dungeon]]>><</link>>\n<</if>>\n<br>'},
    {"c": "神殿：庄园卧室加装维戈浮雕选项", "p": "Temple Jordan", "f": '<<getouticon>><<link [[离开|Temple]]>><<endevent>><</link>>', "r": '<<if MO.isOwner() and ($temple_rank is "monk" or $temple_rank is "priest") and !MO.vigoRelief()>>\n\t<<templeicon "statue">><<link [[请求在庄园卧室加装天使浮雕|Manor Vigo Relief Ask]]>><</link>>\n\t<br>\n<</if>>\n<<getouticon>><<link [[离开|Temple]]>><<endevent>><</link>>'},
    {"c": "触手森林苏醒：未解锁水烟馆时的替代文本", "p": "Tentacle Forest Wake", "f": '你想起了水烟馆，并意识到你能感知两具躯体。一个在触手森林里，另一个正躺在垫子上。', "r": '<<if $hookah_state gte 1>>\n\t你想起了水烟馆，并意识到你能感知两具躯体。一个在触手森林里，另一个正躺在垫子上。\n<<else>>\n\t你意识到这似乎是通过某种幻觉让你的精神超脱于肉体独自来到这诡异的地方。你意识到你能感知两具躯体：一个在触手森林里，另一个正躺在垫子上。\n<</if>>'},
    {"c": "触手平原：从金库进入时返回金库", "p": "Tentacle Plains", "f": '\t<<if $tentnorth is 0 and $tenteast is 0>>\n\t\t<<if $tentacleEntrance is "mirror">>', "r": '\t<<if $tentnorth is 0 and $tenteast is 0>>\n\t\t<<if $tentacleEntrance is "vault">>\n\t\t\t金库的金属门在雾里若隐若现。\n\t\t\t<br>\n\t\t\t<<icon "avery-vault.png">><<link [[返回金库|Manor Dungeon Vault Wake Plains]]>><</link>>\n\t\t<<elseif $tentacleEntrance is "mirror">>'},
]
