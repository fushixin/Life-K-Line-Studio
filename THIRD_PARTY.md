# 第三方组件与分发限制

本构建仅供本地评估，未获商业分发合规确认。以下清单包含构建工具。随包的 runtime/THIRD_PARTY.txt 从锁文件、安装包许可文件和两套 FFmpeg 的实际配置生成。

- Electron 为 MIT，Chromium 含多种第三方许可，见 LICENSE.electron.txt、LICENSES.chromium.html。渲染用 Remotion Chrome Headless Shell 是单独构建，随附 browser/LICENSE.headless_shell，公开再分发前请按此文件中的组件明细核对许可。https://www.remotion.dev/docs/miscellaneous/chrome-headless-shell
- Remotion 4.0.549 适用专有分级许可。个人、至多三名员工的营利组织、非营利组织和符合条件的非商业评估者可按免费条款使用。其他主体需公司许可证，编辑器用途应核对 Automators 和衍生产品限制。https://www.remotion.dev/pricing
- Remotion Windows compositor 配套 FFmpeg n7.1 启用 GPL、x264、x265，按 GPL v2+ 处理，官方说明其 AAC 来自 fdk-aac-free。https://www.remotion.dev/docs/miscellaneous/ffmpeg-license
- 另附 node-av Windows FFmpeg 8.1.3 用于硬件编码，声明 GPL-3.0-or-later AND FDK-AAC。参阅 hardware/LICENSE.md 和 licenses，源码构建见 https://github.com/seydx/ffmpeg-msvc-prebuilt/tree/autobuild-2026-11-13-17-13 。公开再分发前需核对 FDK 与 GPL 条件、提供对应完整源码和构建材料，独立评估所在地区 H.264、AAC 专利义务。https://www.ffmpeg.org/legal.html
- Noto Sans SC 为 OFL-1.1。系统字体只引用名称。React、Vite、Zustand、Ant Design、Electron Builder 等详见生成清单。原项目示例沿用本仓库素材，未引入网络图库。
