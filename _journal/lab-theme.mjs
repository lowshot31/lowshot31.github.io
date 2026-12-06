import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const init = '<!-- journal-lab:init --><script src="../assets/theme-init.js"></script><!-- /journal-lab:init -->';
const assets = '<!-- journal-lab:assets --><link rel="stylesheet" href="../assets/lab-theme.css"><script defer src="../assets/theme.js"></script><!-- /journal-lab:assets -->';
const controls = `<!-- journal-lab:controls -->
    <nav class="lab-sitebar" aria-label="블로그 바로가기와 테마">
      <div class="wrap lab-sitebar-inner">
        <a href="../"><span aria-hidden="true">←</span> 프로젝트 블로그</a>
        <label>테마
          <select data-theme-select>
            <option value="auto">시스템 설정</option>
            <option value="light">라이트</option>
            <option value="dark">다크</option>
          </select>
        </label>
      </div>
    </nav>
    <!-- /journal-lab:controls -->`;

// Keep the Vite bundle intact. Only refresh the journal-owned regions after a rebuild.
export async function updateLab(root) {
  const path = join(root, 'lab', 'index.html');
  const original = await readFile(path, 'utf8');
  const plain = original.replace(/<!-- journal-lab:(init|assets|controls) -->[\s\S]*?<!-- \/journal-lab:\1 -->/g, '');
  const rootElement = '<div id="root">';
  if (!plain.includes(rootElement) || !plain.includes('</head>') || !/<meta\s+charset=[^>]+>/i.test(plain)) {
    throw new Error('React 실험실 HTML에서 테마를 연결할 head 또는 root 요소를 찾을 수 없습니다.');
  }
  const html = plain
    .replace(/<html\b([^>]*)>/i, (tag, attributes) => attributes.includes('data-journal-lab') ? tag : `<html${attributes} data-journal-lab>`)
    .replace(/<meta\s+charset=[^>]+>/i, tag => tag + init)
    .replace('</head>', assets + '</head>')
    .replace(rootElement, controls + rootElement);
  if (html !== original) await writeFile(path, html, 'utf8');
}
