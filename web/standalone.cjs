const fs = require('node:fs');
const path = require('node:path');

const root = path.dirname(__dirname);
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const mime = { '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

function inline(file) {
  const data = fs.readFileSync(path.join(root, file)).toString('base64');
  return 'data:' + mime[path.extname(file)] + ';base64,' + data;
}

// 内联脚本的 defer 无效，须按原顺序放到文档末尾。
const scripts = [];
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, file) => {
    const css = read(file).replace(/url\((art\/[^)]+)\)/g, (_, art) => 'url(' + inline('web/' + art) + ')');
    return '<style>' + css + '</style>';
  })
  .replace(/<script defer src="([^"]+)"><\/script>/g, (_, file) => {
    scripts.push('<script>\n' + read(file) + '\n</script>');
    return '';
  })
  .replace('</body>', () => scripts.join('\n') + '\n</body>')
  .replace(/(?:web\/art|ImagesForCapoo)\/[\w-]+\.(?:png|webp|svg)/g, inline);

// 非执行文本，保留离线副本的许可和素材来源，不改变游戏界面。
const notices = [read('LICENSE'), read('ASSETS.txt')].join('\n').replaceAll('<', '\\u003c');
const bundle = html.replace('</body>', () =>
  '<script type="text/plain" id="project-notices">\n' + notices + '</script>\n</body>');

const output = path.join(root, 'build', 'CapooFight.html');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, bundle);
console.log(output);
