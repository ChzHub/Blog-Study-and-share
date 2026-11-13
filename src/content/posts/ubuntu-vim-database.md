---
title: "Ubuntu、Vim 与数据库入门"
description: "Linux 基础、Vim 编辑与数据库操作学习资料。"
pubDate: "2026-11-13"
tags: ["Linux", "学习笔记"]
---

## Ubuntu 服务器入门：Linux 命令 · Vim · 数据库

这份教程按照“将来要在 Ubuntu 服务器上实际操作”的目标来组织：先掌握终端里最常用的 Linux 命令，再学会用 Vim 编辑配置文件，最后了解如何在服务器上安装和使用数据库。每个部分都配有可以直接复制粘贴的命令。

 🐧 Ubuntu 20.04 / 22.04 / 24.04 ⌨️ 终端 / SSH 📝 Vim 🗄️ MySQL / PostgreSQL    

### 1Linux 命令基础

先熟悉终端的基本长相：提示符、当前路径、常用的“动词”命令。

登录服务器后，你通常会看到类似这样的提示符：

```text
user@ubuntu-server:~$ 
```

含义：`user` 是当前用户名，`ubuntu-server` 是主机名，`~` 表示当前在“家目录”，`$` 表示普通用户（如果是 `#` 则是 root 超级管理员）。

#### 最常用的十几个命令

 | 命令 | 作用 | 示例 

 | `pwd` | 显示当前所在目录 | `pwd` 

 | `ls` | 列出目录内容 | `ls -la` 

 | `cd` | 切换目录 | `cd /var/www` 

 | `mkdir` | 新建目录 | `mkdir project` 

 | `touch` | 新建空文件 | `touch app.py` 

 | `cp` | 复制文件/目录 | `cp a.txt b.txt` 

 | `mv` | 移动/重命名 | `mv a.txt archive/` 

 | `rm` | 删除文件 | `rm -rf old_dir/` 

 | `cat` | 查看文件全部内容 | `cat config.yml` 

 | `less` | 分页查看大文件 | `less server.log` 

 | `grep` | 在文件中搜索文字 | `grep "error" app.log` 

 | `find` | 按条件查找文件 | `find . -name "*.conf"` 

 | `man` | 查看命令的帮助手册 | `man ls`  

**小技巧：**不确定一个命令怎么用时，输入 `命令名 --help` 或 `man 命令名`，比去搜索引擎更快也更准确。 

#### 快速上手示例

```text
# 查看当前在哪个目录
pwd

# 列出当前目录下所有文件（包括隐藏文件），并显示详细信息
ls -la

# 进入 /var/www 目录
cd /var/www

# 返回上一级目录
cd ..

# 回到自己的家目录
cd ~
```

### 2文件与目录操作

#### 查看内容

```text
cat file.txt      # 一次性输出全部
less file.txt     # 分页查看，q 退出
head -n 20 file.txt # 看前 20 行
tail -n 20 file.txt # 看最后 20 行
tail -f app.log   # 实时滚动查看日志
```

#### 复制 / 移动 / 删除

```text
cp -r src/ dst/   # 递归复制目录
mv old.txt new.txt # 重命名
rm file.txt       # 删除文件
rm -rf dir/       # 强制删除整个目录
```

**务必小心：**`rm -rf` 不会进回收站，删除后基本无法恢复。执行前先用 `ls` 确认路径，尤其是在使用 `*` 通配符或以 root 身份操作时。 

#### 打包与压缩

```text
# 打包压缩成 tar.gz
tar -czvf backup.tar.gz /var/www/myapp

# 解压 tar.gz
tar -xzvf backup.tar.gz

# zip 压缩 / 解压
zip -r site.zip site/
unzip site.zip
```

### 3权限与用户

Linux 是多用户系统，每个文件都有“谁能读/写/执行”的规则。

```text
ls -l
-rw-r--r-- 1 user user  220 Sep  4 10:00 app.py
drwxr-xr-x 2 user user 4096 Sep  4 10:01 logs
```

