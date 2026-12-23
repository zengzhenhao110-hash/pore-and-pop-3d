# Pore & Pop: 肌肤解压所 (3D)

<p align="center">
  <a href="https://zengzhenhao110-hash.github.io/pore-and-pop-3d/">
    <img src="https://img.shields.io/badge/%E2%96%B6%20%E7%AB%8B%E5%8D%B3%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-Play%20Now-f0c28b?style=for-the-badge&labelColor=1b1615" alt="立即在线试玩" height="48" />
  </a>
</p>

<p align="center">
  <b>👉 点击上方按钮，或直接打开：<a href="https://zengzhenhao110-hash.github.io/pore-and-pop-3d/">https://zengzhenhao110-hash.github.io/pore-and-pop-3d/</a></b><br/>
  无需下载安装，电脑浏览器（推荐 Chrome / Edge）打开即玩，建议开启声音体验 ASMR 音效。
</p>

## 🎮 操作说明

| 操作 | 说明 |
| :--- | :--- |
| 点击「开启补光灯」 | 顾客入座后开启环形灯，进入全脸观察 |
| 鼠标拖拽 | 旋转视角观察面部 |
| 点击面部高光圈 / 下方分区 | 微距推镜进入护理 |
| 按住痘痘 | 蓄力挤压，松手前满蓄力即爆破 |
| `1` / `2` / `3` | 切换 指腹 / 粉刺针 / 棉签 |
| 右键拖拽 · 滚轮 | 微调视角 · 缩放 |
| 底部角色栏 | 切换 5 位抽象潮玩顾客 |

一款基于 **Three.js + Web Audio API** 打造的 3D 护肤诊所解压体验原型：包含 5 位外形、穿搭、肤质、物理阻尼与音效完全独立的顾客角色、治愈系美容诊所空间、电影级运镜、第一人称黑手套双手交互与全程序化 ASMR 音效。

## 核心亮点

- **5 位抽象雕塑 × 潮玩艺术风角色**（`src/characters/presets.js` + `builder.js`）：
  1. **青春少年（躁动波普风）**：前倾倒梯形棱角头、不对称发光圆盘眼、折线鼻、悬浮几何三角锥电光碎片发型。
  2. **精致女性（极简美术馆风）**：修长鹅蛋切面雕塑 + 天鹅颈、金属弧线眼睫、釉面红唇、莫比乌斯环发髻与悬浮珍珠。
  3. **硬汉大叔（粗犷立体派）**：低多边形岩石切面方头、深陷矩形眼眶、几何块状胡须、阶梯状顶部块面。
  4. **深肤色青年（先锋时尚雕塑）**：锋利颧骨非对称头像、镜面银窄缝眼、放射状金属图腾柱脏辫。
  5. **软萌孩童（Q版黏土几何风）**：麻薯水滴大头、外凸腮红鼓包、纽扣眼、歪戴明黄几何叶片圆盘帽。
- **夸张抽象表情反馈**：蓄力时头型向挤压点收缩、大小眼眯眼、眉毛拧成倒八字；爆破瞬间五官弹开、悬浮发型与配饰剧烈弹跳归位。
- **治愈系诊所场景**（`src/scene/clinic.js`）：竖条橡木格栅、微水泥墙面、极简护肤发光灯箱画、曲线真皮电动美容躺椅、双层镀铬滚轮护理推车（滴管精华液、棉签罐、酒精棉片盒、卷毛巾）与可开启环形补光灯。
- **第一人称双手与微距物理**（`src/interaction/`）：佩戴哑光黑丁腈手套的纤细双手（支持 `1 指腹 / 2 粉刺针 / 3 棉签`），空闲自动退边、挤压时手掌半透明防遮挡、眼部安全区保护，实时驱动面部凹陷、缺血泛白与液滴/条状黑头挤出。
- **100% 程序化 ASMR 音效**（`src/audio/asmr.js`）：Web Audio API 实时合成门铃、脚步、躺椅液压声、蓄力摩擦、定制爆破音、棉签擦拭与治愈叮咚和弦。

## 本地运行

### 方式一：Windows 零依赖一键启动（无需安装 Node.js）
直接双击根目录的 **`启动本地服务.bat`**，系统会自动启动本地 HTTP 服务并在浏览器打开游戏。

### 方式二：Vite 标准开发模式（需 Node.js 18+）
```bash
npm install
npm run dev
```

## 一键部署到 GitHub Pages

1. 将本目录推送至 GitHub 仓库的 `main` 分支。
2. 在仓库 `Settings -> Pages -> Build and deployment` 中，将 **Source** 选择为 **`GitHub Actions`**。
3. 每次推送代码后，`.github/workflows/deploy.yml` 会自动执行 `npm run build` 并部署到 GitHub Pages。
