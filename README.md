# 期末续命站 · 数仓 / 数据库 / 大数据 / 数据结构

四门课程的刷题网页（类似“驾考宝典”）：先选课程，再做题 → 即时判分 → 答错看正确答案和知识点 → 错题自动进错题本 → 专门刷错题。手机、电脑浏览器都能用。

四门课程的题库、进度、错题本**完全独立**；界面配色也不同（DW 靛紫 / DB 青蓝 / BD 琥珀橙 / DS 紫罗兰），顶部“课程”按钮或课程首页的“切换课程”可随时切换。

## 功能

- **顺序刷题 / 随机练习**：按章节或题型筛选，也可以全部混合。
- **即时判分**：单选、多选、判断、填空提交后立刻显示对错；答错弹出正确答案、解析和本章知识点。
- **主观题**：简答、综合、设计、讨论题提交后显示参考答案，自己点“答对 / 答错”自评；题库未提供答案的题目同样走自评。
- **错题本**：答错的题自动收录并计数；重刷答对后标记“已订正”；可只看未订正的错题、一键清空。
- **统计**：已答题数、正确率、错题数，以及每章掌握进度。
- **浏览题库**：按章节查看当前课程全部题目。
- **其他**：答题卡、上一题/下一题、自动下一题开关、深色模式、答题记录导出/导入备份。
- **摸鱼一下**（彩蛋页，与考试无关）：「今天吃什么」大转盘、该不该翘课抽签、期末成绩预测、早八生存指数、请假理由生成器、脱单概率，外加一张投喂作者的收款码。

## 内容

- 电商数据仓库设计（DW）：120 题 —— 单选 84、多选 28、填空 2、简答 2、课堂讨论 4。
- 数据库原理（DB）：227 题 —— 单选 124、判断 54、填空 30、简答 10、综合 5、设计 4。
- 大数据分析（BD）：368 题 —— 单选 180、多选 78、判断 89、简答 9、讨论 7、综合 4、设计 1。
- 数据结构（DS）：291 题 —— 单选 146、判断 40、填空 47、简答 33、综合 19、算法设计 6。
  - 单选、判断、单空填空**自动判分**；多空填空、简答、综合题、算法设计题给出**参考答案与解析**，提交后对照自评。
- 知识点按章节整理，答错时展示；主观题参考答案取自题库文末“参考答案”。

答题记录保存在浏览器本地（localStorage），不需要账号、不上传服务器。

## 本地打开

直接双击 `index.html` 即可（纯静态页面，无需服务器）。
如果浏览器对本地文件有限制，也可以在 `web` 目录运行：

```powershell
python -m http.server 8765
```

然后访问 http://localhost:8765 。

## 让别人访问（部署方案）

推荐顺序：先免费，再按需要升级。

1. **免费静态托管（推荐）：GitHub Pages / Cloudflare Pages / Netlify / Vercel**
   - 把 `web` 目录里的文件上传到一个仓库，开启 Pages 即可得到一个公网网址。
   - 免费、HTTPS、无需服务器运维；访问量大也基本够用。
   - 最快的方式：Cloudflare Pages 或 Netlify 直接拖拽 `web` 文件夹（去掉 `source.docx` 也行）。
2. **局域网分享（无需外网）**：`python -m http.server 8765`，同一 Wi-Fi 下用 `http://本机IP:8765` 访问。
3. **云服务器（仅在需要时）**：如果以后要做多用户账号、服务端同步错题等功能，再考虑阿里云/腾讯云轻量服务器，用 Nginx 托管静态文件即可。

> 注意：目前记录只存在各人自己的浏览器里，换设备或清缓存会丢失；可用“统计 → 导出备份”保存。若需要多人共享、云端同步错题，需要再加后端。

## 目录结构

```
web/
  index.html            页面入口
  style.css             样式（响应式，适配手机/电脑，四课主题）
  app.js                刷题逻辑（多课程独立进度）
  data/questions.js     电商数据仓库设计 120 题
  data/knowledge.js     DW 章节知识点 + 主观题参考答案
  data/db-questions.js  数据库原理 227 题 + 知识点 + 参考答案
  data/bigdata-questions.js  大数据分析 368 题 + 知识点 + 参考答案
  data/ds-questions.js  数据结构 291 题 + 知识点 + 参考答案与解析
  assets/reward-qr.png  “摸鱼一下”页的微信收款码（缺失时页面显示占位）
  source.docx           原始题库（题库更新时用于核对）
tools/
  parse_docx.py         从 docx 重新生成 questions.js
  parse_db.py           从数据库原理题库 docx/pdf 重新生成 db-questions.js
  parse_bigdata.py      从大数据分析题库 docx 重新生成 bigdata-questions.js
  parse_ds.py           从数据结构练习题 docx 重新生成 ds-questions.js
```

## 线上地址

- GitHub Pages：https://echoes-dan.github.io/shuati/ （仓库：https://github.com/Echoes-dan/shuati ）

`deploy/` 目录就是发布到线上的内容（不含 `source.docx`）。修改题目或界面后，在项目根目录执行：

```powershell
Copy-Item web\index.html,web\style.css,web\app.js deploy\ -Force
Copy-Item web\data\* deploy\data\ -Force
Copy-Item web\assets\* deploy\assets\ -Force
git -C deploy add -A
git -C deploy commit -m "update"
git -C deploy push
```

推送后 GitHub Pages 会自动重新发布（通常 1–2 分钟生效）。

## 题库更新

替换 `source.docx` 后，在项目根目录运行：

```powershell
python tools\parse_docx.py web\source.docx web\data\questions.js
```

（需要安装 `python-docx`：`pip install python-docx`）