前面 10 位字符的含义：第 1 位是类型（`-` 文件 / `d` 目录），后面每 3 位一组，分别代表 **所有者 / 所属组 / 其他人** 的 **读(r) 写(w) 执行(x)** 权限。

 | 命令 | 作用 

 | `chmod 755 script.sh` | 设置权限（rwxr-xr-x） 

 | `chmod +x script.sh` | 给文件加上可执行权限 

 | `chown user:group file` | 修改文件所有者与所属组 

 | `sudo 命令` | 以管理员权限临时执行命令 

 | `whoami` | 查看当前登录用户 

 | `su - username` | 切换到另一个用户  

**常用组合：**`sudo` 几乎会一直用到——安装软件、重启服务、编辑系统配置文件都需要它。但日常操作尽量用普通用户，只在必要时加 `sudo`，避免误操作影响整个系统。   

### 4进程与服务管理

#### 查看和结束进程

```text
ps aux            # 查看所有进程
ps aux | grep nginx  # 只看和 nginx 相关的进程
top                 # 实时查看资源占用（按 q 退出）
htop                # top 的加强版（需先安装）
kill 1234           # 结束 PID 为 1234 的进程
kill -9 1234        # 强制结束
```

#### 用 systemctl 管理服务

Ubuntu 使用 systemd 管理后台服务（比如数据库、Web 服务器），常见操作：

```text
sudo systemctl status mysql   # 查看服务状态
sudo systemctl start mysql    # 启动服务
sudo systemctl stop mysql     # 停止服务
sudo systemctl restart mysql  # 重启服务
sudo systemctl enable mysql   # 设置开机自启
```

### 5网络与文件传输

```text
ssh user@your_server_ip          # 远程登录服务器
scp file.txt user@ip:/home/user/  # 把本地文件传到服务器
scp user@ip:/path/file.txt .      # 把服务器文件下载到本地
curl -I https://example.com       # 测试网站是否可访问
wget https://example.com/file.zip # 下载文件
ping 8.8.8.8                      # 测试网络连通性
```

### 6软件包管理（APT）

Ubuntu 使用 `apt` 安装和管理软件，几乎所有安装教程的第一步都是它。

```text
sudo apt update              # 更新软件源列表（先执行这个）
sudo apt upgrade             # 升级已安装的软件
sudo apt install vim         # 安装某个软件，比如 vim
sudo apt remove vim          # 卸载软件
apt search mysql             # 搜索相关软件包
```

**习惯：**每次安装新软件前先跑一次 `sudo apt update`，避免因为软件源信息过旧而安装失败。   

### 7Vim 编辑器

在服务器上没有图形界面，编辑配置文件基本靠 Vim。它的核心特点是「模式切换」：不同模式下同一个按键含义完全不同。

#### 三种核心模式

 | 模式 | 说明 | 进入方式 

 | Normal（普通模式） | 移动光标、删除、复制，**默认打开就是这个模式** | 按 Esc 返回 

 | Insert（插入模式） | 真正打字输入内容 | 按 i 

 | Command（命令模式） | 保存、退出、查找替换 | 按 :   

#### 打开与保存退出

```text
vim filename.txt   # 打开（不存在则新建）文件
```

 | 操作 | 按键 

 | 保存 | Esc 然后 :w 回车 

 | 保存并退出 | Esc 然后 :wq 回车 

 | 不保存直接退出 | Esc 然后 :q! 回车 

 | 保存并退出（简写） | Esc 然后 ZZ  

**新手最容易卡住的地方：**打开 Vim 后直接打字没反应，是因为还在 Normal 模式——先按 i 进入 Insert 模式才能输入文字，输入完记得按 Esc 退回 Normal 模式再保存。 

#### 移动光标（Normal 模式）

 | h j k l | ← ↓ ↑ →（左下上右） 

 | 0 | 跳到行首 

 | $ | 跳到行尾 

 | gg | 跳到文件开头 

 | G | 跳到文件末尾   

 | w | 跳到下一个单词开头 

 | :数字 | 跳到指定行，如 `:50` 

 | Ctrl+f | 向下翻一页 

 | Ctrl+b | 向上翻一页    

