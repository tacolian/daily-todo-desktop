# 今日清单

一款给自己使用的轻量桌面待办。窗口默认置顶，任务按日期保存到本机，并可在「足迹」中搜索和回看已完成事项。

## 运行

```powershell
npm install
npm start
```

## 构建 Windows 程序

```powershell
npm run pack:dir
npm run pack:win
```

`pack:dir` 生成启动更快的解压版，`pack:win` 生成便携单文件版。数据不上传网络：

- 源码运行：`项目目录/data`
- 便携单文件版：EXE 同目录下的 `data`
- 当前快速启动版：`dist/fast-1.2.5/win-unpacked/今日清单.exe`
- 正式数据：`dist/data`

桌面快捷方式默认使用快速启动版，避免每次启动时解压 Electron。移动程序时应保留完整的 `fast-1.2.5` 文件夹。备份时复制 `dist/data` 文件夹即可。
