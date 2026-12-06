# 记忆库｜ui-conventions.md

# 已确认 UI 规范（后续修改以此为基准）

## 颜色
```
--bg: #FFFFFF; --surface: #F5F5F7; --ink: #1D1D1F; --muted: #6E6E73;
--accent: #0071E3; --border: #E5E5EA;
--p1: #E30000; --p2: #C93400; --p3: #6E6E73;
--ok: #1D8A4B; --warn-bg: #FFF4E5; --warn-ink: #8A5300;
```

## 字号
正文 14px / 小节 17px / 页标题 28px / KPI 大数字 32px。

## 组件
- 卡片：背景 #F5F5F7 或白底+1px #E5E5EA 边框，圆角 12px，内边距 20-24px
- P 级徽标：`P1`红底白字 / `P2` 橙底白字 / `P3` 灰底白字，圆角 6px，字重 600
- 状态徽标：待处理灰 / 处理中蓝 / 已升级橙 / 已关闭绿
- 主按钮：#0071E3 白字圆角 10px；次按钮：白底 1px 边框
- 警示横幅（聊天窗）：#FFF4E5 底 + #8A5300 字

## 布局
- 顶栏 sticky，高 56px，内容 max-width 1200px
- KPI 卡 4 栏 grid（≤768px 降 2 栏）