#### 编辑操作（Normal 模式）

 | 按键 | 作用 

 | i / a | 在光标前 / 后插入 

 | o / O | 在下方 / 上方新建一行并插入 

 | dd | 删除（剪切）整行 

 | yy | 复制整行 

 | p | 粘贴到光标下方 

 | u | 撤销 

 | Ctrl+r | 重做（反撤销） 

 | x | 删除光标处一个字符 

 | /关键词 回车 | 向下搜索关键词，按 n 找下一个 

 | :%s/旧/新/g | 全文替换  

**一个最小实用组合，先记这几个就能干活：**
 `i` 输入 → `Esc` 退出插入 → `:wq` 保存退出。
 再加上 `dd`（删行）、`u`（撤销）、`/搜索词`（查找），日常改配置文件基本够用。   

### 8数据库基础概念

服务器上最常见的是 **MySQL**（或其分支 MariaDB）和 **PostgreSQL**，都是关系型数据库，用 SQL 语言操作。

 | 概念 | 类比 

 | 数据库（Database） | 一个文件柜 

 | 表（Table） | 柜子里的一份表格，比如“用户表” 

 | 行（Row） | 表格里的一行记录，比如某一个用户 

 | 列（Column） | 表格的一个字段，比如“用户名”“邮箱” 

 | 主键（Primary Key） | 每一行的唯一编号，不能重复   

### 9在 Ubuntu 上安装 MySQL

```text
# 1. 更新软件源
sudo apt update

# 2. 安装 MySQL 服务器
sudo apt install mysql-server

# 3. 启动并设置开机自启
sudo systemctl start mysql
sudo systemctl enable mysql

# 4. 运行安全初始化向导（设置密码、移除测试库等）
sudo mysql_secure_installation

# 5. 登录 MySQL
sudo mysql -u root -p
```

**PostgreSQL 对应命令：**`sudo apt install postgresql`，安装完用 `sudo -u postgres psql` 登录，命令细节和 MySQL 略有差异，但整体思路一致。  

### 10SQL 常用语句

#### 数据库与表

```text
-- 查看所有数据库
SHOW DATABASES;

-- 创建一个数据库
CREATE DATABASE myapp;

-- 选中要使用的数据库
USE myapp;

-- 创建一张用户表
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50),
  email VARCHAR(100),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 查看表结构
DESCRIBE users;
```

#### 增删改查（CRUD）

```text
-- 插入一条数据
INSERT INTO users (name, email) VALUES ('张三', 'zhangsan@example.com');

-- 查询全部数据
SELECT * FROM users;

-- 带条件查询
SELECT * FROM users WHERE name = '张三';

-- 更新数据
UPDATE users SET email = 'new@example.com' WHERE id = 1;

-- 删除数据
DELETE FROM users WHERE id = 1;
```

#### 常用查询技巧

```text
SELECT * FROM users ORDER BY created_at DESC;   -- 按时间倒序
SELECT * FROM users LIMIT 10;                   -- 只取前 10 条
SELECT COUNT(*) FROM users;                     -- 统计总行数
SELECT * FROM users WHERE email LIKE '%example.com'; -- 模糊匹配
```

**危险操作提醒：**`UPDATE` 和 `DELETE` 如果忘了写 `WHERE` 条件，会作用于整张表的所有行。执行前养成先用 `SELECT` 加同样条件确认一遍的习惯。 

#### 用户与权限（生产环境常用）

```text
-- 创建一个专用账号，而不是一直用 root
CREATE USER 'appuser'@'localhost' IDENTIFIED BY '强密码';

-- 只给这个账号访问某个数据库的权限
GRANT ALL PRIVILEGES ON myapp.* TO 'appuser'@'localhost';
FLUSH PRIVILEGES;
```

### ✓建议的练习路线

- 用 `ssh` 连上一台 Ubuntu 服务器（云厂商的最便宜的实例即可），先练 `ls / cd / pwd`

- 用 `vim` 新建一个文件，练习 `i → 输入 → Esc → :wq` 这套流程直到肌肉记忆

- 用 `sudo apt install` 装几个小工具（比如 `tree`、`htop`），熟悉包管理

- 安装 MySQL，用 `vim` 编辑它的配置文件 `/etc/mysql/my.cnf`（把两个技能连起来用）

- 在 MySQL 里建一个数据库和一张表，练完整的增删改查

- 试着写一个简单的 Shell 脚本，用 `chmod +x` 给它加执行权限并运行
