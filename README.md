# 科学修仙 · 剑修增量小游戏

这是「科学修仙 / 剑修」增量小游戏样本（hud35 版本）。

## 直接玩

用 Chrome / Edge 打开仓库根目录的 `game.html` 即可（单文件约 7 MB，代码和图片都已内联，不需要联网或安装）。

也可以点 GitHub 页面右上角 **Code → Download ZIP** 下载整个仓库，解压后打开 `game.html`。

## 目录说明

| 路径 | 内容 |
|---|---|
| `game.html` | 打包好的可玩单文件 |
| `src/` | 游戏源码（TypeScript） |
| `assets/` | 图片素材（PNG） |
| `tests/` | 游戏自测 |
| `tools/` | 素材处理脚本 |
| `build.mjs` | 把源码和素材打包成 `game.html` 的脚本 |

## 改源码后重新打包

在本目录执行：

```
node build.mjs
```

需要 Node ≥ 18（用到 Node 自带的 TypeScript 类型擦除）。

注意：`build.mjs` 和 `src/` 引用了原工作台 GameEngine 里的打包器和引擎代码（`../../skills/bundle`、`../../../core`、`../../../modules/...`），这些没有放进本仓库。单独克隆本仓库只能直接玩 `game.html`；要重新打包，需要在原来的 XX-MiniGame2 / GameEngine 目录结构里进行。

## 存档

存档保存在浏览器的 localStorage 里，键名为 `jianxiu-v7`（会兼容读取旧的 `jianxiu-v6`）。换浏览器或清除浏览器数据会丢失存档。