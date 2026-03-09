# AGENTS.md

## 协作约束
- 这是一个纯静态 H5 项目：不要引入 npm、构建工具或外部依赖。
- 保持文件简单：`index.html` / `styles.css` / `script.js` / 文档。
- 优先移动端竖屏体验。
- 所有可玩逻辑必须能直接通过浏览器打开或 `python3 -m http.server` 运行。
- 如需发布，优先 GitHub Pages，并保留 `.github/workflows/deploy-pages.yml`。
