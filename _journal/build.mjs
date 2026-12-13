import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codexNotes } from './codex-notes.mjs';
import { queueNote } from './queue-note.mjs';
import { orchestraNote } from './orchestra-note.mjs';
import { articleBody } from './article.mjs';
import { header, footer, esc, atlasHome, casePage, featured } from './atlas.mjs';
import { productProjects } from './projects/products.mjs';
import { archiveProjects } from './projects/archive.mjs';
import { moreProjects } from './projects/more.mjs';
import { otherProjects } from './projects/other.mjs';
import { updateLab } from './lab-theme.mjs';
import { features } from './feature.mjs';
import { settlementPage } from './settlement-page.mjs';
import { buildXplore } from './xplore-page.mjs';
import { buildStudyBook } from './study-book.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const assetVersions = new Map(await Promise.all([
  'night-system.css', 'night-home.css', 'night-reader.css', 'reader-home.js',
  'theme-init.js', 'theme.js', 'journal-motion.css', 'journal-motion.js', 'journal.js'
].map(async file => {
  const bytes = await readFile(resolve(root, 'assets', file));
  return [file, createHash('sha256').update(bytes).digest('hex').slice(0, 12)];
})));
const domain = 'https://lowshot31.github.io';
const notes = [...codexNotes, queueNote, orchestraNote];
const cases = [...productProjects, ...archiveProjects, ...moreProjects, ...otherProjects];
const lead = ['note-pilot','voryve','orchestra','gidne','pre-dairy','crypto-cs-ai','qwen-tts-api'];
const projects = [...lead.map(s=>cases.find(p=>p.slug===s)), ...cases.filter(p=>!lead.includes(p.slug))];
if (projects.some(p=>!p) || new Set(projects.map(p=>p.slug)).size !== cases.length) throw Error('프로젝트 목록과 주소를 확인하세요.');

function documentFor({ title, description, path = '', content, type = 'home', image = 'note-pilot', featureStyles = false }) {
  const base = path ? '../../' : './';
  const versioned = file => `${base}assets/${file}?v=${assetVersions.get(file)}`;
  const canonical = domain + '/' + path;
  return `<!doctype html>
<html lang="ko" id="top"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#101820">
<script src="${versioned('theme-init.js')}"></script><link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:locale" content="ko_KR"><meta property="og:type" content="${path?'article':'website'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${domain}/assets/${image==='glass'?'parallel-glass.webp':'covers/'+image+'.webp'}">${type==='home'?'<link rel="preload" href="assets/covers/night-studio.webp" as="image" fetchpriority="high">':''}
<link rel="icon" href="${base}assets/mark.svg" type="image/svg+xml"><link rel="stylesheet" href="${base}assets/journal.css">${type==='note'?`<link rel="stylesheet" href="${base}assets/article.css">`:''}<link rel="stylesheet" href="${base}assets/atlas.css">
<link rel="stylesheet" href="${base}assets/reading.css">${type==='home' ? `<link rel="stylesheet" href="assets/reader-home.css"><script defer src="${versioned('reader-home.js')}"></script>` : ''}${featureStyles || type==='home' ? `<link rel="stylesheet" href="${base}assets/feature.css">` : ''}
${type==='settlement' ? '<link rel="stylesheet" href="./brief.css"><link rel="stylesheet" href="./demo.css"><script type="module" src="./demo.mjs"></script>' : ''}<link rel="stylesheet" href="${base}assets/journal-lab.css"><link rel="stylesheet" href="${versioned('journal-motion.css')}"><link rel="stylesheet" href="${versioned('night-system.css')}">${type==='home'?`<link rel="stylesheet" href="${versioned('night-home.css')}"><link rel="stylesheet" href="${versioned('night-reader.css')}">`:''}<script defer src="${versioned('journal-motion.js')}"></script><script defer src="${versioned('theme.js')}"></script><script defer src="${versioned('journal.js')}"></script></head><body class="shell${type==='home'?' journal-home':''}">${header(base)}${content}${footer(base)}</body></html>\n`;
}
async function write(path, options) {
  const target = resolve(root, path, 'index.html');
  await mkdir(dirname(target), {recursive:true});
  await writeFile(target, documentFor({...options, path}));
}
await write('', {title:'lowshot Journal · 프로젝트 아카이브', description:'lowshot31이 만든 앱, 업무 자동화, 오픈소스 확장의 설계와 동작을 읽는 프로젝트 아카이브.',content:atlasHome(projects,notes),image:'night-studio'});
await write('lab/settlement/', {title:'일별 정산 차이 검토함 · 기업 업무 실험 | lowshot Journal',description:'승인과 부분취소를 거래별로 대조하는 합성 원장 실험과 기업 업무 오케스트레이션 후보 세 가지.',content:await settlementPage(esc),type:'settlement',image:'glass'});
for (const [i, p] of projects.entries()) {
  await write('projects/'+p.slug+'/', {title:p.name+' · '+p.headline+' | lowshot Journal',description:p.summary,content:casePage(p,projects[(i+1)%projects.length]),type:'case',image:featured.includes(p.slug)?p.slug:'glass',featureStyles:features.has(p.slug)});
}
for (const post of notes) {
  await write('notes/'+post.slug+'/', {title:post.title+' · lowshot Journal',description:post.deck,content:articleBody(post,notes),type:'note',image:'glass'});
}
await updateLab(root);
await buildStudyBook();
await buildXplore(root);
console.log(`프로젝트 ${projects.length}편, 기존 개발 노트 ${notes.length}편, 홈과 데모를 빌드했습니다.`);
