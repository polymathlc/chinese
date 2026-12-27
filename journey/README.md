# 《西游记：孙悟空正传》 (Journey to the West: Wukong's Chronicle)

## 3D 西游 · Local Wukong build

From the **repository root**, run `python3 tools/serve-journey.py` and open [Journey](http://127.0.0.1:8765/journey/). Choose Wukong and start the campaign. The title art is unchanged. The 3D view starts on the battlefield. No build or package installation is required.

- Move with WASD or the arrows. Aim with the pointer. Hold left click to chain an arc, a sweep and a jumping slam. Space or Shift dodges.
- Press **X** or tap **伸棍突刺 / Extend staff** for a piercing thrust with a 1.8-second cooldown. The button targets the nearest enemy when the stick is released. The training staff has shorter reach. Defeating the chapter 18 boss grants the full Jingubang.
- **Q** throws and recalls the staff. **E** summons clones. **C** opens the combo list. Scroll to zoom. **Esc** pauses. Touch players use the stick and action buttons.
- **R** or **F** activates the selected beast form. **E** then casts that form's spell for 45 Qi. In Erlang's campaign, **R** triggers manifestation, **Q** fires the eye lance, right click commands the hound and **E** casts the judgment array.
- Clear a wave and walk into a reward gate. Each quiz gate still asks three Chinese questions. Answers determine healing and reward upgrades. The game saves progress at chapter checkpoints. Built-in practice does not enter the leaderboard.

The angled WebGL2 camera, lighting, 3D battlefield, model rig and enemy rendering live in `sage/`. The game still runs its existing simulation on a flat arena. Both campaigns use this view. The 34 Journey bosses and five Fengshen bosses, clones, Erlang, his hound and all five transformations use articulated, instanced geometry. The original timers and collision rules drive attack poses, projectile paths, warnings and spell effects. Story illustrations, dialogue, the traveling merchant, gates, some particles, labels, HUD and quizzes continue to use the original canvas or HTML. Sustained slow frames reduce render resolution and disable cast shadows. [Classic view](http://127.0.0.1:8765/journey/?view=classic) is also the fallback on browsers without WebGL2.

### Wukong combat and run choices

Hold left click for combos, or Alt-click the ground to move and Alt-click a foe to chase and attack. Movement, manual attacks, dodging or pausing cancels pursuit. The first hit of each melee swing grants 8 Qi. Dodge an incoming hit in the first 0.15 seconds to gain 12 Qi and charge your guardian. The staff arts use the same Qi as clones and beast spells. Press **V** or tap the scroll icon to pause, inspect costs and review your build. The three staff skills are available in Wukong's usual form, including the training staff before chapter 18.

| Key | Art | Qi | Cooldown | Effect |
|---|---|---:|---:|---|
| 2 | 摄妖诀 · Vortex | 15 | 7 s | After 0.22 s, pull up to 12 nearby foes into melee range over 0.41 s. |
| 3 | 震山击 · Quake | 20 | 8 s | After 0.38 s, stun ordinary foes for 2 s and elites for 1 s. |
| 1 | 旋风棍 · Whirlwind | 30 | 4.5 s | Move at 82% speed and hit six times at 0.2 s intervals. Dodge to cancel. |
| 4 | 葫芦 · Gourd | 0 | 5 s | Restore 25% max health. Begin with one drink. Earn one per six kills and one at the midpoint of each boss encounter. Hold up to two. |

Pull and Quake interrupt regular attacks. Either exposes bosses for three seconds while their original attacks continue. Stunned and exposed targets take 30% more damage. Try **2 → 3 → 1** in a crowd. Against bosses, alternating Vortex and Quake during exposure renews it for four seconds. Save a dodge for the counterattack.

On the standard Journey, bosses recover between attacks and change their patterns below half health. Large single hits have diminishing returns against bosses and elites. In a boss room one hit costs at most 33% of max HP with the training staff and 45% with Jingubang, before defenses. The three rhino kings share one health bar and one midpoint refill. The Buddha trial ends at half health and awards the drink at 75%. You can drink after a clear before entering a gate. Step off a gate that appeared underfoot before entering it.

The standard Wukong campaign keeps every earned rank in the checkpoint. Offensive ranks give smaller increases above 16, and secondary effects that multiply an upgraded hit taper above 5. Starting in chapter 13, staff practice covers 60% of the gap if your attack rank is below one fifth of the chapter number. Starting in chapter 33, boss volleys deal 5% of the portion of max HP above ten base hits as extra damage. These changes leave the saved numbers intact.

From chapter 2, one enemy in a normal Wukong room wears a crown. Dodge the Scorcher's fire circle or the Stormcaller's eight shots. Break a Bulwark's protection by pulling, stunning or knocking it down. Pick up the peach to recover 8% max health and 20 Qi. Every three successive elite rooms include all three variants in seeded order. Restoring a checkpoint reproduces the affix and scroll choices for that build.

After the quizzes in chapters 1, 4, 7 and every third chapter thereafter, choose a scroll before claiming the gate reward. The highlighted card is the default. Use Tab or Shift+Tab to reach a card, press Enter or Space to select it, then activate the reward button to claim. A perfect quiz adds a fourth option. Fifteen scrolls can each reach rank three. Opening picks include offense and sustain. Later drafts offer both a known and an unlearned scroll whenever possible. Thunderclap strengthens Quake, Gathering Winds refunds Qi on a group pull, Last Ember improves finishing damage and Morning Dew shortens the gourd cooldown. Skills, protection, resource generation, healing and transformation damage can improve independently. The seed and ranks are in the chapter checkpoint. A new journey resets the scrolls. Existing saves start with no scroll ranks. Erlang retains his own skill system.

### Save compatibility during rollback

Save & Exit stores the start of the current chapter in the existing browser checkpoint, `havocInHeavenRunCheckpointV1`. The checkpoint belongs to the browser profile and origin. Teacher sign-in controls quiz attribution. It does not create a private save slot. Use separate browser profiles for separate campaigns on a shared device.

The patched build keeps `run.staffArts` and writes a second copy of the draft seed, scroll ranks and mode in the same save. The deployed revision `5e44c77` drops the first field but preserves numeric entries under `player.boonLevels`. Keys starting with `@journey/staff/v1/` are reserved for this purpose and stripped before the patched build uses the boon ledger. The old build ignores those entries. New runs clear both copies together.

Opening the patched build protects existing RC1 scrolls at the title without changing the save date. If the title reports a backup failure, keep the original profile and retry with writable storage before downgrading. To recover after playing the older build, open this patched version on the same origin and choose Continue. The game restores missing scroll data from that checkpoint only. A present modern field wins, including an empty build. An old checkpoint without either copy earns its first scroll through normal play.

Before a rollback, close other game tabs and keep a local profile backup. Return directly from the old release to this patched build. Unpatched RC1 cannot recover missing scrolls. No scrolls accrue during old-version play. Cleared storage, a replaced save, a fresh journey, failed writes, an old tab that overwrites progress, or scrolls lost before protection require an independent backup. The compatibility copy does not protect against unrelated changes to how a future game writes saves.

### Model and testing

The source asset is `Sun_Wukong_Great_Sage/Sage_Textured.glb`, built from `Source/Sage.sculta` and `Source/finish.cjs`. The original sculpture has no rig. The converter removes the display stand, simplifies geometry, samples individual fur strands, packs the color maps and groups pieces for runtime joints. The browser uses the existing atlas tile order to distinguish metal, fabric and fur. Keep the tile IDs in `sage/regalia.js` in sync with the packer when repacking. That module also animates the crown feathers and waist panels. `sage/forge.js` provides fallback surfaces for enemies. `sage/stride.js` fits the packed sculpture to its longer limbs, separates each boot at the ankle and shares the stride curve with the enemies. Its offsets depend on the revised sculpture and its bind pose. If the mesh changes, inspect the boot seams and run the sole-contact test in the Sage browser suite. Ship all three modules with the rest of `sage/`. The full GLB is not needed by the browser. Three.js r186 is bundled locally with its MIT license.

To rebuild only the character assets with existing Three.js and Sharp packages, run `node tools/pack-sage.mjs /path/to/Sage_Textured.glb /path/to/three /path/to/sharp`. The final two arguments are optional when both packages resolve locally.

Run `node --test tools/journey-{quiz,board,combat}-tests.mjs` in Bash or Zsh. With the local server running, run `node tools/journey-sage-browser-tests.mjs`, `node tools/journey-myth-browser-tests.mjs` and `node tools/journey-staff-browser-tests.mjs` with installed Playwright and Chrome. The second suite stages each boss chapter, checks all form spells, samples attack patterns and tests the chapter 32 story trigger and chapter 96 decision through the next quiz and reward. Set `PLAYWRIGHT_MODULE` to the Playwright entry file if needed. Set `JOURNEY_SCREENSHOTS` to an output directory to save captures. Browser tests block remote requests, use temporary browser profiles and exercise real game code with controlled enemy placements. The staff suite also clears the actual first wave with scripted inputs and verifies scroll choice, save/restore, elites, touch controls and boss resistance. Performance samples use the live animation loop.

### Combat audio

A gesture unlocks Web Audio. The title and pause menu share saved sound and volume controls. Pause, mute, page visibility and zero volume gate the mix. No audio recordings, sample downloads, external generators or model weights are required.

#### Sound sources

- `staff-foley.js` builds three stereo variations each for staff swishes, armor contacts, ground slams and charge rises. The code generates them from local noise, oscillator phases, a changing filter and a sequence of tiny impacts. No recorded waveforms or features extracted from recordings enter the generator. It uses its own random sequence and caches the 12 possible 24 kHz buffers on first use (1,221,120 bytes of PCM when full).
- `impact-audio.js` contains the mix, original synthesized drums, metal resonances, creature calls, weather, spells and feedback. It keeps the last five of its 16 transient voices for player contacts. Ambience and guardian instruments in `nano-audio.js` remain separate. The shared limiter feeds the saved master volume.
- Combat actions control timing. Windup follows the attack duration, a miss only plays the swing and confirmed hits come from the contact resolver. Whirlwind uses a quieter impact for each pulse.
- If the staff generator is unavailable, the base mixer plays simpler synthesized instruments. If the mixer or its waveshaper fails, Nano supplies feedback when a usable audio context is available. Gameplay can run silently.

Run `node tools/journey-audio-browser-tests.mjs` with the local Playwright setup used by the other browser suites. The test observes only the game master using an AudioWorklet on localhost. It does not access a microphone.

### Sculta cast

The archer and patrols originally used procedural shapes in `sage/creatures.js` and `sage/forge.js`. The story, transformation and summon profiles live in `sage/myths.js`. Those rigs still drive local joint matrices. The normal 3D path now instances the meshes and embedded texture from `sage/cast.glb`. The loader in `sage/cast.js` supports only the packed format written by `tools/sculta/finish.py`. Missing cast data falls back to the built-in meshes. A missing Wukong pack falls back to classic. The staff runtime is inline in `index.html` so both modes have the same checkpoint and skill logic even offline.

Build from the repository root with Sculta 0.5.1, Python and Pillow. Set SCULTA_CLI to the installed sculta.mjs. Use a temporary folder for the intermediates.

```sh
work=$(mktemp -d)
node "$SCULTA_CLI" eval --scene --strict --out "$work/raw.glb" tools/sculta/cast.sculta
python3 tools/sculta/finish.py "$work/raw.glb" journey/sage/cast.glb
```

The 27 source parts use joint-local coordinates. The finishing pass assigns UVs and paints a seeded 960×960 atlas with 25 padded tiles. The stage adds exposed brass and rim light in the shader. The cast loader checks the required parts before use so an older cached pack falls back to the built-in meshes. Keep `sage/vestments.js` with the other modules. It provides joint-local faces, clothes and regalia for the story rigs. `sage/creatures.js` selects cloth, alloy and wet finishes, and poses the archer's bow from the combat state. These renderers never advance the attack clock.

When editing gait, run the cast suite below. It samples planted feet during a straight approach at 128 units per second on the archer, monkey, warden, Erlang and Bull Demon King. Keep the order of the boot or hoof instances in sync with the test. Check turns and wind-ups visually as well.

Regenerate the static assets below only for inspection or editing. With a local server, JOURNEY_URL pointing to the game and Playwright configured, capture both patrol and story transforms. The final optional exporter also needs NumPy.

```sh
CAST_POSES="$work/poses.json" node tools/journey-cast-browser-tests.mjs
python3 tools/sculta/poses.py journey/sage/cast.glb "$work/poses.json" "$work/actors"
python3 tools/sculta/actors.py journey/sage/cast.glb "$work/poses.json" "$work/cast.glb"
python3 tools/sculta/actors.py journey/sage/cast.glb "$work/poses.json" "$work/archer.glb" mountain_archer
```

Each editable .sculta scene embeds the part definitions and the resting transforms as affine cages. Apply reusable geometry edits to cast.sculta and pose edits to the rigs. The GLB exports have static scenes, one per ID. Metallic and roughness values approximate the stage highlights under viewer lighting. The game animates the joint-local parts directly. Hoops and luminous effects remain renderer effects. No per-enemy asset downloads.

Run `node tools/journey-touch-browser-tests.mjs` for offline touch, classic startup and checkpoint checks. Optional `TEST_WEB_FONTS=1` adds a pass allowing Google Fonts GET requests before the blocked-font pass. All classroom services remain blocked. Teacher diagram blocks should include an accurate alt, altText, description or caption. Pasted images should carry alt text. A missing description is announced. The game cannot infer visual content from a teacher URL.

### Local balance checks

Use the same Chrome and Playwright setup as above. These checks use throwaway profiles and block external requests.

- `node tools/journey-bank-browser-tests.mjs` exercises offline startup, a permitted local fixture followed by a denied reload, and sign-out during a pending read. It checks three-question gates, healing, reward amounts and zero writes for built-in rounds.
- `node tools/journey-rollback-browser-tests.mjs` uses an isolated local profile and the historical Git objects `5e44c77` and `8a76df6`. Run in a checkout containing both commits with the patched game served locally. It covers title migration, quota failure, legacy combat and quiz rewards, two old saves, recovery, new runs and New Game Plus. It makes no remote requests.
- `node tools/journey-run-browser-tests.mjs` checks five seeds across all scroll picks, crown rotation, version 1 saves, gourd limits, freeze immunity, the kings' health bar and gate re-entry.
- `node tools/journey-balance-tests.mjs` runs staged 30 Hz trials with the production game loop and GPU draws skipped. It checks a 15-chapter sample by default. Override `CHAPTERS`, `STYLES=chain,spin,basic`, `GEAR=regular,lean` and `SEEDS=921,147,375` for other comparisons. Each output row is JSON. A timeout means the encounter exceeded 75 simulated seconds.
- `REQUIRE_CLEAR=1 GEAR=lean,regular CHAPTERS=18,67 SEEDS=921,147,375,1,24,68,333,1024,1429,3698,12007,45021 node tools/journey-balance-tests.mjs` fails on any miss in the 48 Dragon King and Nine-Headed Beast trials.
- `LINKED=99 SCORE=2 SEEDS=147 node tools/journey-balance-tests.mjs` carries the same character through to the chapter 100 ending. It prefers hearts and attack boons, answers two out of three questions at each gate, selects mercy and checks the victory unlocks. It skips presentation delays. The isolated trials instead start each encounter at full health with a constructed build.

一款基于 HTML5 Canvas + Web Audio API 打造的《西游记》神魔动作肉鸽（Roguelite）网页游戏。完整 100 章连续推进，从花果山、大闹天宫一路写到灵山成佛；包含中英双语、显式开局教学、五种真身、觉醒、持久化神通树、桌面与触屏操作、暂停和低动态效果适配。

---

## 🎮 快速开始 (How to Play)

### 方法一：本地游玩 (Local Browser)
Windows 用户请直接双击 `PLAY_GAME.bat`，等待浏览器打开后点击“完整西游”，再用 WASD 移动。启动器窗口需在游玩期间保持开启。

也可在项目目录手动运行 `python -m http.server 8765`，然后打开 `http://127.0.0.1:8765/`。不建议直接双击 `index.html`：部分浏览器会限制 `file://` 页面的本地存档或输入初始化。游戏现在会安全降级为临时内存存档，但通过本地服务器启动才能稳定保留永久神通进度。

### 方法二：GitHub Pages 网页托管 (GitHub Pages Deployment)
1. 将本项目推送到你的 GitHub 仓库。
2. 进入仓库的 **Settings** -> **Pages**。
3. 在 **Build and deployment** 下将 **Branch** 设置为 `main`（或 `master`），目录选择 `/ (root)`，点击 **Save**。
4. 稍等片刻，即可通过 GitHub 提供的公开网址直接在线畅玩！

---

## ⚔️ 操控指南 (Controls)

| 按键 | 动作 | 说明 |
| :--- | :--- | :--- |
| **W / A / S / D** 或 **方向键** | 身法移动 | 齐天大圣移动，身形随光标精准转向 |
| **鼠标左键** | 棍法三连击 | 前期使用花果山石棍；击败东海龙王后取得一万三千五百斤如意金箍棒，并真实提升伤害与范围 |
| **鼠标右键** 或 **Q** | 如意飞棒 | 将高速旋转的如意棒掷出；去程与回程各自命中，最终飞回悟空手中 |
| **E 键** | 吹毛成兵 | 消耗真气唤出猴王分身协同作战 |
| **空格键** 或 **Shift** | 筋斗云瞬移闪避 | 一个筋斗十万八千里，穿梭敌阵并触发身法神通 |
| **R 键** 或 **F 键** | 七十二变·真身 | 启用当前装备的苍龙、白虎、大鹏、巨猿或玄武真身；持续时间结束后自动还原 |
| **G 键** | 大闹天宫·觉醒 | 觉醒槽蓄满后释放十秒齐天神威，强化伤害、范围与身法 |
| **Esc** | 暂停 / 继续 | 打开暂停菜单，可静音、重新开始或返回天宫门前 |
| **📜 七十二变** | 地煞神通谱 | 消耗功德灵砂参悟石猴金身、火眼金睛与不灭法躯 |
| **☯ 因果善恶** | 永久阵营神通树 | 查看 −100 至 +100 因果平衡，并投资善、恶或中道的 36 项神通 |
| **📖 伏魔录** | 西游万神图鉴 | 查看三界十大仙圣与一百零八式神通妙法 |

窄屏与触屏设备会自动显示虚拟摇杆及攻击、闪避、神通、法阵、真身和觉醒按钮。

神通树支持拖拽平移、单击选择和双击直接投资。神木节点、装备真身、功德灵砂以及“斗战本能”等永久被动都会立即保存到浏览器；死亡、重新开局和关闭页面不会清除。当前存档内容版本为 6，并继续使用稳定的 `havocInHeavenMetaV3` 浏览器键，方便兼容旧存档及后续接入云端账户同步。

每场剧情首领战都以“伏地未死”结束并暂停战斗，随后提供符合原著情节的善、恶、中道三种非致死处置。善行使因果 +1，恶行通过吸收真炁或贪取宝物使因果 −1，中道不移动；这个分数跨周目永久累积。善树偏向护甲、减伤、圣光与复苏，恶树偏向伤害、攻速、吸血与幽冥爆发，中道在接近零点时提供较弱但全面的混合效果。已购买等级永不删除；当因果越过门槛时，只会休眠，回到所需阵营后会自动恢复。

普通攻击神通采用“接管不清零”规则：新仙圣的普攻会替换神效与颜色，但继承已有蟠桃修为并自动再升一重。蟠桃界面会明确显示三连击的伤害变化，商店购买蟠桃后不再被商店重新覆盖。

全部 41 项仙圣赐福都有独立的玩法挂钩与可见反馈。鲁班“神机木鸢”会实际绕行、锁敌、发射追踪霹雳弹并范围爆炸；牛魔王“铁躯”显示带角铁甲、独立护甲数值和八秒未受击后的完整回复。六种法阵分别实现齿轮反弹、天眼增伤、莲台治疗、乾坤圈连锁、八卦炉灼烧与归墟吸附；三种身法分别实现雷击、玉露盾与风火轨迹。测试会逐项比对赐福定义、玩法实现和视觉反馈，新增纯文字占位赐福会直接令构建测试失败。

五种真身现在各自使用专属 7 帧攻击序列与完整战斗循环：苍龙连锁引雷、白虎高速流血、大鹏风刃游击、魔猿霸体重拳、玄武减伤回复。仙圣普攻赐福只作为第二层神效，不会再覆盖真身的攻击身份。

七十二变神木的 71 项真身与分支节点不再提供笼统的常驻“通用精通”。每项技巧只在装备并开启对应真身后生效，并明确挂接在变身启动、普通攻击、飞棒特殊、E 键真身法术、闪避、受击、击败敌人或持续光环之一。五种 E 法术分别是苍龙“潜渊雷雨”、白虎“虎啸撼岳”、大鹏“天罡神风”、巨猿“擎天怒砸”和玄武“幽通九泉”；技能触发会显示小型动态神通印、元素法阵、多段冲击或专属羽刃，离开变身后全部休眠。真正需要跨形态永久生效的成长仍由下方四行“永久被动修行”承担。

---

## 👹 100 章孙悟空正传 (Story Campaign)

标题界面只提供一条第 1–100 章的完整西游。第 65 章结束后会直接进入第 66 章，保留本局取得的金箍棒、神通、仙圣赐福、武器重铸与蟠桃修为，不再重置或返回标题。

- **第 1–5 章**：花果山群猴试艺，老猿寨主守山巅。
- **第 6–12 章**：登昆仑玉虚宫；元始天尊让玩家亲选十八斗战、三十六天罡或七十二地煞变化，并以门人和天尊亲试传法。
- **第 13–19 章**：闯东海龙宫、战东海龙王，取得会随心伸缩的如意金箍棒。
- **第 20–32 章**：大闹天宫，依次战哪吒、四大天王、二郎神与如来。佛祖降至半血即以五指化山镇住悟空。
- **第 33 章**：唐三藏揭下金帖，师徒开始西行。
- **第 36 / 40 章**：高老庄战猪八戒、流沙河战沙悟净，败而成友。
- **第 45 / 50 章**：白虎岭三打白骨精，盘丝洞破蜘蛛女王七情蛛阵。
- **第 55 / 60 / 65 章**：积雷山战牛魔王、火云洞战红孩儿、翠云山战铁扇公主，借扇平息火焰山。

- **第 66–72 章**：祭赛国追佛宝、碧波潭战九头虫；荆棘岭论诗心，再破黄眉小雷音与七绝山红鳞巨蟒。
- **第 73–77 章**：朱紫国悬丝诊脉，智盗紫金铃战赛太岁，并在黄花观破百眼魔君毒日阵。
- **第 78–82 章**：闯狮驼岭三关，分别战青狮、黄牙白象与金翅大鹏，解救万妖之国囚民。
- **第 83–90 章**：比丘国救千童、灭法国一夜剃城、无底洞寻唐僧，再破隐雾山南山大王假首迷局。
- **第 91–96 章**：玉华州传授三王子武艺，夺回三件神兵；竹节山战黄狮与九灵元圣，金平府同时迎战辟寒、辟暑、辟尘三犀王。
- **第 97–100 章**：天竺国识破玉兔假公主，经凌云渡取得真经、补足八十一难，回到灵山受封斗战胜佛。

全线使用 27 张独立生成式场景和 36 名剧情角色的 252 个状态帧。关键首领与转折提供可逐句推进的中英双向对白；对白和奖励选择期间都会锁住完整战斗模拟。

---

## 🛠️ 项目文件结构 (Files)

- `index.html` 包含主游戏逻辑、108 式神通和音效合成器。部署时请保留同目录的 `combat-*.js`、`combat-*.css`、`assets_webp/` 和 `guardians/`。
- `generate_complete_game.py`：构建与编译游戏主文件的 Python 脚本
- `package_all_clean_sheets.py`：清理、校验并重新打包精灵图与生成式美术
- `assets_webp/`：包含所有高清 WebP 游戏原画与精灵图切片
- `test_game.py`：结构、资源网格与关键玩法回归测试
- `browser_campaign_smoke.js`：通过浏览器调试协议实测关键剧情跳转、奖励、半血佛祖转场与控制台错误


---

## 🐒 闯关问答 · The between-rounds question gate (Polymath Chinese Portal)

This copy of the game lives inside the Polymath **Chinese Learning Portal**
(`polymathlc/chinese`), and it has one thing the original does not.

Clear a chamber, three gates open — and stepping into one now asks **three
short Chinese questions** before it hands the reward over.

| | |
| :--- | :--- |
| **Every right answer** | +10 health, at once |
| **3 right** | the reward arrives 3 ranks better |
| **2 right** | 2 ranks better |
| **1 right** | 1 rank better |
| **0 right** | the ordinary reward — the gate never punishes, it only pays |

"Better" means what it says at each gate: a divine boon comes in already
advanced, a celestial peach raises the rank by that many more, and the
pavilion / ginseng fruit / merit sand gates each pay more.

**The questions are your teacher's own.** They are read live out of the
portal's question bank next door, and only the SHORT ones are ever asked —
never a comprehension passage, a cloze or an editing passage: you answer these
standing in a doorway with a horde on the other side. Signed out, offline, or
with nothing short enough in the bank, the gate falls back to a built-in
practice set, and the card always says which of the two a question came from.

Only **short, standalone** questions are ever asked — never a comprehension
question, a cloze, a listening or an oral one. A question that refers to a
passage you cannot see is not a question you can answer standing in a doorway.


Answering a bank question is recorded in the portal's usage tracker under
**Journey to the West**, exactly like any other practice mode.


### 🏆 The leaderboard

Questions answered at the gates go on the portal's **Journey Board** — the 🏆
link in the sidebar next door. **The top three each month win a $10 voucher.**

It ranks on the **number of questions you answer right** at the gates, and on
nothing else. Your accuracy and the furthest chapter you have reached are shown
beside your name; they break a tie and decide nothing else.

Only questions from your teacher's bank count — the built-in practice ones
never do.

## Hero Combat Arts — v1.1.0 / 英雄战技

Open **Hero Combat Arts** from the title or pause menu. Wukong and Erlang each
have three persistent branches, with three ranks and one equipped art at a time.
The first branch is free; the others cost 12 Merit to learn. Advancing costs
24 and 40 Merit. Purchases and the remaining Merit share the existing save.

- **Wukong:** Stone-Sun Rhythm rewards three confirmed swings, Returning Comet
  connects a successful staff return to a powered strike, and Monkey
  Constellation gives living hair clones homing support stars.
- **Erlang:** Sealbreaker Verdict consumes Third Eye brands with the spear,
  Hound-and-Spear Pact banks dodge credit from coordinated target strikes, and
  Mirror Thunderstep reflects up to three nearby ordinary enemy bolts during
  the first 0.35 seconds of a dodge. Credit becomes usable only as whole charges.

Chapter scenes gain light shafts and drifting motes; every transformation has
its own ground sigil. Bolts have directional cores, short trails and swept
collision so fast projectiles strike the first target only. Motion effects
respect reduced-motion settings, and new combat clocks stop during all pauses.

Sound controls now include saved volume and mute preferences. Existing sound
instruments are mixed through one volume control; individual arts/forms add
short distinctive motifs. Paused, muted, zero-volume and hidden tabs stay silent.
No new paid assets, APIs or AI calls are used. The language-specific question
bank, shadow-root quiz, question gates and leaderboard rules are unchanged.

Host the whole `journey/` directory so the game can load the combat modules and artwork.
Save format 7 retains the existing browser key and migrates older saves.

Checks: `node --test tools/journey-combat-tests.mjs`, the existing Journey quiz
and board tests, and `node tools/journey-combat-browser-tests.mjs` (Playwright).


## Guardian combat v1.2.0

Choose a Dragon, Tiger or Phoenix on the title screen or in the pause menu. Collect three dropped seals, land three separate melee attacks on a boss, or dodge just as an attack connects. Your next melee hit activates your guardian.

| Guardian | Charged strike |
| --- | --- |
| Dragon | Lightning jumps between nearby enemies. |
| Tiger | Deal double damage and recover a dodge charge. |
| Phoenix | Gain a shield and recover Qi. |

Each guardian has three permanent upgrades, costing 24, 48 and 80 Merit in order. The transformation tree also lets you zoom, centre a node and jump to its prerequisites.

Watch the Mist Fox’s three dotted firing lines and the Ember Boar’s charge lane. Both commit to the direction they advertise. On a touchscreen, hold Attack and release the movement stick to aim at the nearest foe.
