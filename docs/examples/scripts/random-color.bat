@echo off
rem A random color each time
rem Parse output as: color

set /a n=%random% %% 6
if %n%==0 echo color: red
if %n%==1 echo color: yellow
if %n%==2 echo color: lime
if %n%==3 echo color: cyan
if %n%==4 echo color: blue
if %n%==5 echo color: magenta
