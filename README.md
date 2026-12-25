# 咖波大作战 · CapooFight

[在线试玩](https://games.lflg.cc/capoofight/) · [素材来源](web/art/README.md)

选战士近战或枪手远攻，躲开敌人和弹幕，生存 **55 秒** 即可获胜。角色会自动攻击，升级或开宝箱可获得本局强化，结算的金币可用于商店加点。

<img width="49%" src="web/screenshots/home.webp" alt="网页版主菜单"> <img width="49%" src="web/screenshots/battle.webp" alt="网页版战斗画面">

初版是我大二的 **C++ 程序设计课程大作业**，现包含桌面版和网页版，共用 [ImagesForCapoo](ImagesForCapoo/) 中的素材。

- [桌面版](desktop/)：C++ / Qt Widgets 开发。课后增加了存档检查和静音开关，修复了斜向移动过快、重复结算等问题。
- [网页版](web/)：JavaScript / Canvas 重写，支持触屏和离线游玩。

## 网页版

用浏览器打开根目录的 [index.html](index.html)。金币、永久强化和三个存档位保存在当前浏览器中，在线版、离线版和桌面版之间不共享进度。

| 动作 | 键盘 | 触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 拖动 |
| 加快攻击 | 按住 J | 按住攻击按钮 |
| 扩大开箱范围 | 按住 K | 按住宝箱按钮 |
| 暂停（可存档） | P 或 Esc | 点暂停按钮 |

在根目录用 Node.js 18 及以上版本运行测试并打包，无需安装依赖。生成的 `build/CapooFight.html` 可单独离线运行。

```sh
node --test web/engine.test.cjs
node web/standalone.cjs
```

推送到 `main` 后，[GitHub Actions](https://github.com/lflg04/CapooFight/actions/workflows/deploy-web.yml) 会运行测试并打包网页版。测试通过后，工作流自动更新 `web-dist` 分支并触发在线试玩站点重建。请在 `main` 修改源码，`web-dist` 只存放自动生成的文件。

## 桌面版

用 Qt Creator 打开 [desktop/CapooFight.pro](desktop/CapooFight.pro)，选择带 Widgets、Multimedia 和 qmake 的套件。macOS（Apple 芯片）上已用 Qt 6.11.2 和 C++17 编译通过，Qt 5.15 和 C++11 未实测。

配置好 Qt 命令行环境后，也可在仓库根目录执行以下命令。

```sh
mkdir -p build/desktop
cd build/desktop
qmake ../../desktop/CapooFight.pro
make
```

WASD 移动，靠近宝箱自动开箱，P 暂停，G 继续。游戏在当前工作目录读写 `Save*.ini` 和 `TOTALDATA.ini`，请确保目录可写。要启用背景音乐，将 `bgm.mp3` 放在该目录即可。

## 许可与素材

**代码与技术文档**　作者有权授权的桌面版和网页版原创代码、测试、构建脚本和技术文档采用 [MITNC-1.0](LICENSE)（MIT + No Claude）。再发布受许可内容或其实质部分时，请保留版权声明、许可文本及第 2 条的排除条款。详见[MITNC-1.0 原文](https://github.com/the-shop/mitnc/blob/main/versions/MITNC-1.0/LICENSE)。

**角色与美术**　这是非官方课程作品，仅作学习与展示。**Bugcat Capoo（猫猫虫咖波）** 相关角色形象、原作美术及商标归亞拉（Yara）及相应权利人所有。角色图、生成背景、标志、截图和音频素材均不随代码授权。复用游戏逻辑制作自己的游戏时，请换用自己有权使用的素材。

[素材与第三方声明](ASSETS.txt) · [背景参考来源](web/art/README.md) · [Qt 许可](https://www.qt.io/licensing/)

在线版和离线单文件均内嵌许可与素材声明，在 HTML 源码中搜索 `project-notices` 即可查看。
