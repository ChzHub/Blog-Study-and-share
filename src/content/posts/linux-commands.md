---
title: "Linux 基础命令简记"
description: "Linux 常用命令、权限、进程与网络操作笔记。"
pubDate: "2026-11-13"
tags: ["Linux", "学习笔记"]
---

## Linux 基础命令简记

面向服务器、WSL、Docker、Node.js / Python、Agent 部署场景。目标不是背完整 Linux，而是快速掌握日常开发与排错中最常用的命令和概念。

### 1. 路径与目录

pwdlscdmkdir

 | 命令 | 作用 | 示例 

 | `pwd` | 显示当前所在目录 | `pwd` 

 | `ls` | 查看目录内容 | `ls` 

 | `ls -la` | 详细显示，并包含隐藏文件 | `ls -la` 

 | `cd dir` | 进入目录 | `cd /var/log` 

 | `cd ..` | 返回上一级 | `cd ..` 

 | `cd ~` | 回到当前用户 Home | `cd ~` 

 | `mkdir` | 创建目录 | `mkdir project` 

 | `mkdir -p` | 递归创建多层目录 | `mkdir -p app/logs/archive`  

**路径概念：**`/` 是根目录，`~` 是当前用户 Home，`.` 是当前目录，`..` 是上一级目录。  

### 2. 文件操作

 | 命令 | 作用 

 | `touch a.txt` | 创建空文件 / 更新时间 

 | `cp a.txt b.txt` | 复制文件 

 | `cp -r dir1 dir2` | 复制目录 

 | `mv old new` | 移动或重命名 

 | `rm file` | 删除文件 

 | `rm -r dir` | 删除目录 

 | `rm -rf dir` | 强制递归删除  

**高风险：**`rm -rf` 不会进入回收站。执行前最好先 `pwd`、`ls` 确认路径。  

### 3. 查看文件

#### cat

直接输出整个文件。

```text
cat config.json
```

#### less

适合阅读长文件。

```text
less app.log
```

q 退出，/error 搜索。

#### head

```text
head -n 20 app.log
```

查看前 20 行。

#### tail

```text
tail -n 100 app.log
tail -f app.log
```

`-f` 实时追踪日志。

### 4. 搜索：grep / find

#### grep：搜索文件内容

```text
grep "error" app.log
grep -i "error" app.log
grep -n "error" app.log
grep -rin "API_KEY" .
```

 | 参数 | 含义 

 | `-r` | 递归搜索目录 

 | `-i` | 忽略大小写 

 | `-n` | 显示行号 

 | `-v` | 反向匹配：显示“不包含”的行  

高频组合：`grep -rin "关键词" .` 

#### find：搜索文件本身

```text
find . -name "*.log"
find /var/log -name "nginx*"
find . -type f -size +100M
```

**区别：**`grep` 找“文件里的文字”，`find` 找“文件/目录本身”。

### 5. Vim 简记

```text
vim config.txt
```

 | 操作 | 按键 

 | 进入编辑模式 | `i` 

 | 回普通模式 | `Esc` 

 | 保存 | `:w` 

 | 退出 | `:q` 

 | 保存并退出 | `:wq` 

 | 不保存退出 | `:q!` 

 | 删除当前行 | `dd` 

 | 复制当前行 | `yy` 

 | 粘贴 | `p` 

 | 撤销 | `u` 

 | 搜索 | `/keyword` 

 | 下一个匹配 | `n`  

最重要流程：`vim 文件 → i → 编辑 → Esc → :wq`  

### 6. 管道与重定向

 | 符号 | 含义 | 示例 

 | `|` | 把前一个命令输出交给下一个命令 | `ps aux | grep node` 

 | `>` | 覆盖写入文件 | `echo hello > a.txt` 

 | `>>` | 追加写入文件 | `echo hello >> a.txt` 

 | `2>` | 重定向错误输出 | `cmd 2> error.log` 

 | `2>&1` | 错误输出合并到标准输出 | `cmd > all.log 2>&1`  

```text
docker ps | grep dify
journalctl -u myapp | grep -i error
```

### 7. 进程与后台任务

```text
ps aux
ps aux | grep node
top
htop
kill 12345
kill -9 12345
pkill node
```

 | 命令 | 作用 

 | `ps aux` | 列出进程 

 | `top` | 实时查看 CPU / 内存 / 进程 

 | `htop` | 更友好的交互式进程查看器，需要单独安装 

 | `kill PID` | 正常结束指定 PID 

 | `kill -9 PID` | 强制结束，作为最后手段  

#### 后台执行

```text
python app.py &
nohup python app.py > app.log 2>&1 &
```

`&` 放到后台；`nohup` 可让程序在退出 SSH 后继续运行。

```text
jobs
fg
bg
```

### 8. 权限：sudo / chmod / chown

```text
ls -l
chmod +x script.sh
chmod 755 script.sh
sudo chown user:user file.txt
```

常见权限：

 | 数字 | 权限 

 | `7` | 读 + 写 + 执行 

 | `6` | 读 + 写 

 | `5` | 读 + 执行 

 | `4` | 只读  

`chmod 755 script.sh` 通常表示：所有者可读写执行，其他人可读执行。

### 9. 网络与端口

