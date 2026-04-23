# Chaos Particles - 3D 粒子可视化系统

基于 React Three Fiber 的实时 3D 音频粒子可视化系统。语音识别文字、音乐歌词均可实时转化为粒子形态，配合情绪驱动的动态效果，打造沉浸式视听体验。

## ✨ 功能特性

- **粒子文字** — 输入文字自动转化为 50 万粒子构成的 3D 文字形态
- **ASR 语音识别** — 实时语音转文字，识别结果即时映射为粒子
- **音乐播放** — 对接网易云音乐，歌词逐行同步为粒子文字
- **音频驱动** — 麦克风/系统音频/音乐频率数据驱动粒子动画
- **情绪系统** — 6 种预设情绪，每种对应独特 Shader 动画
- **自定义配置** — 所有参数均可通过前端面板实时调节，支持保存/加载自定义情绪预设
- **鼠标交互** — 粒子响应鼠标位置产生排斥效果
- **视频表达模块** — 支持录屏/本地视频输入，含基线与 GPU 辅助处理模式
- **文字流式过渡** — ASR 与歌词更新时，文字粒子从当前形态平滑过渡到新形态，避免回球体爆炸切换

## 🆕 最近更新

- 新增视频表达配置项：`processingMode`（基线 / GPU 辅助）
- 视频表达面板新增 Shader 分层控制参数（层数、偏转距离、参与比例、纵深间距、偏转起始角）
- 优化文字模式切换链路：ASR/歌词新内容更新时采用流式迁移，观感更平滑

## 🖼️ 效果预览

![alt text](image.png)

## 🛠 技术栈

| 技术 | 用途 |
|------|------|
| React 19 + TypeScript | 前端框架 |
| React Three Fiber | 3D 渲染 |
| Three.js + 自定义 GLSL Shader | 粒子系统 |
| Zustand | 状态管理 |
| Web Audio API | 音频分析 |
| Vite | 构建工具 |
| Tailwind CSS | 样式 |

## 🚀 快速开始

### 环境要求

- Node.js 18+
- npm 或 yarn

### 一键启动（Windows）

双击 `start.bat` 即可，脚本会自动：
1. 检查并安装依赖
2. 询问是否启动网易云音乐 API
3. 启动开发服务器

### 手动启动

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

浏览器打开 `http://localhost:5173` 即可使用。

## ⚙️ 配置说明（ASR为可选配置，默认使用浏览器自带ASR服务）

所有配置项在 `.env` 文件中设置，修改后需重启开发服务器。

### ASR 语音识别配置（可选）

项目使用硅基流动（Silicon Flow）提供的云端 ASR 服务。

```env
# 硅基流动 API Key
# 获取地址: https://cloud.siliconflow.cn/
VITE_SILICON_FLOW_API_KEY=sk-xxxxxxxxxxxxxxxx

# ASR 模型（推荐 SenseVoiceSmall，支持中文）
VITE_SILICON_FLOW_MODEL=FunAudioLLM/SenseVoiceSmall
```

**获取 API Key 步骤：**
1. 访问 https://cloud.siliconflow.cn/ 注册账号
2. 进入控制台 → API Keys → 创建新 Key
3. 将 Key 填入 `.env` 的 `VITE_SILICON_FLOW_API_KEY`

### 网易云音乐 API 配置（可选）

