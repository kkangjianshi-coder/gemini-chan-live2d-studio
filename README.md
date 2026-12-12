<div align="center">

# Gemini娘 · Live2D Studio

基于零 SDK WebGL2 开源工作台 [Misakago/langcore-live2d-studio](https://github.com/Misakago/langcore-live2d-studio) 制作的 **Gemini娘**（星穹异瞳猫娘）49 层独立 Live2D 角色包。

<p align="center">
  <a href="https://raw.githubusercontent.com/kkangjianshi-coder/langcore-live2d-studio/main/docs/gemini-girl-demo.mp4">
    <img src="./docs/gemini-girl-preview.png" alt="Gemini娘 16:9 实机工作台预览" width="90%" />
  </a><br />
  <a href="https://raw.githubusercontent.com/kkangjianshi-coder/langcore-live2d-studio/main/docs/gemini-girl-demo.mp4">▶ 观看实机演示视频（33 秒 · 无声 MP4 · 2.8 MB）</a>
</p>

</div>

## ✨ 角色包特性

- **17 张独立无重叠原图 → 49 层原生透明底直出**：涵盖无遮挡裸脸、独立反视差人耳、前刘海、侧发与双丸子头、完整补全后发、蓬松星空猫尾、星芒广袖、星轨不对称百褶裙与垂坠星芒飘带。
- **精细五官与表情联动**：粉/金异瞳独立瞳孔景深视差、原画四芒星亮眼、原画弯月笑眼、AIUEO 张嘴口腔（上牙/舌头/内腔）与嘟嘴 O 口型、动态害羞腮红。
- **完全解耦架构**：角色配置与资源独立存放于 `src/characters/antigravity/`、`public/characters/antigravity/` 与 `scripts/recipes/antigravity.recipe.mjs`，不修改核心引擎，兼容 Studio 内置的隐私面捕、多人同台、透明桌宠、2.5D 全息卡及 VTube Studio 导出。

## 🚀 本地运行

```bash
git clone https://github.com/kkangjianshi-coder/langcore-live2d-studio.git
cd langcore-live2d-studio
npm install
npm run dev
```

启动后在浏览器打开 `http://localhost:5173/`，默认加载 **Gemini娘（Antigravity）**；也可在顶部角色胶囊栏切换其他内置角色。

## 📜 致谢与开源协议

- **角色原设定作者**：**ZipZipPipe**（Bilibili UP 主），Gemini娘形象设定遵循 **[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)**（署名-非商业性使用-相同方式共享 4.0 国际许可协议）。本仓库内的角色美术衍生资产同样遵循 **CC BY-NC-SA 4.0**（详见 [public/characters/antigravity/LICENSE.md](./public/characters/antigravity/LICENSE.md)），**严禁用于任何商业用途**。
- **引擎与工作台**：Fork 自 [Misakago/langcore-live2d-studio](https://github.com/Misakago/langcore-live2d-studio)，代码部分遵循原仓库 **[AGPL-3.0](./LICENSE)** 开源协议。
- **免责声明**：本角色包为社区爱好者制作的**非官方同人二创作品**，与 Google 官方无任何隶属或授权关系。
