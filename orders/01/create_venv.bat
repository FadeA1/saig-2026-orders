@echo off
chcp 65001 >nul
cd /d "%~dp0"
set AUTO=
if "%~1"=="--auto" set AUTO=1
echo 建立本地虚拟环境并安装 CPU 版推理依赖（约 300MB，需联网一次，耗时数分钟）...
set PY=python
where python >nul 2>nul || set PY=py -3
%PY% -m venv .venv
if not exist ".venv\Scripts\python.exe" (
  echo [失败] 未能创建 .venv，请先安装 Python 3.10 或更高版本并勾选 Add to PATH。
  if not defined AUTO pause
  exit /b 1
)
set IDX=-i https://mirrors.aliyun.com/pypi/simple/ --trusted-host mirrors.aliyun.com
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check %IDX% --upgrade pip
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check %IDX% torch torchvision
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check %IDX% pillow ultralytics
if errorlevel 1 (
  echo [失败] 依赖安装失败，请检查网络后重试（也可换用其他 pip 镜像）。
  if not defined AUTO pause
  exit /b 1
)
echo 完成。双击 start.bat 启动（模型权重已在 models\yolo11s.pt，无需下载）。
if not defined AUTO pause
