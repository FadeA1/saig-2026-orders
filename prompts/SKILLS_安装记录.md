# 两个审美/设计技能安装记录（2026-12-18 23:35）

## 装了什么

| 技能名 | 来源 | 版本 | 许可 | 干什么 |
|---|---|---|---|---|
| design-taste-frontend | github.com/Leonxlnx/taste-skill | 2.6.0 | MIT | 给 AI 页面加审美：先定风格方向（56 网站/20 仪表盘方向库），再写布局；自带 164 个文件（含 10 个 subskill、风格库、字体、离线检查脚本） |
| taste-copywriting | 同上 | 2.6.0 | MIT | 网页/界面文案：用普通话说清产品，少套话 |
| impeccable | github.com/pbakaus/impeccable | 4.13.16（引擎 0.1.51） | Apache 2.0 | 设计词汇表 + 检测器：polish / critique / audit / bolder 等命令；`impeccable detect` 扫 AI 味反模式（紫渐变、对比度不足、10px 小字等） |

## 装到了哪（3 个工具都有）

- DeepSeek Harness：`C:/Users/liush/.dsh/skills/`（原有 design-taste-frontend、impeccable；本次补装 taste-copywriting）
- Qoder 国际版：`C:/Users/liush/.qoder/skills/`（新建，3 个技能）
- Qoder 国内版：`C:/Users/liush/.qoder-cn/skills/`（新建，3 个技能）
- impeccable 的引擎二进制：`C:/Users/liush/.impeccable/bin/0.1.51/impeccable.exe`（已下载并校验）
- WorkBuddy：`C:/Users/liush/.workbuddy/skills/`（本次已补装 3 个技能，impeccable 内路径已改写为 `.workbuddy/skills`；需新会话生效）
- Qoder 国内版与 WorkBuddy 副本里 impeccable 的 `.qoder/skills` 路径引用已分别改写为 `.qoder-cn/skills`、`.workbuddy/skills`（共 22 个 md 文件）

## 会不会自动调用？

- **dsh：会自动加载但按需调用。** 每次会话把 `~/.dsh/skills/` 下的技能清单注入系统提示（原文：`A skill is a reusable set of task-specific instructions. The following skills are available in this session:`），模型自己判断该不该读 SKILL.md。
- **Qoder 国际版/国内版：装了不算自动生效。** `~/.qoder/skills/` 是用户级技能目录（SDK 里 `skillsDir = <configRoot>/skills`，国内版 configDirName 为 `.qoder-cn`），会话启动时 `skills.discover` 会扫；但 23:35 装完技能后旧会话的 `getSkillListingAttachments` 仍 count=0，**需要重启 Qoder / 新开会话**才会进技能清单，且是否触发仍由模型判断。
- **WorkBuddy**：技能清单在会话启动时注入，本会话看不到新装的三个，需新会话。
- 结论：**别赌自动触发，提示词里点名最稳**（`02_Qoder_写码.md` 第 4b 条、`03_dsh_验证挑刺.md` 第 3b 步、`PREP_*.md` 已写）。

## 冒烟测试（都通过）

1. `node ~/.dsh/skills/design-taste-frontend/scripts/style.mjs dashboard "校园互助带饭平台，A2A 智能体协商下单"`
   → 返回 8 个仪表盘风格方向：worktop / ledger-room / inline / folio / spotlight / proof / switchboard / directory
2. `~/.impeccable/bin/0.1.51/impeccable.exe detect <劣质页面>`
   → 抓到 3 个反模式：low-contrast（白字 #fff 在 #ec4899 渐变上 3.5:1）、undersized-ui-text（10px）、ai-color-palette（紫/粉渐变 = AI 味）

## 怎么用（在提示词里加一句就激活）

- Qoder 写码提示词（`02_Qoder_写码.md` 质量口径那段）末尾加：
  `界面上线前用 design-taste-frontend 定方向，再用 impeccable audit 扫一遍反模式，全过再交。`
- dsh 红队提示词（`03_dsh_验证挑刺.md` 第 3 步红队）加一句：
  `界面检查用 impeccable detect 扫 orders/<NN>/code/public 的 html，把 findings 写进 REDTEAM.md 的「界面与红线」节。`

## 注意

- 两个技能都要求 Node 22+ / 本地 Chrome 或 Edge（taste 的 browser check 用）；
- 不要把它们装进"公安离线单"的运行时：这两个技能只在**开发期**帮写界面，成品代码本身仍是零依赖 Node，不调用任何外部服务；
- impeccable 的 telemetry 默认可能联网取风格目录，可设 `IMPECCABLE_OFFLINE=1` 或 `npx impeccable telemetry off`（按需）。
