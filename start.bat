@echo off
chcp 65001 >nul 2>&1
title Chaos Particles - 启动器

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║     Chaos Particles 粒子可视化系统       ║
echo  ║          一键启动脚本 v1.0               ║
echo  ╚══════════════════════════════════════════╝
echo.

:: =============================================
:: 检查 Node.js
:: =============================================
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo  [错误] 未检测到 Node.js，请先安装: https://nodejs.org/
    pause
    exit /b 1
)
echo  [OK] Node.js 已安装

:: =============================================
:: 检查项目依赖
:: =============================================
if not exist "node_modules\" (
    echo  [安装] 首次运行，正在安装项目依赖...
    call npm install
    if %errorlevel% neq 0 (
        echo  [错误] 依赖安装失败
        pause
        exit /b 1
    )
    echo  [OK] 依赖安装完成
) else (
    echo  [OK] 项目依赖已就绪
)

:: =============================================
:: 检查 .env 配置
:: =============================================
if not exist ".env" (
    echo  [警告] 未找到 .env 配置文件，将使用默认配置
) else (
    echo  [OK] 配置文件 .env 已加载
)

:: =============================================
:: 询问是否启动网易云音乐 API 服务
:: =============================================
echo.
echo  ──────────────────────────────────────────
echo  网易云音乐 API (可选)
echo  ──────────────────────────────────────────
echo  如果需要使用音乐播放功能，需要先启动
echo  NeteaseCloudMusicApi 服务
echo.
set /p START_MUSIC="  是否启动网易云音乐 API 服务? (Y/N): "

if /i "%START_MUSIC%"=="Y" (
    echo.
    echo  [检查] 正在查找 NeteaseCloudMusicApi...

    :: 方式1: 检查全局 npx
    where npx >nul 2>&1
    if %errorlevel% equ 0 (
        echo  [启动] 使用 npx 启动 NeteaseCloudMusicApi...
        echo  [信息] 首次运行会自动下载，请耐心等待
        start "NeteaseCloudMusicApi" cmd /k "npx NeteaseCloudMusicApi@latest"
        echo  [OK] 网易云音乐 API 服务已在新窗口启动 (端口 3000)
        echo  [信息] 请等待几秒让 API 服务完成初始化...
        timeout /t 5 /nobreak >nul
    ) else (
        echo  [警告] 未找到 npx，请手动启动 NeteaseCloudMusicApi
    )
) else (
    echo  [跳过] 网易云音乐 API 服务未启动，音乐功能不可用
)

:: =============================================
:: 启动项目开发服务器
:: =============================================
echo.
echo  ──────────────────────────────────────────
echo  启动开发服务器
echo  ──────────────────────────────────────────
echo  [启动] 正在启动 Vite 开发服务器...
echo.
call npm run dev

pause
