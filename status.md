# 项目状态：办公室动物短剧《槟城深夜大盗》

更新：2026-12-11 · 分支 `claude/video-style-reference-fm09es`

## 进度
- ✅ 第一集《槟城深夜大盗》已完成：`槟城深夜大盗_完整版.mp4`（约 2 分 18 秒，粤语配音 + 音效 + 字幕 + 片尾字卡 + 厨房着火彩蛋）
- ✅ 剪映素材：`剪映素材/`（每镜头已配音无字幕视频 + `全片字幕.srt` + `说明.md`）
- ✅ 已按用户反馈修正：粤语锁定重录、配音对上画面、字幕跟着真实说话出现
- ⏳ 等用户看完最新版，指出时间点再微调

## 已定设定
- 风格：参考视频的写实动物电影感，红灯笼夜景，横屏 16:9，底部白字黑边字幕
- 🐱 胖猫 = 董事长 Sheaffer（女）：`characters/cat_4.png`；配音 Aki（`xDISamJf8LV5rG5A2te1`）；情绪处用真实猫叫音效
- 🐶 黑狗 = 肉肉 / AI 侦探（男，40 岁胖胖 TVB 声）：`characters/dog_4.png`；定做声音 `1TscqANCGZHsqbBQDNdm`；只在片尾用真实狗嚎「阿乌~~~」
- 🐰 兔子 = 财务 Ada（女，花臂，平 tone）：`characters/rabbit_mix/mix_4.png`；配音 Chloe Chan（`n4xdXKggn5lFcXFYE4TA`）
- 旁白 Felix（`KuIqDaMc7NB5yIasXZ0d`），电话店员 Stephanie（`Pi6HrXrDvDZF3ftmE4tC`）
- **配音必须用 ElevenLabs `eleven_v4` + `language_code: yue`**（v3 不能锁粤语，会混普通话）
- 对白用 TVB 口语粤语（剧本：`script/槟城深夜大盗_分镜.md`）

## 文件位置
- 原始镜头：`shots/shotXX_raw.mp4`（02 来自 ElevenLabs Kling 4，其余来自 Kling 插件 Kling 4 omni-ref 720p）
- 对白：`dialogue/`（v4 粤语版）；旧 v3 版：`dialogue_v3旧版/`
- 音效：`sfx/`
- ElevenLabs 项目：https://elevenlabs.io/app/flows/XCLp5rPWsZvYZVskiojD
- 剪辑脚本只在会话临时目录（会丢），重剪需重写：按镜头放视频段 + 对白 + 音效 + ASS 字幕，字幕按配音停顿自动对齐

## 额度（12-02 时）
- ElevenLabs Creator：约剩 2,570 credits，约 12-19 重置
- Kling Pro：约剩 103 credits
- 第一集总成本约 RM 65–75；下一集估计 RM 40–50（视频用 Kling，约 10 credits/秒）

## 环境备注
- 网络白名单已加：kling.ai、elevenlabsusercontent.com、v15-kling.klingai.com、s15-kling.klingai.com
- Kling 插件已在 claude.ai 连接器授权

## 下一步
- 用户确认最新版是否还有对不上的时间点
- 可开始第二集：沿用角色图和声音，先写剧本给用户确认