音乐播放功能依赖 [NeteaseCloudMusicApi](https://github.com/Binaryify/NeteaseCloudMusicApi) 服务。

```env
# NeteaseCloudMusicApi 服务地址
VITE_NETEASE_API_URL=http://localhost:3000
```

**启动方式（任选其一）：**

```bash
# 方式1: npx 一键启动（无需下载，推荐）
npx NeteaseCloudMusicApi@latest

# 方式2: 克隆项目启动
git clone https://github.com/Binaryify/NeteaseCloudMusicApi.git
cd NeteaseCloudMusicApi
npm install
node app.js
```

启动后访问 `http://localhost:3000` 确认服务正常运行。

> 不启动此服务不影响其他功能，仅音乐播放器不可用。

## 🎮 使用指南

### 粒子文字

- 默认显示 "CHAOS PARTICLES"
- 通过 ASR 语音识别或音乐歌词自动更新
- 粒子从旧文字形态平滑过渡到新文字形态

### 语音识别

1. 点击左侧控制面板的 🎤 麦克风按钮
2. 首次使用需授权浏览器麦克风权限
3. 说话内容实时识别并显示为粒子文字
4. 支持选择 ASR 服务：浏览器内置 / 硅基流动云端

### 音乐播放

1. 确保已启动 NeteaseCloudMusicApi 服务
2. 点击左下角 🎵 音乐播放器按钮
3. 搜索歌曲 → 点击播放
4. 歌词自动同步为粒子文字，粒子随音乐节奏跳动

### 情绪切换

- 点击底部 ❤️ 情绪按钮打开情绪面板
- 6 种预设情绪对应不同粒子动画形态和颜色
- 支持保存自定义情绪预设（JSON 格式）

### 参数调节

右侧设置面板可实时调节：

| 分类 | 参数 |
|------|------|
| 粒子参数 | 粒子数量、文字/光晕比例、散射量、Z轴散布 |
| 颜色设置 | 文字颜色（HSL）、光晕颜色（HSL） |
| 光晕参数 | 光晕半径范围、Z轴扩散、粒子大小 |
| Bloom 效果 | 强度、阈值、平滑度 |
| 动画参数 | 过渡速度、旋转速度、粒子透明度 |

### 视频表达模块（新增）

- 模块位置：左上角 `Video Expression` 面板
- 输入来源：录屏 / 本地视频
- 处理模式：
  - 当前基线（baseline）
  - GPU 辅助（gpu_assist）
- 主要参数：
  - 光影预设、亮部偏置、明暗阈值、线条阈值、前景阈值
  - 稳态系数、流动强度、点大小
  - Shader 层数、偏转距离、参与比例、纵深间距、偏转起始角

## 📁 项目结构

```
src/
├── components/
│   ├── AudioVisualizer.tsx    # 3D 粒子核心渲染组件
│   ├── ControlPanel.tsx       # 左侧控制面板（ASR/TTS/音频源）
│   ├── EmotionPanel.tsx       # 情绪预设面板
│   ├── ParticleConfigPanel.ts # 右侧参数调节面板
│   └── MusicPlayer.tsx        # 音乐播放器组件
├── store/
│   ├── useAppStore.ts         # 全局状态（音频源/ASR文字/情绪）
│   ├── useEmotionStore.ts     # 情绪预设管理
│   ├── useParticleConfigStore.ts  # 粒子参数配置
│   └── useMusicStore.ts       # 音乐播放状态
├── utils/
│   ├── audio.ts               # Web Audio API 音频分析器
│   ├── asr/                   # ASR 语音识别模块
│   │   ├── siliconFlowASR.ts  # 硅基流动云端 ASR
│   │   ├── browserASRAdapter.ts  # 浏览器内置 ASR
│   │   └── audioProcessor.ts  # 音频预处理（重采样/VAD）
│   ├── music/
│   │   ├── NeteaseAPI.ts      # 网易云 API 封装
│   │   └── LRCParser.ts       # LRC 歌词解析器
│   ├── tts.ts                 # TTS 语音合成
│   └── shaders.ts             # GLSL Shader 代码
├── types/
│   └── emotion.ts             # 情绪配置类型定义
└── pages/
    └── Home.tsx               # 主页面
```

## 🎨 情绪动画效果

| 情绪 | Shape | 效果描述 |
|------|-------|---------|
| 平静 | 0.0 | 完美球体，缓慢流动 |
| 愤怒 | 1.0 | 尖刺爆发，剧烈抖动 |
| 狡黠 | 2.0 | Curl Noise 扭曲变形 |
| 欣喜 | 3.0 | 脉冲弹跳，呼吸节奏 |
| 静默 | 4.0 | 重力收缩，内聚坍塌 |
| 迷人 | 5.0 | 波纹水纹，平滑涟漪 |

## 📝 常见问题

**Q: 麦克风权限被拒绝？**
A: 浏览器地址栏左侧点击锁图标 → 网站设置 → 麦克风 → 允许

**Q: ASR 识别不出内容？**
A: 检查 `.env` 中 `VITE_SILICON_FLOW_API_KEY` 是否正确，确认硅基流动账户余额充足

**Q: 音乐搜索无结果？**
A: 确认 NeteaseCloudMusicApi 服务已启动，访问 `http://localhost:3000` 验证

**Q: 播放歌曲提示"无法获取播放地址"？**
A: 部分歌曲需要 VIP，未登录状态下只能播放免费歌曲

**Q: 粒子颜色不对？**
A: 颜色面板的色相范围是 0-360 度（标准 HSL），绿色约 120，蓝色约 240

## 📄 License

MIT License - 详见 [LICENSE](./LICENSE) 文件

### ⚠️ 免责声明

本项目仅供学习和个人研究使用：

- **网易云音乐相关功能**依赖 [NeteaseCloudMusicApi](https://github.com/Binaryify/NeteaseCloudMusicApi)，所有音乐版权归网易云音乐及其版权方所有
- 使用音乐功能时请遵守网易云音乐的服务条款和相关法律法规
- 请勿将本项目用于商业用途或大规模分发
- 开发者不对使用本项目产生的任何法律问题负责

### 第三方服务

| 服务 | 用途 | 协议/说明 |
|------|------|----------|
| NeteaseCloudMusicApi | 音乐搜索/播放 | MIT |
| 硅基流动 (Silicon Flow) | 语音识别 | 需自行注册 API Key |
| 网易云音乐 | 音频资源 | 需遵守其服务条款 |
