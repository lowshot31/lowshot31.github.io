import { noteEngine } from './projects/notes-engine.mjs';
import { orchestraEngine } from './projects/orchestra-engine.mjs';
import { gidneEngine } from './projects/gidne-engine.mjs';
import { featurePreview } from './visuals.mjs';
import { sourceCodeSection, caseCodeLinks } from './source-code.mjs';

export const features = new Map([noteEngine,orchestraEngine,gidneEngine].map(feature => [feature.slug, feature]));

function flowDiagram(feature, esc) {
  const stations = feature.flow.map(([label,body]) =>
    `<li><span class="mechanism-port" aria-hidden="true"></span><b>${esc(label)}</b><span>${esc(body)}</span></li>`
  ).join('');
  return `<figure class="mechanism-flow"><figcaption>${esc(feature.tab)} 흐름</figcaption><ol style="--stages:${feature.flow.length}">${stations}</ol></figure>`;
}

function scenarioLab(feature, esc, prefix) {
  const { demo } = feature;
  const states = demo.scenarios.map(({label,input,trace,result,lines,score}, i) => {
    const id = prefix + '-choice-' + (i+1);
    const meter = Number.isInteger(score) && score>=0 && score<=100 ? `<div class="mechanism-score"><meter min="0" max="100" value="${score}" aria-label="Market Pulse 점수">${score}/100</meter><span>${score}<small> / 100</small></span></div>` : '';
    return `<input class="mechanism-radio" type="radio" name="${prefix}-choice" id="${id}" aria-controls="${id}-result"${i===0?' checked':''}><label for="${id}" id="${id}-label">${esc(label)}</label>
      <div class="mechanism-state" id="${id}-result" role="region" aria-labelledby="${id}-label">
        <p class="mechanism-input"><strong>예시 입력</strong><span>${esc(input)}</span></p>
        <ol class="mechanism-trace">${trace.map(([stage,text])=>`<li><b>${esc(stage)}</b><span>${esc(text)}</span></li>`).join('')}</ol>
        <div class="mechanism-output"><strong>${esc(demo.artifact)}</strong>${meter}<ul>${lines.map(line=>`<li>${esc(line)}</li>`).join('')}</ul><p>${esc(result)}</p></div>
        ${caseCodeLinks(feature.slug,i,prefix==='mechanism'?'core-code':prefix+'-code',esc)}
      </div>`;
  });
  return `<figure class="mechanism-lab" id="${prefix}-example"><figcaption>${esc(demo.title)}</figcaption><p class="mechanism-caption">${esc(demo.caption)}</p>
    <fieldset><legend>${esc(demo.control)}</legend><div class="mechanism-choices">${states.join('')}</div></fieldset></figure>`;
}

function reviews(feature,esc) {
  return feature.decisions.map(({title,basis,reason,tradeoff},i)=>
    `<details class="proof mechanism-review"${i===0?' open':''}><summary>${esc(title)}</summary><div class="proof-body"><small>${esc(basis)}</small><p>${esc(reason)}</p><p><b>대안과 제약</b> ${esc(tradeoff)}</p></div></details>`
  ).join('');
}

function experiments(feature,esc) {
  return feature.improvements.map(({title,proposal,check},i)=>
    `<details class="proof mechanism-review"${i===0?' open':''}><summary>${esc(title)}</summary><div class="proof-body"><p>${esc(proposal)}</p><p><b>검증 방법</b> ${esc(check)}</p></div></details>`
  ).join('');
}

export function featureView(feature,esc,home=false) {
  const prefix = home ? 'home-'+feature.slug : 'mechanism';
  const heading = home ? 'h4' : 'h2';
  const sub = home ? 'h5' : 'h3';
  const details = feature.workings.map(({title,body})=>`<details class="proof mechanism-review"><summary>${esc(title)}</summary><div class="proof-body"><p>${esc(body)}</p></div></details>`).join('');
  return `<section class="mechanism${home?'':' case-section'}" id="${prefix}" aria-labelledby="${prefix}-heading">
    <div class="mechanism-intro"><div><${heading} id="${prefix}-heading">${esc(feature.title)}</${heading}><p class="mechanism-lead">${esc(feature.lead)}</p><a class="mechanism-jump" href="#${prefix}-example">조건별 예시 비교 ↓</a> <a class="mechanism-jump source-jump" href="#${home?prefix+'-code':'core-code'}">핵심 코드 ↓</a></div>${home?featurePreview(feature.slug,esc):''}</div>
    ${flowDiagram(feature,esc)}${scenarioLab(feature,esc,prefix)}${sourceCodeSection(feature,esc,home)}
    <section class="mechanism-text"><${sub}>구현 세부 동작</${sub}>${details}</section>
    <section class="mechanism-text" id="${prefix}-decisions"><${sub}>왜 이 방식을 선택했나</${sub}>${reviews(feature,esc)}</section>
    <section class="mechanism-text" id="${home?prefix+'-improvements':'improvements'}"><${sub}>개선안과 검증 방법</${sub}>${experiments(feature,esc)}</section>
    <details class="proof mechanism-sources"><summary>코드와 검토 근거 · ${esc(feature.version)}</summary><div class="proof-body"><small class="proof-path">${esc(feature.repo)} · ${esc(feature.revision)}</small><ul>${feature.evidence.map(({path,note})=>`<li><code>${esc(path)}</code><p>${esc(note)}</p></li>`).join('')}</ul></div></details>
  </section>`;
}