```text
ip addr
ip route
ping google.com
curl http://localhost:8000
curl -I https://example.com
ss -lntp
ss -lntp | grep 8000
sudo lsof -i :8000
```

 | 命令 | 用途 

 | `ip addr` | 查看本机 IP 

 | `ping` | 测试网络连通 

 | `curl` | 请求 HTTP/API，非常适合测试本地服务 

 | `ss -lntp` | 查看正在监听的 TCP 端口 

 | `lsof -i :PORT` | 找出占用端口的进程   

### 10. systemd / systemctl / journalctl

```text
sudo systemctl start nginx
sudo systemctl stop nginx
sudo systemctl restart nginx
sudo systemctl status nginx
sudo systemctl enable nginx
sudo systemctl disable nginx
```

**systemd** 是很多 Linux 发行版的服务管理系统；**systemctl** 是操作它的主要命令。

#### 日志

```text
journalctl -u nginx
journalctl -u nginx -n 100
journalctl -u nginx -f
journalctl --since "1 hour ago"
```

`-f` = 实时跟踪，和 `tail -f` 类似。

### 11. cron 定时任务

```text
crontab -e
crontab -l
```

格式：

```text
分 时 日 月 星期 命令
```

 | 表达式 | 含义 

 | `0 9 * * *` | 每天 09:00 

 | `0 * * * *` | 每小时整点 

 | `*/5 * * * *` | 每 5 分钟 

 | `0 9 * * 1` | 每周一 09:00  

```text
0 9 * * 1 cd /home/user/report-agent && /usr/bin/node report.js >> /var/log/report.log 2>&1
```

cron 中尽量使用绝对路径。可用 `which node`、`which python` 找真实路径。 

#### systemd timer

正式服务器中，复杂定时任务也常使用 **systemd timer**，优点是日志、依赖、失败状态和开机补跑更容易管理。

```text
systemctl list-timers
```

### 12. 磁盘、目录大小、内存

```text
df -h
du -sh .
du -sh *
free -h
```

 | 命令 | 作用 

 | `df -h` | 查看磁盘总体使用情况 

 | `du -sh dir` | 查看指定目录大小 

 | `du -sh *` | 查看当前目录下各项目大小 

 | `free -h` | 查看内存和 Swap   

### 13. 压缩与解压

```text
tar -czvf backup.tar.gz project/
tar -xzvf backup.tar.gz
zip -r backup.zip project/
unzip backup.zip
```

记忆：

- `tar -czvf`：打包并 gzip 压缩。

- `tar -xzvf`：解压 tar.gz。

### 14. 软件安装

#### Ubuntu / Debian

```text
sudo apt update
sudo apt install nginx
sudo apt remove nginx
sudo apt upgrade
```

#### 查看程序位置 / 版本

```text
which node
which python
node --version
python --version
git --version
```

### 15. 环境变量

```text
echo $PATH
echo $HOME
export API_KEY="abc123"
env
printenv
```

临时变量只对当前终端有效。长期配置一般写入：

```text
~/.bashrc
~/.profile
~/.zshrc
```

修改后：

```text
source ~/.bashrc
```

### 16. Shell 常用概念

 | 语法 | 含义 | 示例 

 | `&&` | 前一个成功才执行后一个 | `npm install && npm start` 

 | `||` | 前一个失败才执行后一个 | `command || echo failed` 

 | `;` | 无论成功失败都继续 | `pwd; ls` 

 | `*` | 通配符 | `rm *.log` 

 | `$VAR` | 读取变量 | `echo $HOME` 

 | `$(...)` | 把命令输出当作值 | `echo $(pwd)`  

#### 命令帮助

```text
man grep
grep --help
systemctl --help
```

`Ctrl + C`：终止当前前台命令。
 `Ctrl + L`：清屏。
 `Ctrl + R`：搜索历史命令。

### 17. Docker 常用检查

```text
docker ps
docker ps -a
docker logs container_name
docker logs -f container_name
docker exec -it container_name bash
docker inspect container_name
docker compose ps
docker compose logs -f
docker compose up -d
docker compose down
```

排错常用组合：

```text
docker ps | grep app
docker logs -f app
ss -lntp | grep 8000
```

### 18. 高频速查表

 | 我要做什么 | 命令 

 | 我在哪 | `pwd` 

 | 看文件 | `ls -la` 

 | 进入目录 | `cd dir` 

 | 看文本 | `cat file` / `less file` 

 | 实时看日志 | `tail -f app.log` 

 | 搜关键字 | `grep -rin "error" .` 

 | 找文件 | `find . -name "*.log"` 

 | 编辑文件 | `vim file` 

 | 找进程 | `ps aux | grep node` 

 | 看端口 | `ss -lntp` 

 | 谁占了 8000 | `sudo lsof -i :8000` 

 | 看服务 | `systemctl status myapp` 

 | 看服务日志 | `journalctl -u myapp -f` 

 | 看磁盘 | `df -h` 

 | 看目录大小 | `du -sh *` 

 | 看内存 | `free -h` 

 | 看定时任务 | `crontab -l` 

 | 找程序路径 | `which node`  

#### 建议优先记住

```text
pwd
ls -la
cd
cat
less
tail -f
grep -rin
find
vim
ps aux
kill
chmod
sudo
ss -lntp
curl
systemctl
journalctl
crontab
df -h
du -sh
free -h
```

## Linux 基础命令简记

面向服务器、WSL、Docker、Node.js / Python、Agent 部署场景。快速掌握日常开发与排错中最常用的命令。

  查找  

 全部 文件 查看 搜索 进程 网络 系统 权限 ✕ 重置     

共 0 条命令 · 点击分类快速筛选
