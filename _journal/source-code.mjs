import { coreSnippets } from './projects/core-snippets.mjs';
import { voryveSnippets } from './projects/voryve-snippets.mjs';

export function caseCodeLinks(slug,index,prefix,esc) {
  const links = coreSnippets[slug].flatMap((snippet,i)=>snippet.cases.includes(index)
    ? [`<a href="#${prefix}-${i+1}">${esc(snippet.title)}</a>`] : []);
  return `<nav class="case-code-links" aria-label="이 결과의 핵심 코드"><strong>이 결과의 코드</strong>${links.join('')}</nav>`;
}

export function sourceCodeSection(project,esc,home=false) {
  const music = project.slug === 'voryve';
  const snippets = music ? voryveSnippets : coreSnippets[project.slug];
  const prefix = home ? 'home-'+project.slug+'-code' : 'core-code';
  const level = home ? 'h5' : 'h3';
  const blocks = snippets.map(({title,path,firstLine,language,code,explanation},i)=>{
    const last = firstLine+code.split('\n').length-1;
    // Keep the source's trailing indentation intact in the rendered code.
    const encodedCode = esc(code).replace(/[ \t]+$/gm, whitespace =>
      whitespace.replace(/ /g, '&#32;').replace(/\t/g, '&#9;'));
    return `<details class="source-block"${i===0?' open':''}><summary>${esc(title)}</summary>
      <div class="source-inside" id="${prefix}-${i+1}" tabindex="-1"><div class="source-caption"><b>${esc(language)}</b><span>${esc(path)} · L${firstLine}–${last}</span></div>
      <pre tabindex="0" aria-label="${esc(title)} 코드"><code>${encodedCode}</code></pre>
      <p>${esc(explanation)}</p></div></details>`;
  });
  const licenses = (home?'':'../../')+'assets/licenses/';
  const attribution = music ? ` · Laya·BitChord 기반 / Voryve 포크 · <a href="${licenses}voryve-gpl-3.txt">GPL v3</a>` : project.slug==='note-pilot' ? ` · © 2026 lowshot · <a href="${licenses}note-pilot-mit.txt">MIT</a>` : '';
  return `<section class="source-gallery" id="${prefix}"><${level}>핵심 코드</${level}>
    <p class="source-version">${esc(project.repo)} · ${esc(project.revision.slice(0,7))}${attribution}</p>${blocks.join('')}</section>`;
}

export function voryveCode(esc,home=false) {
  return sourceCodeSection({slug:'voryve',repo:'lowshot31/quietscroll-music',revision:'6ae163b82847a9355f09905c54759946b2d3c81c'},esc,home);
}
