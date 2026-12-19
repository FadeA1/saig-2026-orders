@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 订单 #01 大客流风险识别与预警 - 本地离线服务
echo ============================================
echo  订单 #01  大客流风险识别与预警  本地离线服务
echo ============================================
if not exist ".venv\Scripts\python.exe" (
  echo [提示] 未找到 .venv，正在自动建立环境（首次约 300MB，需联网一次）...
  call create_venv.bat --auto
  if not exist ".venv\Scripts\python.exe" (
    echo [失败] 环境建立失败，请查看上方报错。
    pause
    exit /b 1
  )
)
echo 正在启动服务，并用浏览器打开 http://127.0.0.1:8791 ...
echo （第一次启动要加载模型，约 30-60 秒，请稍候；黑窗口不要关，关了服务就停）
set ORDER01_OPEN=1
".venv\Scripts\python.exe" app.py
pause
