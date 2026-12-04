# safa.ir

## اجرای محلی

دستورها را از ریشهٔ Repository در PowerShell اجرا کنید.

```powershell
npm.cmd install
npm.cmd run dev
```

صفحهٔ توسعه در `http://127.0.0.1:5173/` در دسترس است. Vite درخواست‌های `/api` را به Express روی پورت پیش‌فرض `3000` می‌فرستد. مسیر `/api/health` برای بررسی سلامت Express است.

برای اجرای نسخهٔ ساخته‌شده، ابتدا اجرای توسعه را متوقف کنید تا پورت `3000` آزاد شود.

```powershell
npm.cmd run build
npm.cmd start
```

Express خروجی `dist/` در ریشه را روی `http://127.0.0.1:3000/` ارائه می‌کند. فایل‌های `.env` مربوط به Vite نیز از ریشه خوانده می‌شوند.

## جای فایل‌ها

| مسیر | کاربرد |
| --- | --- |
| `app/src/` و `app/index.html` | رابط React و ورودی صفحه |
| `app/public/` | تصاویر، فونت‌ها و لوگو در URLهای عمومی سایت |
| `app/server/` و `app/vite.config.js` | Express و تنظیمات Vite |
| `package.json` و `package-lock.json` | اسکریپت‌ها و وابستگی‌های پروژه |
| `.agents/skills/` و `.agents/skill-archive/` | مهارت‌های نصب‌شده و آرشیو |
| `.codex/` و `.impeccable/` | تنظیمات ابزارهای توسعهٔ هوش مصنوعی |
| `docs/agents/` | راهنمای توسعه و سوابق مهارت‌ها |
| `AGENTS.md`، `PRODUCT.md` و `DESIGN.md` | دستورالعمل پروژه، هویت محصول و زبان بصری |
| `.scratch/audits/` | گزارش‌های ممیزی محلی |

برای به‌روزرسانی گراف کد بعد از تغییر ساختار، `graphify update .` را از ریشه اجرا کنید. خروجی در `graphify-out/` قرار دارد. برای بررسی دستی Impeccable می‌توانید مسیر فایل داخل `app/` را به `context --target` بدهید.

برای دیدن فایل‌ها و پوشه‌های پنهان‌شده در VS Code، ورودی مربوط را در `files.exclude` در `.vscode/settings.json` روی `false` بگذارید یا همان ورودی را حذف کنید.
