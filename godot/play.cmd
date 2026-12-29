@echo off
rem Double-click to play. Finds Godot 4.8 from winget, or uses the GODOT variable if you set it.
setlocal
if not defined GODOT for /f "delims=" %%G in ('dir /b /s "%LOCALAPPDATA%\Microsoft\WinGet\Packages\Godot_v4*_win64.exe" 2^>nul') do set "GODOT=%%G"
if not defined GODOT (echo Godot was not found. Install it with: winget install GodotEngine.GodotEngine & pause & exit /b 1)
if not exist "%~dp0.godot\global_script_class_cache.cfg" "%GODOT%" --headless --path "%~dp0." --import
start "" "%GODOT%" --path "%~dp0."
