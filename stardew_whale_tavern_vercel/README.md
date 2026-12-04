# 星露酒馆 · 深海蓝鲸（免费云端免 Key 部署包）

本项目采用 **前端单文件（`index.html`）+ Vercel 免费 Serverless 代理（`api/chat.js`）** 架构：
- 你的 `DEEPSEEK_API_KEY` 仅保存在 Vercel 后端环境变量中，前端源码完全不可见；
- 内置每 IP 每分钟 15 次限流与单条消息长度限制，防止额度被刷爆；
- 别人打开你的分享网址后，无需填写任何 Key 即可直接和真实的 DeepSeek 大肥鱼对话。

## 5 分钟免费上线步骤（Vercel）

1. 在 GitHub 新建一个仓库（公开或私有均可），将本压缩包解压后的所有文件（`index.html`、`api/chat.js`、`vercel.json`、`README.md`）上传进去。
2. 用 GitHub 账号登录 [Vercel](https://vercel.com/)（Hobby 个人版永久免费）。
3. 点击 **Add New → Project**，导入刚才的 GitHub 仓库。
4. 在部署前的 **Environment Variables** 栏添加环境变量：
   - Name: `DEEPSEEK_API_KEY`
   - Value: 你的 DeepSeek API Key（`sk-...`）
   - （可选）如需更换其他 OpenAI 兼容模型，可额外添加 `DEEPSEEK_BASE_URL` 和 `DEEPSEEK_MODEL`。
5. 点击 **Deploy**，等待约 20 秒即可获得一个免费 HTTPS 网址，直接把链接发给同学或评委老师即可体验！
